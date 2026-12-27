import { CircleCheck, Copy, Upload } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { Order } from '../data/types.ts'
import { orderMessage } from '../lib/messages.ts'
import { cop, waLink } from '../lib/util.ts'
import { METHOD_LABEL } from '../services/payments.ts'
import { attempt, toast } from '../ui/toast.tsx'
import { Modal, Photo, WhatsAppIcon } from '../ui/ui.tsx'

const STATUS: Record<Order['status'], string> = { pendiente: 'Pendiente de pago', pagado: 'Pago confirmado', enviado: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' }

/** El cliente ve su pedido con el enlace. Se vuelve a consultar al regresar a la pestaña y cada 30 segundos. */
function useTracked(code: string, token: string | null) {
  const [order, setOrder] = useState<Order | null>(), [failed, setFailed] = useState(false)
  const load = useCallback(() => store.findOrder(code, token).then((o) => { setOrder(o); setFailed(false) }, () => setFailed(true)), [code, token])
  useEffect(() => {
    void load()
    const look = () => { if (document.visibilityState === 'visible') void load() }
    const off = store.remote ? () => {} : store.subscribe(look), timer = store.remote ? setInterval(look, 30_000) : undefined
    document.addEventListener('visibilitychange', look)
    return () => { off(); clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [load])
  return { order, failed, load }
}

export function OrderPage() {
  const { code = '' } = useParams(), [q] = useSearchParams(), token = q.get('t'), { settings: s } = useDB(), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false)
  const { order: o, failed, load } = useTracked(code, token)
  if (o === undefined) return <div className="mx-auto max-w-lg px-5 py-28 text-center" role="status">{failed ? <><p>No pudimos cargar tu pedido. Revisa tu conexión.</p><button type="button" className="btn neu mt-6" onClick={() => void load()}>Intentar de nuevo</button></> : 'Buscando tu pedido…'}</div>
  if (!o) return <div className="mx-auto max-w-lg px-5 py-28 text-center"><h1 className="text-4xl">No encontramos ese pedido</h1><Link to="/tienda" className="btn neu-vino mt-8">Ver la tienda</Link></div>
  const waiting = o.status === 'pendiente', method = METHOD_LABEL[o.payment.method]
  const account = o.payment.method === 'nequi' ? s.payment.nequi : s.payment.bancolombia
  const cash = o.payment.method === 'efectivo', msg = orderMessage(o, method, store.remote ? location.href : undefined)
  const upload = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    await attempt(() => store.attachReceipt(o.code, token, f), 'Comprobante recibido')
    await load()
    setBusy(false)
  }
  const cancel = async () => {
    setBusy(true)
    if (await attempt(() => store.cancelOrder(o.code, token), 'Pedido cancelado')) scrollTo({ top: 0, behavior: 'smooth' })
    await load()
    setBusy(false); setAsk(false)
  }
  const off = o.status === 'cancelado'
  const copy = () => navigator.clipboard?.writeText(account).then(() => toast('Número copiado'), () => toast('No se pudo copiar', true)) ?? toast('Mantén presionado el número para copiarlo')
  return (
    <div className="mx-auto max-w-2xl px-4 pt-12 sm:px-5">
      <h1 className="text-[2.75rem] sm:text-6xl">{waiting ? `Gracias, ${o.customer.name.split(' ')[0]}` : STATUS[o.status]}</h1>
      <p className="mt-3 text-lg">Pedido <b className="font-semibold">{o.code}</b>. {waiting ? (cash ? 'Ya apartamos tus productos.' : o.receipt || !store.remote ? 'Apartamos tus productos mientras confirmamos el pago.' : 'Apartamos tus productos por 48 horas.') : off ? 'No tienes que pagar nada. Si ya habías pagado, escríbenos por WhatsApp.' : 'Te avisaremos por WhatsApp cualquier novedad.'}</p>

      {waiting && (
        <section className="glass mt-8 rounded-card p-6">
          <h2 className="text-2xl">Falta un paso: envíalo por WhatsApp</h2>
          <p className="mt-2">El mensaje ya va escrito con tu pedido. Solo tienes que tocar Enviar y por ahí coordinamos la entrega.</p>
          <a className="btn neu-vino mt-5 w-full" target="_blank" rel="noopener noreferrer" href={waLink(s.whatsapp, msg)}><WhatsAppIcon />Enviar por WhatsApp</a>
        </section>
      )}
      {waiting && cash && <section className="glass mt-5 rounded-card p-6"><h2 className="text-2xl">Pagas {cop(o.total)} en efectivo</h2><p className="mt-2">{o.delivery === 'recoger' ? `Cuando recojas tu pedido en el local${s.address ? `: ${[s.address, s.hours].filter(Boolean).join('. ')}` : ''}.` : 'Cuando recibas tu pedido.'}</p></section>}
      {waiting && !cash && o.payment.via === 'transferencia' && (
        <section className="glass mt-5 rounded-card p-6">
          <h2 className="text-2xl">Transfiere {cop(o.total)} por {method}</h2>
          {account
            ? <div className="neu-in mt-4 flex items-center justify-between gap-3 rounded-2xl p-4"><span><span className="block text-lg font-medium break-all tabular-nums select-all">{account}</span>{s.payment.holder && <span className="text-humo">A nombre de {s.payment.holder}</span>}</span><button type="button" className="icon-btn neu" onClick={copy} aria-label="Copiar número"><Copy size={18} /></button></div>
            : <p className="mt-3">Escríbenos por WhatsApp y te damos los datos de la cuenta.</p>}
          {o.receipt ? (
            <div className="mt-5 flex items-center gap-4">{store.remote ? <CircleCheck className="flex-none text-bien" size={28} /> : <Photo src={o.receipt} alt="Tu comprobante" className="h-24 w-18 rounded-xl" />}<p>Recibimos tu comprobante. Lo revisamos y te confirmamos.</p></div>
          ) : (<>
            <p className="mt-5 text-humo">Envía el comprobante por WhatsApp o súbelo aquí.</p>
            <label className={`btn neu mt-3 w-full cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-vino ${busy ? 'opacity-60' : ''}`}><Upload size={19} />{busy ? 'Subiendo…' : 'Subir comprobante'}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} /></label>
          </>)}
        </section>
      )}
      {waiting && o.payment.via === 'pasarela' && (
        <section className="glass mt-8 rounded-card p-6">
          <h2 className="text-2xl">Pago en línea con {method}</h2>
          <p className="mt-2">Prototipo: aquí se abrirá {s.payment.provider === 'wompi' ? 'Wompi' : 'ePayco'}. Mientras tanto puedes simular la respuesta; no se cobra nada.</p>
          <div className="mt-5 flex flex-wrap gap-4"><button type="button" className="btn neu-vino" onClick={() => void attempt(() => store.setOrderStatus(o.id, 'pagado'), 'Pago simulado aprobado')}>Simular pago aprobado</button><button type="button" className="btn neu" onClick={() => toast('Pago simulado rechazado. Tu pedido sigue apartado.', true)}>Simular rechazo</button></div>
        </section>
      )}
      {!waiting && <a className="btn neu-vino mt-6 w-full" target="_blank" rel="noopener noreferrer" href={waLink(s.whatsapp, `Hola, tengo una pregunta sobre el pedido ${o.code}${off ? ', que se canceló' : ''}.`)}><WhatsAppIcon />Escribir por WhatsApp</a>}
      {off && <Link to="/tienda" className="btn neu mt-4 w-full">Volver a la tienda</Link>}
      {waiting && !o.receipt && <button type="button" className="btn neu mt-4 w-full" disabled={busy} onClick={() => setAsk(true)}>Cancelar pedido</button>}
      {waiting && o.receipt && <p className="mt-4 text-center text-sm text-humo">¿Necesitas cancelar? Como ya enviaste el comprobante, escríbenos por WhatsApp.</p>}

      <section className="mt-10">
        <h2 className="text-2xl">Tu pedido</h2>
        <ul className="mt-2 divide-y divide-linea">{o.lines.map((l) => <li key={l.variantId} className="flex justify-between gap-4 py-3"><span>{l.qty} × {l.name}{l.variant && ` (${l.variant})`}</span><span className="tabular-nums">{cop(l.price * l.qty)}</span></li>)}</ul>
        <div className="space-y-1 border-t border-linea pt-3 tabular-nums"><p className="flex justify-between"><span>{o.zoneName}</span><span>{o.shipping ? cop(o.shipping) : 'Gratis'}</span></p><p className="flex justify-between text-lg font-semibold"><span>Total</span><span>{cop(o.total)}</span></p></div>
      </section>
      <Modal open={ask} onClose={() => setAsk(false)} title={`¿Cancelar el pedido ${o.code}?`}>
        <p>Los productos vuelven a la tienda y otra persona podrá comprarlos. Si ya transferiste, no lo canceles: sube el comprobante o escríbenos.</p>
        <div className="mt-6 space-y-4">
          <button type="button" className="btn neu-vino w-full" onClick={() => setAsk(false)}>No, conservar mi pedido</button>
          <button type="button" className="btn neu w-full" disabled={busy} onClick={() => void cancel()}>{busy ? 'Cancelando…' : 'Sí, cancelar pedido'}</button>
        </div>
      </Modal>
    </div>
  )
}
