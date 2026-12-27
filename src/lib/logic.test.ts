import { describe, expect, it } from 'vitest'
import { createSeed } from '../data/seed.ts'
import type { DB, NewOrder } from '../data/types.ts'
import { changeExpense, monthSummary } from './accounting.ts'
import { merge3, mergeProduct } from './merge.ts'
import { nextStep, orderMessage, productMessage, replies } from './messages.ts'
import { upgrade } from '../data/store.ts'
import { payOptions } from '../services/payments.ts'
import { changeStatus, placeOrder } from './orders.ts'
import { expiring, sellable, syncStock, takeLots } from './lots.ts'
import { discountPct, fromPrice, salePrice, shippingCost } from './pricing.ts'
import { dayKey, monthKey, socialLink } from './util.ts'

const now = new Date(2026, 11, 20, 12).getTime()
const clean = (): DB => ({ ...createSeed(now), orders: [], expenses: [] })
const buyer = { name: 'Ana', phone: '3001112233', city: 'Cali', address: 'Calle 1', notes: '' }
const order = (productId: string, variantId: string, qty: number, extra: Partial<NewOrder> = {}): NewOrder =>
  ({ channel: 'web', consent: true, customer: buyer, lines: [{ productId, variantId, qty }], zoneId: 'nacional', payment: { method: 'nequi', via: 'transferencia' }, ...extra })
const withStock = (db: DB, id: string, stock: number): DB => ({ ...db, products: db.products.map((p) => (p.id === id ? { ...p, variants: p.variants.map((v) => ({ ...v, stock })) } : p)) })

