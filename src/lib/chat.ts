import type { DB } from '../data/types.ts'
import { payOptions } from '../services/payments.ts'
import { fromPrice, listPrice, salePrice } from './pricing.ts'
import { cop, normalize } from './util.ts'

/** Lo único que el asistente sabe de la tienda. Sale del panel, así que un cambio de precio o de unidades se nota en la respuesta siguiente. */
export interface ChatFacts {
  store: string; city: string; address: string; hours: string
  products: { id: string; name: string; category: string; description: string; option: string | null; price: number; before: number; varies: boolean; options: { name: string; price: number; stock: number }[] }[]
  delivery: { name: string; detail: string; price: number }[]
  freeFrom: number
  payments: string[]
  policies: { exchanges: string; warranty: string; shipping: string }
}
/** `products`: fichas que se muestran bajo el mensaje. `person`: ofrecer el paso a WhatsApp. */
export interface ChatReply { text: string; products: string[]; person: boolean }
export interface ChatTurn { role: 'user' | 'assistant'; content: string }
export const MAX_QUESTION = 400, MAX_TURNS = 20

export function chatFacts({ products, categories, settings: s }: DB): ChatFacts {
  return {
    store: s.storeName, city: s.city, address: s.address, hours: s.hours,
    products: products.filter((p) => p.active).map((p) => {
      const from = fromPrice(p)
      return {
        id: p.id, name: p.name, category: categories.find((c) => c.id === p.category)?.name ?? '', description: p.description, option: p.variantKind,
        price: from.price, before: listPrice(p, from.variant), varies: from.varies, options: p.variants.map((v) => ({ name: v.name, price: salePrice(p, v), stock: v.stock })),
      }
    }),
    delivery: s.zones.filter((z) => z.active).map(({ name, detail, price }) => ({ name, detail, price })),
    freeFrom: s.freeShippingFrom,
    payments: payOptions(s.payment, false).map((o) => o.title),
    policies: { exchanges: s.policies.exchanges, warranty: s.policies.warranty, shipping: s.policies.shipping },
  }
}

