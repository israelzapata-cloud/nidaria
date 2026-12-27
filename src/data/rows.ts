import { byExpiry } from '../lib/lots.ts'
import type { Category, DB, Expense, Order, Owner, Product, Settings, ShippingZone, Lot, VariantKind } from './types.ts'

/** Traducción entre las filas de Supabase y los tipos de la aplicación. Sin red, para poder probarla contra Postgres. */
export interface ProductRow {
  id: string; ref: string; name: string; category_id: string; description: string; how_to_use: string; ingredients: string; invima: string; cosmetic: boolean; track_lots: boolean; images: string[]; variant_kind: VariantKind | null; price: number
  promo_active: boolean; promo_type: 'percent' | 'price'; promo_value: number; is_new: boolean; active: boolean; cost_pending: boolean; stock_pending: boolean; created_at: string
  variants: { id: string; name: string; stock: number; price: number | null; position: number }[]
}
export interface OrderRow {
  id: string; code: string; channel: Order['channel']; status: Order['status']; customer_name: string; phone: string; city: string; address: string; notes: string
  subtotal: number; zone_name: string; delivery: Order['delivery']; shipping: number; total: number; payment_method: Order['payment']['method']; payment_via: Order['payment']['via']; receipt_path: string | null; created_at: string
  order_items: { product_id: string | null; variant_id: string | null; product_name: string; variant_name: string; qty: number; price: number; cost: number; lots: Lot[] }[]
}
export interface LotRow { id: string; variant_id: string; code: string; expires: string | null; qty: number; created_at: string }
export interface PublicRows { products: ProductRow[]; categories: (Category & { position: number })[]; zones: (ShippingZone & { position: number })[]; settings: { free_shipping_from: number; data: Partial<Settings> } }
export interface PrivateRows { costs: { product_id: string; cost: number }[]; variantCosts: { variant_id: string; cost: number }[]; lots: LotRow[]; orders: OrderRow[]; expenses: Expense[]; owners: { user_id: string; name: string; email: string; admin: boolean; active: boolean }[] }
/** Lo del inventario que solo ve el equipo: costos y lotes. */
export interface Inside { costs: Map<string, number>; variantCosts: Map<string, number>; lots: Map<string, Lot[]> }
export function insidePart(r: Pick<PrivateRows, 'costs' | 'variantCosts' | 'lots'>): Inside {
  const lots = new Map<string, Lot[]>()
  for (const l of [...r.lots].sort((a, b) => byExpiry(a, b) || a.created_at.localeCompare(b.created_at) || (a.id < b.id ? -1 : 1))) {
    lots.set(l.variant_id, [...(lots.get(l.variant_id) ?? []), { id: l.id, code: l.code, expires: l.expires, qty: l.qty }])
  }
  return { costs: new Map(r.costs.map((c) => [c.product_id, c.cost])), variantCosts: new Map(r.variantCosts.map((c) => [c.variant_id, c.cost])), lots }
}
/** Lo que devuelve get_order al cliente. */
export interface TrackedOrder { code: string; status: Order['status']; customer_name: string; city: string; address: string; subtotal: number; shipping: number; total: number; zone: string; delivery: Order['delivery']; method: Order['payment']['method']; via: Order['payment']['via']; has_receipt: boolean; created_at: string; items: { name: string; variant: string; qty: number; price: number }[] }

export const PRIVATE_FILE = 'privado:'
const inOrder = <T extends { position: number }>(list: T[]) => [...list].sort((a, b) => a.position - b.position)

