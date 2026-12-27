import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { Order, OrderStatus } from '../data/types.ts'
import { DELIVERY, isOpen, nextStep, replies, statusLabel } from '../lib/messages.ts'
import { cop, dateTime, dayLabel, waLink } from '../lib/util.ts'
import { METHOD_LABEL } from '../services/payments.ts'
import { attempt } from '../ui/toast.tsx'
import { Modal, Photo, WhatsAppIcon } from '../ui/ui.tsx'
import { Chip, ConfirmButton, PageTitle } from './bits.tsx'

const TABS: Record<string, { label: string; test: (o: Order) => boolean }> = {
  '': { label: 'Por atender', test: isOpen }, entregados: { label: 'Entregados', test: (o) => o.status === 'entregado' },
  cancelados: { label: 'Cancelados', test: (o) => o.status === 'cancelado' }, todos: { label: 'Todos', test: () => true },
}
const TONE: Record<OrderStatus, string> = { pendiente: 'bg-[#443410] text-[#ffd98f]', pagado: 'bg-[#163c2a] text-[#a3e6c0]', enviado: 'bg-[#23315a] text-[#c3d0ff]', entregado: 'bg-linea text-tinta', cancelado: 'bg-[#4a211c] text-[#ffbdb0]' }
const move = (o: Order, to: OrderStatus, done: string) => attempt(() => store.setOrderStatus(o.id, to), done)

export function Orders() {
  const { orders } = useDB(), [q, setQ] = useSearchParams(), [limit, setLimit] = useState(30)
  const tab = Object.hasOwn(TABS, q.get('lista') ?? '') ? (q.get('lista') ?? '') : '', open = orders.find((o) => o.id === q.get('pedido'))
  const set = (k: string, v: string) => setQ((prev) => { const n = new URLSearchParams(prev); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true, preventScrollReset: true })
  const list = orders.filter(TABS[tab]!.test).sort((a, b) => b.createdAt - a.createdAt)
  return (
    <>
      <PageTitle>Pedidos</PageTitle>
      <div className="no-bar -mx-4 flex gap-3 overflow-x-auto px-5 pt-1 pb-5">{Object.entries(TABS).map(([k, t]) => <Chip key={k} on={tab === k} onClick={() => { setLimit(30); set('lista', k) }}>{t.label}{k !== 'todos' && ` (${orders.filter(t.test).length})`}</Chip>)}</div>
      {list.length ? <ul className="glass divide-y divide-linea rounded-card px-4 sm:px-6">{list.slice(0, limit).map((o) => <OrderCard key={o.id} o={o} />)}</ul>
        : <p className="py-16 text-center text-humo">{tab ? 'No hay pedidos en esta lista.' : 'No hay pedidos por atender.'}</p>}
      {list.length > limit && <button type="button" className="btn neu mt-6 w-full" onClick={() => setLimit(limit + 30)}>Ver más</button>}
      {/* Al abrir un pedido desde Inicio, cerrar la ventana deja a la persona en la lista. */}
      <Modal open={!!open} onClose={() => { if (q.has('pedido')) set('pedido', '') }} title={open ? `Pedido ${open.code}` : ''}>{open && <Detail o={open} />}</Modal>
    </>
  )
}

