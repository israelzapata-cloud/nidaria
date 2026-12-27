import { CATALOG } from './catalog.ts'
import type { DB, Expense, Order, Product, Settings, Variant, VariantKind } from './types.ts'
import { sellable } from '../lib/lots.ts'
import { salePrice, unitCost } from '../lib/pricing.ts'
import { addMonths, dayKey, monthKey } from '../lib/util.ts'

/** Números repetibles: el prototipo arranca igual en todos los equipos. */
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 }

/** Opciones de ejemplo por categoría. Sin entrada, el producto no tiene opciones. */
const OPTIONS: Record<string, { kind: VariantKind; names: string[] }> = {
  tazas: { kind: 'Color', names: ['Clásico', 'Mostaza', 'Verde'] }, materas: { kind: 'Color', names: ['Blanco', 'Terracota', 'Azul'] },
  velas: { kind: 'Presentación', names: ['Pequeña', 'Mediana', 'Grande'] }, regalos: { kind: 'Presentación', names: ['Sencilla', 'Doble', 'Familiar'] },
}
/** Promociones de ejemplo; se editan o apagan en Productos. */
const PROMOS: Record<string, Product['promo']> = {
  '056': { active: true, type: 'percent', value: 15 }, '057': { active: true, type: 'price', value: 49000 }, '059': { active: true, type: 'percent', value: 10 },
}
const SOLD_OUT = new Set(['060'])
/** Ejemplo de precio por presentación: la primera usa el precio del producto. */
const PRICES: Record<string, (number | null)[]> = { '058': [null, 64000, 110000] }
/** Ejemplo de lotes: días que faltan para que venzan. Uno queda dentro del aviso, para ver cómo se muestra. */
const LOTS: Record<string, number[]> = { '058': [45, 400] }
const half = (n: number) => Math.round((n * 0.5) / 500) * 500

export const DEFAULT_SETTINGS: Settings = {
  storeName: 'Nidaria',
  tagline: 'Regalos y cosas lindas para la casa',
  announcement: 'Domicilios en Cali, Valle del Cauca',
  whatsapp: '',
  whatsapp2: '',
  instagram: '',
  tiktok: '',
  city: 'Cali, Valle del Cauca',
  address: '',
  hours: '',
  zones: [
    { id: 'local', kind: 'local', name: 'Domicilio en Cali', detail: 'Mismo día o día siguiente', price: 8000, active: true },
    { id: 'recoger', kind: 'recoger', name: 'Recoger en el local', detail: 'Te avisamos cuando esté listo', price: 0, active: true },
    { id: 'nacional', kind: 'envio', name: 'Envío a otros municipios', detail: '2 a 4 días hábiles', price: 15000, active: true },
  ],
  freeShippingFrom: 200000,
  payment: { cash: true, mode: 'transfer', provider: 'wompi', nequi: '', bancolombia: '', holder: '' },
  policies: {
    // Borradores: lo que va entre corchetes lo completa el negocio en Ajustes → Políticas (el panel avisa mientras falte).
    exchanges: 'Puedes pedir un cambio dentro de los 5 días siguientes a la entrega, con el producto sin uso y en su empaque.',
    warranty: 'Si tu producto llega dañado, vencido o con un defecto, escríbenos por WhatsApp con una foto y lo revisamos contigo.',
    shipping: 'En Cali llevamos los pedidos a domicilio o los entregamos en el local. A otros municipios despachamos en 1 a 3 días hábiles después de confirmar el pago.',
    privacy: 'Esta es una tienda de demostración con una marca inventada. Lo que escribas se guarda solo en este navegador. En una tienda real, aquí va la política de tratamiento de datos del negocio.',
  },
  lowStock: 2,
  expiryDays: 90,
  hideSoldOut: false,
}