export function publicPart(r: PublicRows, defaults: Settings, inside?: Inside): Pick<DB, 'products' | 'categories' | 'settings'> {
  return {
    products: r.products.map((p): Product => ({
      id: p.id, ref: p.ref, name: p.name, category: p.category_id, description: p.description, usage: p.how_to_use, ingredients: p.ingredients, invima: p.invima, cosmetic: p.cosmetic, trackLots: p.track_lots, images: p.images, variantKind: p.variant_kind,
      variants: inOrder(p.variants).map(({ id, name, stock, price }) => ({ id, name, stock, price, cost: inside?.variantCosts.get(id) ?? null, lots: inside?.lots.get(id) ?? [] })), price: p.price, cost: inside?.costs.get(p.id) ?? 0,
      promo: { active: p.promo_active, type: p.promo_type, value: p.promo_value }, isNew: p.is_new, active: p.active, createdAt: Date.parse(p.created_at), pending: { cost: p.cost_pending, stock: p.stock_pending },
    })).sort((a, b) => b.createdAt - a.createdAt),
    categories: inOrder(r.categories).map(({ id, name, adult }) => ({ id, name, adult })),
    settings: { ...defaults, ...r.settings.data, policies: { ...defaults.policies, ...r.settings.data.policies }, payment: { ...defaults.payment, ...r.settings.data.payment }, zones: inOrder(r.zones).map(({ id, kind, name, detail, price, active }) => ({ id, kind, name, detail, price, active })), freeShippingFrom: r.settings.free_shipping_from },
  }
}
export const privatePart = (r: PrivateRows): Pick<DB, 'orders' | 'expenses' | 'owners'> => ({
  orders: r.orders.map((o): Order => ({
    id: o.id, code: o.code, createdAt: Date.parse(o.created_at), channel: o.channel, status: o.status,
    customer: { name: o.customer_name, phone: o.phone, city: o.city, address: o.address, notes: o.notes },
    // Un producto eliminado conserva su nombre en la venta; el nombre hace de identificador para no mezclarlo con otros.
    lines: o.order_items.map((i) => ({ productId: i.product_id ?? `x:${i.product_name}`, variantId: i.variant_id ?? '', name: i.product_name, variant: i.variant_name, qty: i.qty, price: i.price, cost: i.cost, ...(i.lots.length && { lots: i.lots }) })),
    subtotal: o.subtotal, zoneName: o.zone_name, delivery: o.delivery, shipping: o.shipping, total: o.total, payment: { method: o.payment_method, via: o.payment_via }, receipt: o.receipt_path && PRIVATE_FILE + o.receipt_path,
  })),
  expenses: r.expenses.map(({ id, concept, category, amount, date, recurring, until }) => ({ id, concept, category, amount, date, recurring, until: until?.slice(0, 7) ?? null })),
  owners: r.owners.map((o): Owner => ({ id: o.user_id, name: o.name, pin: '', email: o.email, admin: o.admin, active: o.active })).sort((a, b) => a.name.localeCompare(b.name, 'es')),
})
export const trackedOrder = (o: TrackedOrder): Order => ({
  id: o.code, code: o.code, createdAt: Date.parse(o.created_at), channel: 'web', status: o.status, customer: { name: o.customer_name, phone: '', city: o.city, address: o.address, notes: '' },
  lines: o.items.map((i, k) => ({ productId: '', variantId: String(k), name: i.name, variant: i.variant, qty: i.qty, price: i.price, cost: 0 })),
  subtotal: o.subtotal, zoneName: o.zone, delivery: o.delivery, shipping: o.shipping, total: o.total, payment: { method: o.method, via: o.via }, receipt: o.has_receipt ? 'recibido' : null,
})

type Row = Record<string, unknown>
/** `variant` ordena los bloqueos en el servidor. */
type UnitsOp = { t: 'stock' | 'lot'; id: string; variant: string; delta: number }
export type Op = UnitsOp | { t: 'settings' | 'product_costs' | 'variant_costs'; id?: string; row: Row } | { t: string; op: 'insert' | 'update'; id: string; row: Row } | { t: string; op: 'delete'; id: string }

export const productRow = (p: Product): Row => ({
  id: p.id, ref: p.ref, name: p.name, category_id: p.category, description: p.description, how_to_use: p.usage, ingredients: p.ingredients, invima: p.invima, cosmetic: p.cosmetic, track_lots: p.trackLots, images: p.images, variant_kind: p.variantKind, price: p.price,
  promo_active: p.promo.active, promo_type: p.promo.type, promo_value: p.promo.value, is_new: p.isNew, active: p.active, cost_pending: p.pending.cost, stock_pending: p.pending.stock, created_at: new Date(p.createdAt).toISOString(),
})
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
const changed = (now: Row, before: Row) => Object.fromEntries(Object.entries(now).filter(([k, v]) => !same(v, before[k])))

