import type { DB, Lot, Product, Variant } from '../data/types.ts'
import { dayKey } from './util.ts'

/** Lotes y vencimientos. Es la misma regla que aplican `private.sellable`, `take` y `give_back` en supabase/schema.sql. */
export const today = () => dayKey(Date.now())
/** Se puede vender hasta el mismo día del vencimiento. Sin fecha no vence. */
export const isExpired = (l: Pick<Lot, 'expires'>, day: string) => l.expires !== null && l.expires < day
export const sellable = (lots: Lot[], day: string) => lots.reduce((a, l) => a + (isExpired(l, day) ? 0 : l.qty), 0)
/** Lo que vence antes va primero; lo que no tiene fecha, al final. */
export const byExpiry = (a: Pick<Lot, 'expires'>, b: Pick<Lot, 'expires'>) => (a.expires ?? '9999').localeCompare(b.expires ?? '9999')
export const daysLeft = (expires: string, day: string) => Math.round((Date.parse(expires) - Date.parse(day)) / 86_400_000)

/** Saca unidades empezando por lo que vence antes y dice de qué lotes salieron. Nunca toca lo vencido. */
export function takeLots(lots: Lot[], qty: number, day: string): { lots: Lot[]; used: Lot[] } {
  const used: Lot[] = []
  let left = qty
  for (const l of [...lots].sort(byExpiry)) {
    const n = isExpired(l, day) ? 0 : Math.min(l.qty, left)
    if (n > 0) { used.push({ id: l.id, code: l.code, expires: l.expires, qty: n }); left -= n }
  }
  return { used, lots: lots.map((l) => { const u = used.find((x) => x.id === l.id); return u ? { ...l, qty: l.qty - u.qty } : l }) }
}

/** En un producto con lotes, las unidades de cada opción son siempre la suma de sus lotes vigentes. */
export function syncStock(p: Product, day = today()): Product {
  if (!p.trackLots || p.variants.every((v) => v.stock === sellable(v.lots, day))) return p
  return { ...p, variants: p.variants.map((v) => ({ ...v, stock: sellable(v.lots, day) })) }
}

export interface ExpiringLot { product: Product; variant: Variant; lot: Lot; days: number }
/** Lotes con unidades que ya vencieron o vencen dentro de los días de aviso, del más urgente al menos. */
export const expiring = (db: Pick<DB, 'products' | 'settings'>, day = today()): ExpiringLot[] =>
  db.products.filter((p) => p.trackLots).flatMap((product) => product.variants.flatMap((variant) => variant.lots.flatMap((lot) => {
    const days = lot.qty > 0 && lot.expires ? daysLeft(lot.expires, day) : Infinity
    return days <= db.settings.expiryDays ? [{ product, variant, lot, days }] : []
  }))).sort((a, b) => a.days - b.days)