/** Lo que hay que saber de un pedido y, si falta algo, el botón con el paso que sigue. */
export function OrderCard({ o }: { o: Order }) {
  const next = nextStep(o)
  return (
    <li className="py-4">
      <Link to={`/admin/pedidos?pedido=${encodeURIComponent(o.id)}`} className="flex items-start gap-3">
        <span className="min-w-0 flex-1"><span className="block font-medium">{o.customer.name} <span className="font-normal text-humo">{o.code}</span></span><span className="block text-sm text-humo">{o.lines[0] && `${o.lines[0].qty} × ${o.lines[0].name}`}{o.lines.length > 1 && ` y ${o.lines.length - 1} más`}</span><span className="block text-sm text-humo">{o.delivery && `${DELIVERY[o.delivery]}, `}{dateTime(o.createdAt)}</span></span>
        <span className="flex-none text-right"><span className="block font-medium tabular-nums">{cop(o.total)}</span><Badge o={o} /></span>
      </Link>
      {next && <div className="mt-3 grid gap-3 sm:grid-cols-2"><Link to={`/admin/pedidos?pedido=${encodeURIComponent(o.id)}`} className="btn neu">Ver y responder</Link><ConfirmButton className="btn neu-vino" confirm="Toca de nuevo para confirmar" onConfirm={() => void move(o, next.to, next.done)}>{next.label}</ConfirmButton></div>}
    </li>
  )
}
const Badge = ({ o }: { o: Order }) => <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-sm ${TONE[o.status]}`}>{statusLabel(o)}</span>

function Detail({ o }: { o: Order }) {
  const { products, settings } = useDB(), lost = o.lines.some((l) => !products.some((p) => p.variants.some((v) => v.id === l.variantId)))
  const next = nextStep(o), answers = o.customer.phone ? replies(o, settings) : []
  return (
    <div className="space-y-5">
      <p className="flex items-center justify-between"><Badge o={o} /><span className="text-humo">{dateTime(o.createdAt)}</span></p>
      <address className="not-italic"><b className="font-medium">{o.customer.name}</b>{o.customer.phone && <span className="tabular-nums">, {o.customer.phone}</span>}{o.delivery === 'recoger' ? <><br />Lo recoge en el local</> : o.customer.address && <><br />{o.customer.address}{o.customer.city && <>, {o.customer.city}</>}</>}{o.customer.notes && <><br /><span className="text-humo">Nota: {o.customer.notes}</span></>}</address>
      {o.customer.phone && !o.demo && (
        <div><p className="label">Responder por WhatsApp</p><div className="grid gap-3 sm:grid-cols-2">
          {answers.map((r) => <a key={r.label} className="btn neu" target="_blank" rel="noopener noreferrer" href={waLink(`57${o.customer.phone}`, r.text)}><WhatsAppIcon size={19} />{r.label}</a>)}
          <a className="btn neu" target="_blank" rel="noopener noreferrer" href={waLink(`57${o.customer.phone}`, `Hola ${o.customer.name.split(' ')[0]}, te escribo de ${settings.storeName} por tu pedido ${o.code}.`)}><WhatsAppIcon size={19} />Escribir otra cosa</a>
        </div></div>
      )}
      <ul className="divide-y divide-linea border-y border-linea">{o.lines.map((l, i) => <li key={i} className="flex justify-between gap-3 py-2.5"><span>{l.qty} × {l.name}{l.variant && ` (${l.variant})`}{l.lots?.map((u) => <span key={u.id} className="block text-sm text-humo">{u.qty} del lote {u.code || 'sin código'}{u.expires && `, vence ${dayLabel(u.expires)}`}</span>)}</span><span className="tabular-nums">{cop(l.price * l.qty)}</span></li>)}</ul>
      <div className="space-y-1 tabular-nums">{o.zoneName && <p className="flex justify-between"><span>{o.zoneName}</span><span>{o.shipping ? cop(o.shipping) : 'Gratis'}</span></p>}<p className="flex justify-between text-lg font-semibold"><span>Total</span><span>{cop(o.total)}</span></p><p className="flex justify-between text-humo"><span>Pago</span><span>{METHOD_LABEL[o.payment.method]}{o.payment.method === 'efectivo' && o.status === 'pendiente' ? ', al recibir' : ''}{o.payment.via === 'pasarela' ? ', en línea' : ''}</span></p></div>
      {o.receipt ? <div><p className="label">Comprobante</p><Photo src={o.receipt} alt={`Comprobante del pedido ${o.code}`} className="max-h-96 w-full rounded-xl object-contain" /></div>
        : o.status === 'pendiente' && o.payment.method !== 'efectivo' && <p className="text-humo">Aún no hay comprobante aquí. Mira si te lo enviaron por WhatsApp.{store.remote && o.channel === 'web' && ' Si ya pagó, márcalo: sin pago ni comprobante, el pedido se cancela a las 48 horas.'}</p>}
      {next && <button type="button" className="btn neu-vino w-full" onClick={() => void move(o, next.to, next.done)}>{next.label}</button>}
      {o.status !== 'cancelado' && <ConfirmButton className="btn neu w-full" confirm="Sí, cancelar pedido" onConfirm={() => void move(o, 'cancelado', o.demo ? 'Pedido cancelado' : lost ? 'Pedido cancelado. Una de sus opciones ya no existe: ajusta esas unidades a mano' : 'Pedido cancelado y unidades devueltas al inventario')}>Cancelar pedido</ConfirmButton>}
    </div>
  )
}