type Item = ChatFacts['products'][number]
const STOP = new Set('una uno unos unas los las del con por para que cual cuales como esta este esto ese esa hay tienen tiene tienes venden quiero quisiera busco necesito algo alguna alguno mas muy cuanto cuesta cuestan vale valen precio precios mis sus casa hola buenas buenos dias tardes noches gracias favor me gustaria comprar ver sin son'.split(' '))
const stem = (w: string) => w.replace(/(?<=[^aeiou])es$|s$/, '')
const words = (t: string) => normalize(t).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem)
const left = (p: Item) => p.options.reduce((a, o) => a + o.stock, 0)
const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a.at(-1)}`)

/** Productos que mejor encajan con la pregunta: pesa más el nombre, luego la categoría y al final la descripción. */
function match(q: string, items: Item[], least = 1): Item[] {
  const ask = new Set(words(q))
  const scored = items.map((p) => {
    const name = words(p.name), cat = words(p.category), desc = words(p.description)
    return { p, n: [...ask].reduce((a, w) => a + (name.includes(w) ? 3 : cat.includes(w) ? 2 : w.length > 4 && desc.includes(w) ? 1 : 0), 0) }
  })
  const best = Math.max(0, ...scored.map((x) => x.n))
  return best >= least ? scored.filter((x) => x.n === best).map((x) => x.p) : []
}
/** «50.000», «50000», «50 mil» o «50k». */
function budget(q: string): number | null {
  const m = /(?:menos de|hasta|maximo|max|tengo|presupuesto(?: de)?|por)\s*\$?\s*(\d[\d.]*)\s*(mil|k)?\b/.exec(normalize(q))
  if (!m) return null
  const n = Number(m[1]!.replace(/\./g, '')) * (m[2] ? 1000 : 1)
  return n >= 1000 ? n : null
}
const detail = (p: Item) => {
  if (!left(p)) return `${p.name} se agotó por ahora. ${p.description}`
  const open = p.options.filter((o) => o.stock > 0)
  const price = p.varies ? `${p.name} va desde ${cop(p.price)}` : `${p.name} cuesta ${cop(p.price)}${p.price < p.before ? ` (antes ${cop(p.before)})` : ''}`
  const opts = p.option ? ` ${p.option === 'Color' ? 'Colores disponibles' : 'Opciones disponibles'}: ${list(open.map((o) => (p.varies ? `${o.name} ${cop(o.price)}` : o.name)))}.` : ' Hay unidades disponibles.'
  return `${price}. ${p.description}${opts}`
}

/** Respuestas guiadas, sin IA: reconocen los temas frecuentes y contestan con los datos de la tienda. `last` = productos del mensaje anterior. */
export function guided(question: string, f: ChatFacts, last: string[] = []): ChatReply {
  const q = normalize(question), has = (r: RegExp) => r.test(q)
  const parts: string[] = []
  let products: Item[] = [], person = false

  if (has(/\bpersona\b|asesor|humano|\bagente\b|hablar con alguien|queja|reclam/)) return { text: 'Claro. Toca el botón de abajo para seguir por WhatsApp con una persona del equipo.', products: [], person: true }
  if (has(/(mi|del) (pedido|orden|compra)|rastre|no (me )?(ha )?lleg/)) return { text: 'Desde aquí no puedo ver los pedidos. Escríbenos por WhatsApp con el código de tu pedido y el equipo te dice cómo va.', products: [], person: true }

  const broken = has(/danad|\brot[oa]s?\b|defect|garantia|quebrad/)
  if (broken) { parts.push(f.policies.warranty); person = true }
  if (!broken && has(/\bcambi|devol|reembols/)) parts.push(f.policies.exchanges)
  const ship = has(/\benvi(o|a|e)|domicilio|despach|\bentrega|recog|municipio|flete|otra ciudad/) && !has(/contra ?entrega/)
  if (ship) parts.push([...f.delivery.map((z) => `${z.name}: ${z.price ? cop(z.price) : 'gratis'}. ${z.detail}.`), ...(f.freeFrom ? [`Desde ${cop(f.freeFrom)} el envío va gratis.`] : [])].join('\n'))
  if (has(/\bpag(o|a|ar|os|an|as)\b|nequi|bancolombia|efectivo|transfer|tarjeta|contra ?entrega|\bpse\b/)) {
    parts.push(`${has(/tarjeta/) && !f.payments.some((p) => /tarjeta/i.test(p)) ? 'Por ahora no tenemos pago con tarjeta. ' : ''}Puedes pagar con: ${list(f.payments.map((p) => p.toLowerCase().replace('nequi', 'Nequi').replace('bancolombia', 'Bancolombia').replace('pse', 'PSE')))}. Pagar al recibir no aplica para envíos a otros municipios.`)
  }
  if (!ship && has(/horario|a que hora|abren|abiert|direccion|ubicad|donde (esta|queda)/)) {
    const known = [f.address, f.hours].filter(Boolean)
    parts.push(known.length ? `Estamos en ${[f.address, f.city].filter(Boolean).join(', ')}.${f.hours ? ` Horario: ${f.hours}.` : ''}` : `Estamos en ${f.city}. El equipo te confirma la dirección y el horario por WhatsApp.`)
    if (!known.length) person = true
  }

  const max = budget(question), stock = f.products.filter((p) => left(p) > 0)
  // Si ya se contestó un tema, una palabra suelta de la descripción no basta: la «tarjeta» de pago no es la de cumpleaños.
  const found = broken ? [] : match(question, f.products, parts.length ? 2 : 1), cheap = has(/barat|economic|menor precio/)
  if (has(/promo|descuent|oferta|rebaj/)) {
    products = stock.filter((p) => p.price < p.before)
    parts.push(products.length ? 'Estos productos están en promoción:' : 'Por ahora no hay promociones activas.')
  } else if (max !== null) {
    products = (found.length ? found : stock).filter((p) => left(p) > 0 && p.price <= max).sort((a, b) => b.price - a.price)
    parts.push(products.length ? `Con ${cop(max)} te alcanza para:` : `No tengo productos disponibles de ${cop(max)} o menos.`)
  } else if (cheap) {
    products = (found.length ? found : stock).filter((p) => left(p) > 0).sort((a, b) => a.price - b.price)
    parts.push(products.length ? 'Lo más económico que tenemos:' : 'Por ahora no hay unidades de eso.')
  } else if (found.length === 1) { products = found; parts.push(detail(found[0]!)) }
  else if (found.length) { products = found.toSorted((a, b) => Number(left(b) > 0) - Number(left(a) > 0)); parts.push('Esto es lo que tenemos:') }
  else if (has(/regal|cumple|aniversario|\bmama\b|novi[oa]|amig[oa]|sorpresa/)) {
    products = [...stock.filter((p) => words(p.category).includes('regalo')), ...stock.filter((p) => !words(p.category).includes('regalo'))]
    parts.push('Para regalar te sugiero:')
  } else if (!parts.length && has(/cuanto|precio|vale|cuesta|disponib|queda|color|tamano|opcion/) && last.length) {
    products = f.products.filter((p) => last.includes(p.id))
    parts.push(products.length === 1 ? detail(products[0]!) : 'Estos son los precios:')
  } else if (!parts.length && has(/producto|catalogo|que (venden|tienen)|categoria|\bver todo\b/)) {
    products = stock
    parts.push(`Tenemos ${list([...new Set(f.products.map((p) => p.category.toLowerCase()))])}. Por ejemplo:`)
  }

  if (!parts.length) {
    if (has(/gracias|chao|adios|hasta luego/)) return { text: 'Con gusto. Aquí estoy si necesitas algo más.', products: [], person: false }
    if (has(/^(hola|buen[oa]s?|hey|saludos)\b/) && words(question).length < 2) return { text: `Hola, soy el asistente virtual de ${f.store}. ¿Buscas un regalo, algo para tu casa o información de envíos?`, products: [], person: false }
    return { text: 'No tengo esa respuesta. Puedo ayudarte con productos, precios, envíos, pagos y cambios, o pasarte con una persona.', products: [], person: true }
  }
  return { text: parts.join('\n\n'), products: products.slice(0, 3).map((p) => p.id), person }
}
