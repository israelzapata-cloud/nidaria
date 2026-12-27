import type { DeliveryKind, Order, OrderStatus, Product, Settings } from '../data/types.ts'
import { salePrice } from './pricing.ts'
import { cop } from './util.ts'

/** Mensajes de WhatsApp ya escritos y el paso que sigue en cada pedido. Sin pantallas, para poder probarlo. */
export const DELIVERY: Record<DeliveryKind, string> = { local: 'Domicilio', recoger: 'Recoge en el local', envio: 'Envío' }
const isCash = (o: Order) => o.payment.method === 'efectivo'
/** Falta cobrarlo o entregarlo. */
export const isOpen = (o: Order) => o.status !== 'entregado' && o.status !== 'cancelado'

/** Un solo paso a la vez. Lo que se paga al recibir se cobra y se entrega junto; solo los envíos pasan por «enviado». */
export function nextStep(o: Order): { to: OrderStatus; label: string; done: string } | null {
  if (!isOpen(o)) return null
  if (o.status === 'pendiente') return isCash(o)
    ? { to: 'entregado', label: 'Ya lo entregué y me pagó', done: 'Pedido entregado y pagado' }
    : { to: 'pagado', label: 'Ya me llegó el pago', done: 'Pago confirmado' }
  return o.status === 'pagado' && o.delivery === 'envio' ? { to: 'enviado', label: 'Ya lo envié', done: 'Pedido enviado' } : { to: 'entregado', label: 'Ya lo entregué', done: 'Pedido entregado' }
}
export function statusLabel(o: Order) {
  if (o.status === 'pendiente') return isCash(o) ? 'Por entregar' : 'Espera el pago'
  return ({ pagado: o.delivery === 'envio' ? 'Pagado, por enviar' : 'Pagado, por entregar', enviado: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' })[o.status]
}

const items = (o: Order) => o.lines.map((l) => `• ${l.qty} x ${l.name}${l.variant ? ` (${l.variant})` : ''}: ${cop(l.price * l.qty)}`)
const payment = (o: Order, method: string) => (isCash(o) ? 'en efectivo al recibir' : method)

/** Lo que el cliente le envía al negocio. */
export const orderMessage = (o: Order, method: string, link?: string) => [
  `Hola, quiero hacer este pedido (${o.code}):`, ...items(o), ...(o.zoneName ? [`${o.zoneName}: ${o.shipping ? cop(o.shipping) : 'gratis'}`] : []), `*Total: ${cop(o.total)}*`, '',
  `Pago: ${payment(o, method)}`, `Nombre: ${o.customer.name}`, ...(o.delivery === 'recoger' ? ['Lo recojo en el local'] : [`Dirección: ${o.customer.address}, ${o.customer.city}`]),
  ...(o.customer.notes ? [`Nota: ${o.customer.notes}`] : []), ...(link ? ['', `Seguimiento: ${link}`] : []),
].join('\n')

/** Respuestas que la dueña envía con un toque, según cómo va el pedido. */
export function replies(o: Order, s: Settings): { label: string; text: string }[] {
  const hi = `Hola ${o.customer.name.split(' ')[0]}`, place = [s.address, s.hours].filter(Boolean).join('. '), out: { label: string; text: string }[] = []
  if (o.status === 'cancelado') return []
  if (o.status === 'entregado') return [{ label: 'Dar las gracias', text: `${hi}, gracias por tu compra en ${s.storeName}. Si tienes alguna duda con tus productos, escríbeme por aquí.` }]
  if (o.status === 'pendiente') {
    const number = o.payment.method === 'nequi' ? s.payment.nequi : s.payment.bancolombia, bank = o.payment.method === 'nequi' ? 'Nequi' : 'Bancolombia'
    const pay = isCash(o) ? 'Lo pagas en efectivo cuando lo recibas.' : `Puedes pagar por ${bank}${number ? ` a ${number}${s.payment.holder ? `, a nombre de ${s.payment.holder}` : ''}` : '; ya te paso los datos'}. Cuando pagues, envíame el comprobante por aquí.`
    out.push({ label: isCash(o) ? 'Confirmar el pedido' : 'Pedir el pago', text: [`${hi}, recibimos tu pedido ${o.code}:`, ...items(o), ...(o.shipping ? [`${o.zoneName}: ${cop(o.shipping)}`] : []), `*Total: ${cop(o.total)}*`, '', pay].join('\n') })
  }
  if (o.status === 'pagado') out.push({ label: 'Avisar que llegó el pago', text: `${hi}, ya recibimos tu pago del pedido ${o.code}. Gracias. Te aviso cuando ${o.delivery === 'recoger' ? 'esté listo para recoger' : 'vaya en camino'}.` })
  if (o.status !== 'pendiente' || isCash(o)) out.push(o.delivery === 'recoger'
    ? { label: 'Avisar que está listo', text: `${hi}, tu pedido ${o.code} ya está listo. Te esperamos en el local${place ? `: ${place}` : ''}.` }
    : { label: o.delivery === 'envio' ? 'Avisar que lo envié' : 'Avisar que va en camino', text: `${hi}, tu pedido ${o.code} va en camino${o.customer.address ? ` a ${o.customer.address}` : ''}.${isCash(o) ? ` Son ${cop(o.total)} en efectivo.` : ''}` })
  return out
}

/** Para responder «¿cuánto vale?»: solo las opciones que hay. */
export function productMessage(p: Product, link?: string) {
  const open = p.variants.filter((v) => v.stock > 0), same = new Set(open.map((v) => salePrice(p, v))).size < 2
  return [`*${p.name}*`, ...(same ? [cop(salePrice(p, open[0] ?? p.variants[0])), ...(p.variantKind && open.length ? [`${p.variantKind}: ${open.map((v) => v.name).join(', ')}`] : [])] : open.map((v) => `• ${v.name}: ${cop(salePrice(p, v))}`)),
    ...(open.length ? [] : ['Por ahora está agotado.']), ...(link ? ['', link] : [])].join('\n')
}