describe('catálogo', () => {
  it('trae los 12 productos de ejemplo con id único', () => {
    const { products } = clean()
    expect(products).toHaveLength(12)
    expect(new Set(products.map((p) => p.id)).size).toBe(12)
    expect(products.find((p) => p.id === '057')!.price).toBe(62000)
    expect(products.find((p) => p.id === '061')).toMatchObject({ variantKind: null, variants: [{ name: 'Única' }] })
  })
})
describe('precios', () => {
  const base = { price: 50000 }
  it('aplica porcentaje y precio fijo', () => {
    expect(salePrice({ ...base, promo: { active: true, type: 'percent', value: 15 } })).toBe(42500)
    expect(salePrice({ ...base, promo: { active: true, type: 'price', value: 39900 } })).toBe(39900)
    expect(discountPct({ ...base, promo: { active: true, type: 'percent', value: 15 } })).toBe(15)
  })
  it('redondea exacto a la centena, igual que sale_price en SQL', () => {
    expect(salePrice({ price: 45000, promo: { active: true, type: 'percent', value: 55 } })).toBe(20300)
    expect(salePrice({ price: 5000, promo: { active: true, type: 'percent', value: 33 } })).toBe(3400)
  })
  it('ignora promociones inválidas', () => {
    for (const value of [0, 100, 150, -5]) expect(salePrice({ ...base, promo: { active: true, type: 'percent', value } })).toBe(50000)
    expect(salePrice({ ...base, promo: { active: true, type: 'price', value: 60000 } })).toBe(50000)
  })
  it('envío gratis desde el umbral, y 0 lo desactiva', () => {
    const { settings } = clean()
    expect(shippingCost(199999, 'nacional', settings)).toBe(15000)
    expect(shippingCost(200000, 'nacional', settings)).toBe(0)
    expect(shippingCost(900000, 'nacional', { ...settings, freeShippingFrom: 0 })).toBe(15000)
  })
})
describe('precio por opción', () => {
  const p = clean().products.find((x) => x.id === '058')!, [small, , big] = p.variants
  it('la opción sin precio usa el del producto, y la tienda muestra el más bajo que se puede comprar', () => {
    expect([salePrice(p, small), salePrice(p, big)]).toEqual([38000, 110000])
    expect(fromPrice(p)).toMatchObject({ price: 38000, varies: true })
    expect(fromPrice({ ...p, variants: p.variants.map((v, i) => (i ? v : { ...v, stock: 0 })) }).price).toBe(64000)
    expect(fromPrice(clean().products.find((x) => x.id === '050')!).varies).toBe(false)
  })
  it('una promoción de precio fijo no baja la presentación grande al precio de la pequeña', () => {
    const promo = { ...p, promo: { active: true, type: 'price', value: 30000 } as const }
    expect([salePrice(promo, small), salePrice(promo, big)]).toEqual([30000, 110000])
    expect(salePrice({ ...p, promo: { active: true, type: 'percent', value: 10 } }, big)).toBe(99000)
  })
})
describe('lotes y vencimientos', () => {
  const day = (n: number) => dayKey(Date.now() + n * 86_400_000), lot = (id: string, expires: string | null, qty: number) => ({ id, code: id, expires, qty })
  const list = [lot('sin', null, 5), lot('tarde', day(200), 4), lot('hoy', day(0), 2), lot('vencido', day(-1), 9)]
  const tracked = (): DB => { const db = clean(); return { ...db, products: db.products.map((p) => (p.id === '050' ? syncStock({ ...p, trackLots: true, variants: p.variants.map((v, i) => ({ ...v, lots: i ? [] : list })) }) : p)) } }
  const qty = (db: DB) => Object.fromEntries(db.products.find((p) => p.id === '050')!.variants[0]!.lots.map((l) => [l.code, l.qty]))
  it('vende primero lo que vence antes y nunca lo vencido', () => {
    expect(sellable(list, day(0))).toBe(11)
    expect(takeLots(list, 3, day(0)).used.map((l) => [l.id, l.qty])).toEqual([['hoy', 2], ['tarde', 1]])
    expect(() => placeOrder(tracked(), order('050', '050-0', 12))).toThrow(/quedan 11/)
  })
  it('cancelar devuelve cada unidad a su lote', () => {
    const a = placeOrder(tracked(), order('050', '050-0', 3))
    expect(qty(a.db)).toEqual({ sin: 5, tarde: 3, hoy: 0, vencido: 9 })
    const b = changeStatus(a.db, a.order.id, 'cancelado')
    expect(qty(b)).toEqual({ sin: 5, tarde: 4, hoy: 2, vencido: 9 })
    expect(b.products.find((p) => p.id === '050')!.variants[0]!.stock).toBe(11)
  })
  it('avisa lo vencido y lo próximo, no lo lejano ni lo que no tiene fecha', () => {
    const db = tracked(), only = { ...db, products: db.products.filter((p) => p.id === '050') }
    expect(expiring(only).map((x) => [x.lot.id, x.days])).toEqual([['vencido', -1], ['hoy', 0]])
  })
  it('una venta mientras se editan los lotes no se pierde', () => {
    const base = tracked().products.find((p) => p.id === '050')!, edit = (n: number) => ({ ...base, variants: base.variants.map((v, i) => (i ? v : { ...v, lots: v.lots.map((l) => (l.id === 'tarde' ? { ...l, qty: n } : l)) })) })
    const out = mergeProduct(edit(3), base, edit(10))
    expect(out.variants[0]!.lots.find((l) => l.id === 'tarde')!.qty).toBe(9)
    expect(out.variants[0]!.stock).toBe(16)
  })
  it('una venta mientras se reparten las existencias en lotes se descuenta', () => {
    const base = withStock(clean(), '050', 5).products.find((p) => p.id === '050')!, set = (stock: number) => ({ ...base, variants: base.variants.map((v) => ({ ...v, stock })) })
    const mine = { ...base, trackLots: true, variants: base.variants.map((v) => ({ ...v, lots: [lot(`n${v.id}`, day(90), 5)] })) }
    expect(mergeProduct(set(4), base, mine).variants.map((v) => v.stock)).toEqual([4, 4, 4])
  })
})
describe('pedidos y stock', () => {
  it('descuenta hasta 0 y luego rechaza', () => {
    const { db } = placeOrder(withStock(clean(), '050', 2), order('050', '050-1', 2))
    expect(db.products.find((p) => p.id === '050')!.variants[1]!.stock).toBe(0)
    expect(() => placeOrder(db, order('050', '050-1', 1))).toThrow(/agotar/)
  })
  it('suma líneas repetidas de la misma variante', () => {
    const l = { productId: '050', variantId: '050-0', qty: 2 }
    expect(() => placeOrder(withStock(clean(), '050', 3), order('050', '050-0', 1, { lines: [l, l] }))).toThrow(/quedan 1/)
  })
  it('la web no puede fijar el precio; la venta manual sí', () => {
    const db = withStock(clean(), '050', 3), lines = [{ productId: '050', variantId: '050-0', qty: 1, price: 1 }]
    expect(placeOrder(db, order('050', '050-0', 1, { lines })).order.subtotal).toBe(45000)
    expect(placeOrder(db, order('050', '050-0', 1, { lines, channel: 'manual', zoneId: null })).order.subtotal).toBe(1)
  })
  it('no vende productos ocultos en la web', () => {
    const db = withStock(clean(), '050', 3)
    const hidden = { ...db, products: db.products.map((p) => ({ ...p, active: false })) }
    expect(() => placeOrder(hidden, order('050', '050-0', 1))).toThrow(/disponible/)
  })
  it('cancelar devuelve el stock una sola vez', () => {
    const a = placeOrder(withStock(clean(), '050', 3), order('050', '050-0', 2))
    const b = changeStatus(a.db, a.order.id, 'cancelado')
    expect(b.products.find((p) => p.id === '050')!.variants[0]!.stock).toBe(3)
    expect(changeStatus(b, a.order.id, 'cancelado')).toBe(b)
    expect(() => changeStatus(b, a.order.id, 'pagado')).toThrow()
  })
})
describe('contabilidad', () => {
  it('cuenta solo ventas pagadas, sin el envío, y resta gastos fijos', () => {
    let { db, order: o } = placeOrder(withStock(clean(), '050', 3), order('050', '050-0', 2, { createdAt: now }))
    const m = monthKey(now)
    expect(monthSummary(db, m).revenue).toBe(0)
    db = { ...changeStatus(db, o.id, 'pagado'), expenses: [{ id: 'x', concept: 'Arriendo', category: 'Arriendo', amount: 10000, date: '2026-10-01', recurring: true, until: '2026-12' }] }
    expect(monthSummary(db, m)).toMatchObject({ revenue: 90000, cogs: 45000, expenses: 10000, profit: 35000 })
    expect(monthSummary(db, '2027-01').expenses).toBe(0)
    expect(monthSummary(db, '2026-09').margin).toBeNull()
  })
})
describe('gastos fijos', () => {
  const rent = { id: 'a', concept: 'Arriendo', category: 'Arriendo', amount: 60000, date: '2026-07-01', recurring: true, until: null }
  it('un cambio de valor no toca los meses anteriores', () => {
    const expenses = changeExpense(rent, { ...rent, amount: 80000 }, '2026-12', 'b'), db = { ...clean(), expenses }
    expect(monthSummary(db, '2026-11').expenses).toBe(60000)
    expect(monthSummary(db, '2026-12').expenses).toBe(80000)
    expect(monthSummary(db, '2027-03').expenses).toBe(80000)
  })
})
describe('dos dueñas editando a la vez', () => {
  const base = withStock(clean(), '050', 5).products.find((p) => p.id === '050')!
  it('conserva los cambios de la otra y las ventas en curso', () => {
    const now = { ...base, price: 48000, variants: base.variants.map((v, i) => (i ? v : { ...v, stock: 4 })) }
    const mine = { ...base, description: 'Nueva', variants: base.variants.map((v) => ({ ...v, stock: 10 })) }
    const out = mergeProduct(now, base, mine)
    expect(out).toMatchObject({ price: 48000, description: 'Nueva' })
    expect(out.variants.map((v) => v.stock)).toEqual([9, 10, 10])
  })
  it('mezcla listas por id: agregados, quitados y editados', () => {
    const b = [{ id: '1', n: 'a' }, { id: '2', n: 'b' }]
    expect(merge3([...b, { id: '3', n: 'c' }], b, [{ id: '1', n: 'x' }])).toEqual([{ id: '1', n: 'x' }, { id: '3', n: 'c' }])
    expect(merge3([{ id: '1', n: 'a' }], b, [{ id: '1', n: 'z' }, b[1]!])).toEqual([{ id: '1', n: 'z' }])
  })
})
describe('entregas en Cali y WhatsApp', () => {
  const cash = { method: 'efectivo', via: 'transferencia' } as const, db = withStock(clean(), '050', 5)
  const make = (extra: Partial<NewOrder>) => placeOrder(db, order('050', '050-0', 1, extra)).order
  it('la ciudad y la dirección salen de la forma de entrega', () => {
    expect(make({ zoneId: 'local', payment: cash })).toMatchObject({ delivery: 'local', customer: { city: 'Cali, Valle del Cauca', address: 'Calle 1' } })
    expect(make({ zoneId: 'recoger', payment: cash })).toMatchObject({ delivery: 'recoger', shipping: 0, customer: { address: '' } })
    expect(make({}).customer.city).toBe('Cali')
    expect(() => make({ payment: cash })).toThrow(/medio de pago/)
  })
  it('pagar al recibir solo se ofrece en la ciudad o en el local, y se puede apagar', () => {
    const has = (kind: 'local' | 'recoger' | 'envio', on = true) => payOptions({ ...db.settings.payment, cash: on }, false, kind).some((o) => o.method === 'efectivo')
    expect([has('local'), has('recoger'), has('envio'), has('local', false)]).toEqual([true, true, false, false])
  })
  it('solo ofrece las cuentas escritas; sin ninguna, ofrece las dos', () => {
    const list = (nequi: string, bancolombia: string) => payOptions({ ...db.settings.payment, nequi, bancolombia }, false, 'envio').map((o) => o.method)
    expect([list('3000000000', ''), list('', '')]).toEqual([['nequi'], ['nequi', 'bancolombia']])
  })
  it('cada pedido muestra un solo paso siguiente', () => {
    const paid = (o: ReturnType<typeof make>, status: 'pagado' | 'enviado' | 'entregado') => nextStep({ ...o, status })?.to
    expect(nextStep(make({ zoneId: 'local', payment: cash }))?.to).toBe('entregado')
    expect(nextStep(make({}))?.to).toBe('pagado')
    expect([paid(make({}), 'pagado'), paid(make({}), 'enviado'), paid(make({}), 'entregado')]).toEqual(['enviado', 'entregado', undefined])
    expect(paid(make({ zoneId: 'recoger' }), 'pagado')).toBe('entregado')
  })
  it('los mensajes llevan total, pago y entrega', () => {
    const s = { ...db.settings, address: 'Calle de ejemplo', payment: { ...db.settings.payment, nequi: '3000000000' } }, home = make({ zoneId: 'local', payment: cash })
    expect(orderMessage(home, 'Efectivo')).toMatch(/en efectivo al recibir[^]*Dirección: Calle 1, Cali/)
    expect(orderMessage(make({ zoneId: 'recoger' }), 'Nequi')).toContain('Lo recojo en el local')
    expect(replies(home, s).map((r) => r.label)).toEqual(['Confirmar el pedido', 'Avisar que va en camino'])
    expect(replies(make({}), s)).toMatchObject([{ label: 'Pedir el pago', text: expect.stringContaining('Nequi a 3000000000') }])
    expect(replies({ ...make({ zoneId: 'recoger' }), status: 'pagado' }, s).at(-1)!.text).toContain('Calle de ejemplo')
    expect(productMessage(db.products.find((p) => p.id === '050')!)).toMatch(/\$/)
    expect(productMessage(withStock(db, '050', 0).products.find((p) => p.id === '050')!)).toContain('agotado')
  })
  it('los datos guardados antes reciben las entregas nuevas sin perder las propias', () => {
    const old = clean(), was = (zones: object[]) => upgrade({ ...old, settings: { ...old.settings, zones } } as unknown as DB).settings.zones
    expect(was([{ id: 'local', name: 'a', detail: '', price: 8000, active: true }, { id: 'nacional', name: 'b', detail: '', price: 15000, active: true }, { id: 'especial', name: 'c', detail: '', price: 25000, active: true }]).map((z) => z.kind)).toEqual(['local', 'recoger', 'envio'])
    expect(was([{ id: 'x1', name: 'Tuluá', detail: '', price: 5000, active: true }])).toEqual([{ id: 'x1', kind: 'envio', name: 'Tuluá', detail: '', price: 5000, active: true }])
  })
})
describe('enlaces', () => {
  it('normaliza redes y descarta basura', () => {
    expect(socialLink('instagram', '@nidaria.lux')).toBe('https://www.instagram.com/nidaria.lux')
    expect(socialLink('tiktok', 'https://www.tiktok.com/@nidaria')).toBe('https://www.tiktok.com/@nidaria')
    expect(socialLink('instagram', 'javascript:alert(1)')).toBeNull()
  })
})