function products(now: number): Product[] {
  const r = rng(7)
  return CATALOG.map((c, i) => {
    const { kind, names } = OPTIONS[c.category] ?? { kind: null, names: ['Única'] }
    const variants: Variant[] = names.map((name, k) => ({ id: `${c.id}-${k}`, name, price: PRICES[c.id]?.[k] ?? null, cost: PRICES[c.id]?.[k] ? half(PRICES[c.id]![k]!) : null, lots: [], stock: SOLD_OUT.has(c.id) ? 0 : Math.floor(r() * 5) + (k === 1 ? 1 : 0) }))
    if (!SOLD_OUT.has(c.id) && variants.every((v) => !v.stock)) variants[0]!.stock = 2
    const days = LOTS[c.id]
    if (days) for (const v of variants) {
      v.lots = days.map((d, k) => ({ id: `${v.id}-l${k}`, code: `EJEMPLO-${k + 1}`, expires: dayKey(now + d * 86_400_000), qty: k ? 6 : 3 }))
      v.stock = sellable(v.lots, dayKey(now))
    }
    return {
      id: c.id, ref: c.ref, name: c.name, category: c.category, description: c.description,
      usage: '', ingredients: '', invima: '', cosmetic: false,
      images: [`/productos/${c.id}.webp`], variantKind: kind, variants, price: c.price,
      cost: half(c.price), trackLots: !!days,
      promo: PROMOS[c.id] ?? { active: false, type: 'percent', value: 10 },
      isNew: c.isNew, active: true, createdAt: now - i * 60_000, pending: { cost: false, stock: false },
    }
  })
}

function demoOrders(list: Product[], now: number): Order[] {
  const r = rng(42), out: Order[] = [], pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]!
  const month = monthKey(now)
  const perMonth = [14, 17, 16, 21, 24, 22]
  perMonth.forEach((n, i) => {
    const [y, m] = addMonths(month, i - 5).split('-').map(Number) as [number, number]
    const last = i === 5 ? new Date(now).getDate() : new Date(y, m, 0).getDate()
    for (let k = 0; k < n; k++) {
      const at = Math.min(new Date(y, m - 1, 1 + Math.floor(r() * last), 9 + Math.floor(r() * 10), Math.floor(r() * 60)).getTime(), now - 3_600_000)
      const lines = Array.from({ length: r() < 0.35 ? 2 : 1 }, () => {
        const p = pick(list), v = pick(p.variants)
        return { productId: p.id, variantId: v.id, name: p.name, variant: p.variantKind ? v.name : '', qty: r() < 0.12 ? 2 : 1, price: salePrice(p, v), cost: unitCost(p, v) }
      })
      const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0)
      out.push({
        id: `demo-${i}-${k}`, code: `EJ${100 + out.length}`, createdAt: at, channel: r() < 0.5 ? 'web' : 'manual', status: 'entregado',
        customer: { name: 'Cliente de ejemplo', phone: '', city: '', address: '', notes: '' }, lines, subtotal, zoneName: '', delivery: null, shipping: 0, total: subtotal,
        payment: { method: pick(['nequi', 'bancolombia', 'efectivo'] as const), via: 'transferencia' }, receipt: null, demo: true,
      })
    }
  })
  return out.sort((a, b) => b.createdAt - a.createdAt)
}

function demoExpenses(now: number): Expense[] {
  const start = addMonths(monthKey(now), -5), cur = monthKey(now)
  const fixed = (id: string, concept: string, category: string, amount: number): Expense => ({ id, concept, category, amount, date: `${start}-01`, recurring: true, until: null, demo: true })
  const once = (id: string, concept: string, category: string, amount: number, ym: string): Expense => ({ id, concept, category, amount, date: `${ym}-05`, recurring: false, until: null, demo: true })
  return [
    fixed('g1', 'Internet y celular', 'Servicios', 60000), fixed('g2', 'Publicidad en redes', 'Publicidad', 80000), fixed('g3', 'Bolsas y empaques', 'Empaques', 45000),
    once('g4', 'Fotos de producto', 'Publicidad', 90000, addMonths(cur, -2)), once('g5', 'Tarjetas de agradecimiento', 'Empaques', 38000, cur),
  ]
}

export function createSeed(now = Date.now()): DB {
  const list = products(now)
  return {
    version: 1, products: list, orders: demoOrders(list, now), expenses: demoExpenses(now), settings: structuredClone(DEFAULT_SETTINGS), seq: 1000,
    categories: [
      { id: 'regalos', name: 'Regalos', adult: false }, { id: 'tazas', name: 'Tazas', adult: false }, { id: 'velas', name: 'Velas', adult: false },
      { id: 'materas', name: 'Materas', adult: false }, { id: 'hogar', name: 'Hogar', adult: false },
    ],
    owners: [{ id: 'd1', name: 'Dueña', pin: '1234' }, { id: 'd2', name: 'Ayudante', pin: '1234' }],
  }
}
