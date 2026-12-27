import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { Customer, DeliveryKind } from '../data/types.ts'
import { shippingCost } from '../lib/pricing.ts'
import { cop, phone10 } from '../lib/util.ts'
import { gatewayReady, payOptions } from '../services/payments.ts'
import { attempt, toast } from '../ui/toast.tsx'
import { Modal, Photo } from '../ui/ui.tsx'
import { FreeShipping } from './CartDrawer.tsx'
import { clearCart, useCart } from './cart.ts'
import type { ShopContext } from './ShopLayout.tsx'

const EMPTY: Customer = { name: '', phone: '', city: '', address: '', notes: '' }
/** Para recorrer la demostración sin escribir datos propios. */
const SAMPLE: Customer = { name: 'Ana Ejemplo', phone: '3000000000', city: 'Cali', address: 'Calle 1 # 2-3, barrio Ejemplo', notes: '' }
type Errors = Partial<Record<keyof Customer | 'consent', string>>
const validate = (c: Customer, consent: boolean, kind: DeliveryKind | undefined): Errors => {
  const e: Errors = {}
  if (c.name.trim().length < 3) e.name = 'Escribe tu nombre y apellido.'
  if (!/^3\d{9}$/.test(phone10(c.phone))) e.phone = 'Escribe un celular de 10 dígitos que empiece por 3.'
  if (kind === 'envio' && c.city.trim().length < 3) e.city = 'Escribe tu ciudad.'
  if (kind !== 'recoger' && c.address.trim().length < 5) e.address = 'Escribe la dirección con barrio.'
  if (!consent) e.consent = 'Necesitamos tu autorización para entregar el pedido.'
  return e
}

