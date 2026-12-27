import type { DB, NewOrder, Order, OrderLine, OrderStatus, Product, Variant } from '../data/types.ts'
import { syncStock, takeLots, today } from './lots.ts'
import { salePrice, shippingCost, unitCost } from './pricing.ts'
import { uid } from './util.ts'

export class StoreError extends Error {}

/**
 * Crea el pedido y descuenta el stock en un solo paso: o entra completo o no cambia nada.
 * Los precios salen siempre de la base, nunca del carrito. Es la misma regla que aplica
 * `create_order` en supabase/schema.sql.
 */
export function placeOrder(db: DB, input: NewOrder): { db: DB; order: Order } {
  if (!input.lines.length) throw new StoreError('El pedido está vacío.')
  if (input.channel === 'web' && !input.consent) throw new StoreError('Autoriza el uso de tus datos para poder entregar el pedido.')
  // Lo que venció desde la última vez deja de contar antes de vender.
  const day = today(), products = new Map(db.products.map((p) => [p.id, syncStock(p, day)]))
  const lines: OrderLine[] = []
  for (const l of input.lines) {
    const p = products.get(l.productId)
    const v = p?.variants.find((x) => x.id === l.variantId)
    if (!p || !v || (input.channel === 'web' && !p.active)) throw new StoreError('Un producto del pedido ya no está disponible.')
    if (!Number.isInteger(l.qty) || l.qty < 1) throw new StoreError('Cantidad inválida.')
    if (v.stock < l.qty) throw new StoreError(v.stock ? `De ${p.name} (${v.name}) solo quedan ${v.stock}.` : `${p.name} (${v.name}) se acaba de agotar.`)
    const out = p.trackLots ? takeLots(v.lots, l.qty, day) : null
    products.set(p.id, { ...p, variants: p.variants.map((x) => (x.id === v.id ? { ...x, stock: x.stock - l.qty, lots: out?.lots ?? x.lots } : x)) })
    const price = input.channel === 'manual' && l.price !== undefined ? l.price : salePrice(p, v)
    lines.push({ productId: p.id, variantId: v.id, name: p.name, variant: p.variantKind ? v.name : '', qty: l.qty, price, cost: unitCost(p, v), ...(out && { lots: out.used }) })
  }
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0)
  const zone = db.settings.zones.find((z) => z.id === input.zoneId && z.active)
  if (input.channel === 'web' && !zone) throw new StoreError('Elige una zona de envío.')
  if (input.channel === 'web' && input.payment.method === 'efectivo' && (!db.settings.payment.cash || zone?.kind === 'envio')) throw new StoreError('Elige un medio de pago válido.')
  const shipping = zone ? shippingCost(subtotal, zone.id, db.settings) : 0
  const seq = db.seq + 1
  const order: Order = {
    id: uid(), code: `ND${seq}`, createdAt: input.createdAt ?? Date.now(), channel: input.channel,
    status: input.channel === 'manual' ? input.status ?? 'entregado' : 'pendiente',
    // En la ciudad del negocio no se pregunta el municipio, y quien recoge no da dirección.
    customer: !zone || zone.kind === 'envio' ? input.customer : { ...input.customer, city: db.settings.city, ...(zone.kind === 'recoger' && { address: '' }) }, lines, subtotal, zoneName: zone?.name ?? '', delivery: zone?.kind ?? null, shipping, total: subtotal + shipping,
    payment: input.payment, receipt: null,
  }
  return { db: { ...db, seq, products: db.products.map((p) => products.get(p.id)!), orders: [order, ...db.orders] }, order }
}

/** Devuelve las unidades al lote del que salieron. Si ese lote ya no existe, entran en uno nuevo sin fecha. */
function giveBack(p: Product, v: Variant, l: OrderLine, code: string): Variant {
  if (!p.trackLots) return { ...v, stock: v.stock + l.qty }
  const back = new Map((l.lots ?? []).filter((u) => v.lots.some((x) => x.id === u.id)).map((u) => [u.id, u.qty]))
  const lost = l.qty - [...back.values()].reduce((a, n) => a + n, 0)
  return { ...v, lots: [...v.lots.map((x) => ({ ...x, qty: x.qty + (back.get(x.id) ?? 0) })), ...(lost > 0 ? [{ id: uid(), code: `Devolución ${code}`, expires: null, qty: lost }] : [])] }
}

/** Cambia el estado. Cancelar devuelve las unidades al inventario; un pedido cancelado no se reactiva. */
export function changeStatus(db: DB, orderId: string, status: OrderStatus): DB {
  const o = db.orders.find((x) => x.id === orderId)
  if (!o) throw new StoreError('Pedido no encontrado.')
  if (o.status === status) return db
  if (o.status === 'cancelado') throw new StoreError('Un pedido cancelado no se reactiva. Crea uno nuevo.')
  // Las ventas de ejemplo nunca descontaron stock, así que tampoco lo devuelven.
  const back = status === 'cancelado' && !o.demo
  const products = !back ? db.products : db.products.map((p) => {
    const mine = o.lines.filter((l) => l.productId === p.id)
    if (!mine.length) return p
    return syncStock({ ...p, variants: p.variants.map((v) => mine.filter((l) => l.variantId === v.id).reduce((x, l) => giveBack(p, x, l, o.code), v)) })
  })
  return { ...db, products, orders: db.orders.map((x) => (x.id === orderId ? { ...x, status } : x)) }
}
