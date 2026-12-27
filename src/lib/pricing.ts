import type { Product, Settings, Variant } from '../data/types.ts'

type Priced = Pick<Product, 'price' | 'promo'>
type Own = Pick<Variant, 'price'>
/** Precio normal: el propio de la opción o, si no tiene, el del producto. */
export const listPrice = (p: Pick<Product, 'price'>, v?: Own) => v?.price ?? p.price
export const unitCost = (p: Pick<Product, 'cost'>, v?: Pick<Variant, 'cost'>) => v?.cost ?? p.cost

/** Precio que paga el cliente hoy. Una promoción mal configurada nunca sube el precio ni lo deja en cero. */
export const salePrice = (p: Priced, v?: Own): number => {
  const { active, type, value } = p.promo, price = listPrice(p, v)
  // Un precio fijo de promoción no toca las opciones con precio propio: dejaría 120 ml al precio de 30 ml.
  if (!active || value <= 0 || (type === 'price' && v && v.price !== null)) return price
  const s = type === 'price' ? value : Math.round((price * (100 - value)) / 10000) * 100
  return s > 0 && s < price ? s : price
}
const pct = (p: Priced, v?: Own) => {
  const s = salePrice(p, v), price = listPrice(p, v)
  return s < price ? Math.max(1, Math.round((1 - s / price) * 100)) : 0
}
/** Descuento de una opción; sin opción, el mayor del producto. */
export const discountPct = (p: Priced & { variants?: Own[] }, v?: Own) => (v || !p.variants?.length ? pct(p, v) : Math.max(...p.variants.map((x) => pct(p, x))))
/** La opción más barata que se puede comprar, y si hay otras con distinto precio («Desde $…»). */
export function fromPrice(p: Product): { variant: Variant | undefined; price: number; varies: boolean } {
  const open = p.variants.filter((v) => v.stock > 0), list = open.length ? open : p.variants
  const variant = list.reduce<Variant | undefined>((a, v) => (a && salePrice(p, a) <= salePrice(p, v) ? a : v), undefined), price = salePrice(p, variant)
  return { variant, price, varies: list.some((v) => salePrice(p, v) !== price) }
}
export const totalStock = (p: Product) => p.variants.reduce((a, v) => a + v.stock, 0)

export const freeShippingLeft = (subtotal: number, s: Settings) =>
  s.freeShippingFrom > 0 ? Math.max(0, s.freeShippingFrom - subtotal) : null
export const shippingCost = (subtotal: number, zoneId: string | null, s: Settings) => {
  const z = s.zones.find((x) => x.id === zoneId)
  if (!z) return 0
  return s.freeShippingFrom > 0 && subtotal >= s.freeShippingFrom ? 0 : z.price
}