/** Compara dos versiones y devuelve solo lo que cambió, en el orden en que `save_changes` debe aplicarlo. */
export function diffOps(before: DB, after: DB): Op[] {
  const save: Op[] = [], remove: Op[] = [], units: UnitsOp[] = []
  const list = <T extends { id: string }>(t: string, a: T[], b: T[], row: (x: T, i: number) => Row) => {
    if (a === b) return
    const old = new Map(a.map((x, i) => [x.id, row(x, i)])), keep = new Set(b.map((x) => x.id))
    b.forEach((x, i) => {
      const r = row(x, i), prev = old.get(x.id)
      if (!prev) save.push({ t, op: 'insert', id: x.id, row: r })
      else { const d = changed(r, prev); if (Object.keys(d).length) save.push({ t, op: 'update', id: x.id, row: d }) }
    })
    // Al revés de como se crean: primero lo que depende de otros.
    remove.unshift(...a.filter((x) => !keep.has(x.id)).map((x): Op => ({ t, op: 'delete', id: x.id })))
  }
  list('categories', before.categories, after.categories, (c, position) => ({ id: c.id, name: c.name, adult: c.adult, position }))
  list('shipping_zones', before.settings.zones, after.settings.zones, (z, position) => ({ ...z, position }))
  list('products', before.products, after.products, productRow)
  const old = new Map(before.products.map((p) => [p.id, p]))
  for (const p of after.products) {
    const was = old.get(p.id)
    if (was === p) continue
    if (p.cost !== was?.cost) save.push({ t: 'product_costs', id: p.id, row: { cost: p.cost } })
    const prev = new Map(was?.variants.map((v) => [v.id, v]))
    // Una variante existente nunca manda su total: manda la diferencia, para no borrar una venta simultánea.
    list('variants', was?.variants ?? [], p.variants, (v, position) => ({ id: v.id, product_id: p.id, name: v.name, price: v.price, position, ...(prev.has(v.id) ? {} : { stock: v.stock }) }))
    // Con lotes, las unidades de la opción las calcula el servidor: solo viajan los lotes.
    const lots = (list?: Product['variants']) => (list ?? []).flatMap((v) => v.lots.map((l) => ({ ...l, variant: v.id }))), had = new Map(lots(was?.variants).map((l) => [l.id, l.qty]))
    list('lots', lots(was?.variants), lots(p.variants), (l) => ({ id: l.id, variant_id: l.variant, code: l.code, expires: l.expires, ...(had.has(l.id) ? {} : { qty: l.qty }) }))
    for (const v of p.variants) {
      const before = prev.get(v.id)
      if (v.cost !== (before?.cost ?? null)) save.push({ t: 'variant_costs', id: v.id, row: { cost: v.cost } })
      if (before && before.stock !== v.stock && !p.trackLots) units.push({ t: 'stock', id: v.id, variant: v.id, delta: v.stock - before.stock })
      for (const l of v.lots) { const n = had.get(l.id); if (n !== undefined && n !== l.qty) units.push({ t: 'lot', id: l.id, variant: v.id, delta: l.qty - n }) }
    }
  }
  list('expenses', before.expenses, after.expenses, ({ demo: _demo, until, ...e }) => ({ ...e, until: until && `${until}-01` }))
  if (before.settings !== after.settings) {
    const { zones: _a, freeShippingFrom: free, ...data } = after.settings, { zones: _b, freeShippingFrom: was, ...prev } = before.settings
    const d = changed({ ...data }, { ...prev }), row = { ...(free !== was && { free_shipping_from: free }), ...(Object.keys(d).length && { data: d }) }
    if (Object.keys(row).length) save.push({ t: 'settings', row })
  }
  units.sort((a, b) => (a.variant < b.variant ? -1 : a.variant > b.variant ? 1 : 0))
  return [...save, ...units, ...remove]
}