export function Checkout() {
  const { settings: s } = useDB(), { lines, subtotal, blocked } = useCart(), navigate = useNavigate(), { openPolicy } = useOutletContext<ShopContext>()
  const [consent, setConsent] = useState(false)
  const zones = s.zones.filter((z) => z.active)
  const [c, setC] = useState(EMPTY), [errors, setErrors] = useState<Errors>({}), [zone, setZone] = useState(zones[0]?.id ?? null), [pay, setPay] = useState(''), [busy, setBusy] = useState(false), [leave, setLeave] = useState(false)
  const picked = zones.find((z) => z.id === zone) ?? zones[0], kind = picked?.kind, zoneId = picked?.id ?? null
  const options = payOptions(s.payment, !store.remote || gatewayReady(), kind), option = options.find((o) => o.method + o.via === pay) ?? options[0]!
  const shipping = shippingCost(subtotal, zoneId, s)

  if (!lines.length && !busy) return <div className="mx-auto max-w-lg px-5 py-28 text-center"><h1 className="text-4xl">Tu bolsa está vacía</h1><Link to="/tienda" className="btn neu-vino mt-8">Ver la tienda</Link></div>

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs = validate(c, consent, kind)
    setErrors(errs)
    const first = Object.keys(errs)[0]
    if (first) { document.getElementById(`c-${first}`)?.focus(); return }
    setBusy(true)
    const ok = await attempt(async () => {
      const order = await store.createOrder({
        channel: 'web', zoneId, consent, payment: { method: option.method, via: option.via },
        customer: { name: c.name.trim(), phone: phone10(c.phone), city: c.city.trim(), address: c.address.trim(), notes: c.notes.trim() },
        lines: lines.map((l) => ({ productId: l.product.id, variantId: l.variant.id, qty: l.qty })),
      })
      clearCart()
      navigate(`/pedido/${order.code}${order.token ? `?t=${order.token}` : ''}`, { replace: true })
    })
    if (!ok) setBusy(false)
  }
  const cancel = (empty: boolean) => {
    setLeave(false)
    navigate('/tienda', { replace: true })
    if (empty) clearCart()
    toast(empty ? 'Pedido cancelado' : 'Guardamos tu bolsa para después')
  }
  const field = (k: keyof Customer, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`c-${k}`}>{label}</label>
      <input id={`c-${k}`} className="field" value={c[k]} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `e-${k}` : undefined} onChange={(e) => { setC({ ...c, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: undefined }) }} {...props} />
      {errors[k] && <p id={`e-${k}`} className="mt-1 text-sm text-error">{errors[k]}</p>}
    </div>
  )
  const radio = 'flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border border-linea bg-white/4 px-4 py-3 transition-colors hover:bg-white/7 has-checked:border-vino has-checked:bg-vino/10 has-focus-visible:outline-2 has-focus-visible:outline-vino'

  return (
    <>
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-7xl gap-8 px-4 pt-8 sm:px-6 lg:gap-14 lg:pt-14 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-10">
        <h1 className="text-[2.75rem] sm:text-6xl">Haz tu pedido</h1>
        {!store.remote && (
          <section aria-label="Aviso de demostración" className="glass rounded-card p-5 sm:p-6">
            <p className="max-w-prose"><b className="font-semibold">Esta es una demostración.</b> No se cobra ni se entrega nada, y lo que escribas queda solo en este navegador.</p>
            <button type="button" className="btn neu mt-4" onClick={() => { setC(SAMPLE); setErrors({}) }}>Usar datos de ejemplo</button>
          </section>
        )}
        <fieldset className="space-y-3">
          <legend className="mb-4 font-display text-2xl">¿Cómo lo quieres recibir?</legend>
          {zones.map((z) => {
            const cost = shippingCost(subtotal, z.id, s)
            return <label key={z.id} className={radio}><input type="radio" name="zona" className="marca" checked={zoneId === z.id} onChange={() => setZone(z.id)} /><span className="flex-1"><span className="block font-medium">{z.name}</span><span className="text-sm text-humo">{z.kind === 'recoger' && s.address ? [s.address, s.hours].filter(Boolean).join('. ') : z.detail}</span></span><span className="font-medium tabular-nums">{cost ? cop(cost) : 'Gratis'}</span></label>
          })}
          {!zones.length && <p>Por ahora no hay entregas disponibles. Escríbenos por WhatsApp.</p>}
        </fieldset>
        <section className="space-y-4">
          <h2 className="text-2xl">Tus datos</h2>
          {field('name', 'Nombre y apellido', { autoComplete: 'name' })}
          {field('phone', 'Celular (WhatsApp)', { type: 'tel', inputMode: 'tel', autoComplete: 'tel-national', placeholder: '300 000 0000' })}
          {kind === 'envio' && field('city', 'Ciudad o municipio', { autoComplete: 'address-level2' })}
          {kind !== 'recoger' && field('address', kind === 'local' ? `Dirección y barrio en ${s.city.split(',')[0]}` : 'Dirección y barrio', { autoComplete: 'street-address' })}
          {field('notes', kind === 'recoger' ? 'Algo que debamos saber (opcional)' : 'Indicaciones para la entrega (opcional)')}
        </section>
        <fieldset className="space-y-3">
          <legend className="mb-4 font-display text-2xl">¿Cómo quieres pagar?</legend>
          {options.map((o) => <label key={`${o.method}-${o.via}`} className={radio}><input type="radio" name="pago" className="marca" checked={option === o} onChange={() => setPay(o.method + o.via)} /><span><span className="block font-medium">{o.title}</span><span className="text-sm text-humo">{o.detail}</span></span></label>)}
        </fieldset>
      </div>
      <aside className="glass h-fit rounded-card p-5 sm:p-6 lg:sticky lg:top-28">
        <h2 className="text-2xl">Resumen</h2>
        <ul className="mt-3 divide-y divide-linea">
          {lines.map((l) => <li key={l.variant.id} className="flex items-center gap-3 py-3"><Photo src={l.product.images[0]} alt="" sizes="56px" className="h-18 w-14 flex-none rounded-lg" /><span className="min-w-0 flex-1"><span className="block leading-snug">{l.product.name}</span><span className="text-sm text-humo">{l.product.variantKind ? `${l.variant.name}, ` : ''}{l.qty} {l.qty === 1 ? 'unidad' : 'unidades'}</span>{l.short && <span className="block text-sm text-error">{l.variant.stock ? `Solo quedan ${l.variant.stock}` : 'Se agotó'}</span>}</span><span className="tabular-nums">{cop(l.price * l.qty)}</span></li>)}
        </ul>
        <div className="mt-3 space-y-2 border-t border-linea pt-4 tabular-nums">
          <p className="flex justify-between"><span>Subtotal</span><span>{cop(subtotal)}</span></p>
          <p className="flex justify-between"><span>{picked?.name ?? 'Entrega'}</span><span>{shipping ? cop(shipping) : 'Gratis'}</span></p>
          <p className="flex justify-between text-xl font-semibold"><span>Total</span><span>{cop(subtotal + shipping)}</span></p>
        </div>
        {picked && picked.price > 0 ? <div className="my-5"><FreeShipping subtotal={subtotal} /></div> : <div className="h-5" />}
        {blocked && <p className="mb-3 text-error">Cambió la disponibilidad. Ajusta tu bolsa para continuar.</p>}
        <div className="mb-5">
          <div className="flex items-start gap-3">
            <input id="c-consent" type="checkbox" className="marca mt-0.5" checked={consent} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'e-consent' : undefined} onChange={(e) => { setConsent(e.target.checked); if (errors.consent) setErrors({ ...errors, consent: undefined }) }} />
            <label htmlFor="c-consent" className="text-sm">Soy mayor de 18 años y autorizo a {s.storeName} a usar mis datos para gestionar este pedido.</label>
          </div>
          <button type="button" className="min-h-11 pl-9 text-left text-sm text-vino underline underline-offset-4" onClick={() => openPolicy('privacy')}>Leer la política de datos personales</button>
          {errors.consent && <p id="e-consent" role="alert" className="pl-9 text-sm text-error">{errors.consent}</p>}
        </div>
        <button type="submit" className="btn neu-vino w-full" disabled={busy || blocked || !zoneId}>{busy ? 'Confirmando…' : 'Hacer mi pedido'}</button>
        <p className="mt-3 text-center text-sm text-humo">Después lo envías por WhatsApp para coordinar la entrega.</p>
        <button type="button" className="btn neu mt-4 w-full" disabled={busy} onClick={() => setLeave(true)}>Cancelar pedido</button>
      </aside>
    </form>
    <Modal open={leave} onClose={() => setLeave(false)} title="¿Cancelar el pedido?">
      <p>Todavía no has comprado nada. Puedes guardar la bolsa y terminar otro día, o vaciarla.</p>
      <div className="mt-6 space-y-4">
        <button type="button" className="btn neu-vino w-full" onClick={() => setLeave(false)}>Seguir con mi pedido</button>
        <button type="button" className="btn neu w-full" onClick={() => cancel(false)}>Salir y guardar la bolsa</button>
        <button type="button" className="btn neu w-full" onClick={() => cancel(true)}>Cancelar y vaciar la bolsa</button>
      </div>
    </Modal>
    </>
  )
}
