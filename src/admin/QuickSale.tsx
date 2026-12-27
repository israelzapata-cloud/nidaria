import { Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { NewOrder, PaymentMethod, Product, Variant } from '../data/types.ts'
import { takeLots, today } from '../lib/lots.ts'
import { salePrice, shippingCost, totalStock } from '../lib/pricing.ts'
import { cop, dayKey, dayLabel, normalize, phone10 } from '../lib/util.ts'
import { METHOD_LABEL } from '../services/payments.ts'
import { attempt, toast } from '../ui/toast.tsx'
import { Modal, Photo, Price, Qty } from '../ui/ui.tsx'
import { Chip, Field, Money } from './bits.tsx'

/** Venta de mostrador o pedido que llegó por WhatsApp. Los dos descuentan las unidades al guardar. */
export function QuickSale({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <Modal open={open} onClose={onClose} title="Anotar venta o pedido">{open && <Body onDone={onClose} />}</Modal>
}

interface Line { product: Product; variant: Variant; qty: number; price: number }
type Picked = { productId: string; variantId: string; qty: number; price: number }

function Body({ onDone }: { onDone: () => void }) {
  const { products } = useDB(), [picked, setPicked] = useState<Picked[]>([]), [step, setStep] = useState<'elegir' | 'datos'>('elegir')
  // Al elegir, la cantidad se ajusta al inventario en vivo. Después ya no: si otra venta se lleva las unidades, guardar avisa
  // cuáles faltan, en vez de quitar productos del pedido sin decir nada.
  const lines = picked.flatMap((l): Line[] => {
    const product = products.find((p) => p.id === l.productId), variant = product?.variants.find((v) => v.id === l.variantId)
    if (!product || !variant || (step === 'elegir' && !variant.stock)) return []
    return [{ product, variant, price: l.price, qty: step === 'elegir' ? Math.min(l.qty, variant.stock) : l.qty }]
  })
  const add = (p: Product, v: Variant) => setPicked((x) => (x.some((l) => l.variantId === v.id) ? x.map((l) => (l.variantId === v.id ? { ...l, qty: Math.min(l.qty + 1, v.stock) } : l)) : [...x, { productId: p.id, variantId: v.id, qty: 1, price: salePrice(p, v) }]))
  const patch = (id: string, next: Partial<Picked>) => setPicked((x) => x.map((l) => (l.variantId === id ? { ...l, ...next } : l)))
  const total = lines.reduce((a, l) => a + l.price * l.qty, 0)
  if (step === 'datos' && lines.length) return <Finish lines={lines} subtotal={total} onBack={() => setStep('elegir')} onDone={onDone} />
  return (
    <div className="space-y-5">
      {lines.length > 0 && (
        <div className="neu-in rounded-2xl p-4">
          <ul className="divide-y divide-linea">{lines.map(({ product: p, variant: v, qty, price }) => (
            <li key={v.id} className="py-3 first:pt-0">
              <div className="flex items-start justify-between gap-2"><p className="leading-snug font-medium">{p.name}{p.variantKind && <span className="block text-sm font-normal text-humo">{v.name}</span>}</p><button type="button" className="-mt-2 -mr-2 grid size-11 flex-none place-items-center text-humo hover:text-vino" aria-label={`Quitar ${p.name}`} onClick={() => setPicked((x) => x.filter((l) => l.variantId !== v.id))}><X size={19} /></button></div>
              <div className="mt-1 flex items-center justify-between gap-3"><Qty value={qty} max={v.stock} onChange={(n) => patch(v.id, { qty: n })} label={`Cantidad de ${p.name}`} /><span className="w-32"><Money value={price} aria-label={`Precio de ${p.name}`} onChange={(n) => patch(v.id, { price: n })} /></span></div>
            </li>
          ))}</ul>
          <button type="button" className="btn neu-vino mt-3 w-full" disabled={lines.some((l) => !l.price)} onClick={() => { setPicked(lines.map((l) => ({ productId: l.product.id, variantId: l.variant.id, qty: l.qty, price: l.price }))); setStep('datos') }}>Continuar, {cop(total)}</button>
        </div>
      )}
      <Pick products={products} onPick={add} first={!lines.length} />
    </div>
  )
}

function Pick({ products, onPick, first }: { products: Product[]; onPick: (p: Product, v: Variant) => void; first: boolean }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState<string | null>(null)
  const found = useMemo(() => {
    const words = normalize(q).split(/\s+/).filter(Boolean)
    return products.filter((p) => totalStock(p) > 0 && words.every((w) => normalize(`${p.name} ${p.ref}`).includes(w))).slice(0, 12)
  }, [products, q])
  const choose = (p: Product) => { const list = p.variants.filter((v) => v.stock); if (list.length === 1) onPick(p, list[0]!); else setOpen(open === p.id ? null : p.id) }
  return (
    <div>
      <Field label={first ? '¿Qué lleva?' : 'Agregar otro producto'}><input className="field" type="search" placeholder="Busca por nombre o referencia" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
      <ul className="mt-3 divide-y divide-linea">
        {found.map((x) => (
          <li key={x.id}>
            <button type="button" aria-expanded={x.variants.length > 1 ? open === x.id : undefined} onClick={() => choose(x)} className="flex w-full items-center gap-3 py-2.5 text-left"><Photo src={x.images[0]} alt="" sizes="56px" className="h-16 w-12 flex-none rounded-lg" /><span className="min-w-0 flex-1"><span className="block leading-snug font-medium">{x.name}</span><span className="block text-sm text-humo">Quedan {totalStock(x)}</span><Price product={x} /></span><Plus className="flex-none text-vino" size={22} /></button>
            {open === x.id && <div className="flex flex-wrap gap-3 pb-4" role="group" aria-label={`${x.variantKind ?? 'Opción'} de ${x.name}`}>{x.variants.map((v) => <button key={v.id} type="button" disabled={!v.stock} onClick={() => { onPick(x, v); setOpen(null) }} className="neu min-h-12 rounded-2xl px-4 py-1.5 leading-tight disabled:opacity-40">{v.name}<span className="block text-sm text-humo tabular-nums">{cop(salePrice(x, v))}, hay {v.stock}</span></button>)}</div>}
          </li>
        ))}
      </ul>
      {!found.length && <p className="py-10 text-center text-humo">No hay productos disponibles con esa búsqueda.</p>}
    </div>
  )
}

function Finish({ lines, subtotal, onBack, onDone }: { lines: Line[]; subtotal: number; onBack: () => void; onDone: () => void }) {
  const { settings: s } = useDB(), zones = s.zones.filter((z) => z.active)
  const [order, setOrder] = useState<boolean | null>(null), [zoneId, setZone] = useState(zones[0]?.id ?? null), [paid, setPaid] = useState(false)
  const [method, setMethod] = useState<PaymentMethod>('efectivo'), [day, setDay] = useState(dayKey(Date.now())), [busy, setBusy] = useState(false)
  const [c, setC] = useState({ name: '', phone: '', city: '', address: '', notes: '' }), field = (k: keyof typeof c) => ({ value: c[k], onChange: (e: { target: { value: string } }) => setC({ ...c, [k]: e.target.value }) })
  const zone = order ? zones.find((z) => z.id === zoneId) : undefined, total = subtotal + (zone ? shippingCost(subtotal, zone.id, s) : 0)
  const methods = (['efectivo', 'nequi', 'bancolombia'] as const).map((k) => <Chip key={k} on={method === k} onClick={() => setMethod(k)}>{order && !paid && k === 'efectivo' ? 'Efectivo al recibir' : METHOD_LABEL[k]}</Chip>)
  const save = async () => {
    if (order && c.name.trim().length < 2) return toast('Escribe el nombre del cliente', true)
    if (order && c.phone && !/^3\d{9}$/.test(phone10(c.phone))) return toast('Revisa el celular: son 10 dígitos y empieza por 3', true)
    setBusy(true)
    const now = dayKey(Date.now()), [y, m, d] = day.split('-').map(Number) as [number, number, number]
    const input: NewOrder = {
      channel: 'manual', zoneId: zone?.id ?? null, payment: { method, via: 'transferencia' }, status: !order ? 'entregado' : paid ? 'pagado' : 'pendiente',
      createdAt: order || day === now ? Date.now() : new Date(y, m - 1, d, 12).getTime(),
      customer: order ? { name: c.name.trim(), phone: phone10(c.phone), city: c.city.trim(), address: c.address.trim(), notes: c.notes.trim() } : { name: 'Venta directa', phone: '', city: '', address: '', notes: '' },
      lines: lines.map((l) => ({ productId: l.product.id, variantId: l.variant.id, qty: l.qty, price: l.price })),
    }
    if (await attempt(() => store.createOrder(input), order ? 'Pedido anotado y productos apartados' : 'Venta guardada')) onDone(); else setBusy(false)
  }
  const big = (on: boolean) => `neu min-h-20 rounded-2xl px-3 py-2 leading-tight font-medium ${on ? 'text-vino' : ''}`
  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className="min-h-11 text-vino underline underline-offset-4">Cambiar productos</button>
      <fieldset><legend className="label">¿Ya se lo llevó y pagó?</legend>
        <div className="grid grid-cols-2 gap-3"><button type="button" className={big(order === false)} aria-pressed={order === false} onClick={() => setOrder(false)}>Sí, ya está vendido</button><button type="button" className={big(order === true)} aria-pressed={order === true} onClick={() => setOrder(true)}>No, es un pedido</button></div>
      </fieldset>
      {order === false && lines.some((l) => l.product.trackLots) && <ul className="space-y-1">{lines.filter((l) => l.product.trackLots).map((l) => <li key={l.variant.id}>{l.product.name}: entrega {takeLots(l.variant.lots, l.qty, today()).used.map((u) => `${u.qty} del lote ${u.code || 'sin código'}${u.expires ? ` (vence ${dayLabel(u.expires)})` : ''}`).join(' y ')}.</li>)}</ul>}
      {order === false && <>
        <fieldset><legend className="label">Cómo pagó</legend><div className="flex flex-wrap gap-3">{methods}</div></fieldset>
        <Field label="Fecha"><input type="date" className="field" value={day} max={dayKey(Date.now())} onChange={(e) => { if (e.target.value) setDay(e.target.value) }} /></Field>
      </>}
      {order && <>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Nombre del cliente"><input className="field" maxLength={80} autoComplete="off" {...field('name')} /></Field><Field label="Celular" hint="Para responderle con un toque. Es opcional."><input className="field" type="tel" inputMode="tel" autoComplete="off" {...field('phone')} /></Field></div>
        <fieldset><legend className="label">Cómo lo recibe</legend><div className="flex flex-wrap gap-3">{zones.map((z) => <Chip key={z.id} on={z.id === zoneId} onClick={() => setZone(z.id)}>{z.name}</Chip>)}</div></fieldset>
        {zone?.kind === 'envio' && <Field label="Ciudad o municipio"><input className="field" maxLength={60} autoComplete="off" {...field('city')} /></Field>}
        {zone && zone.kind !== 'recoger' && <Field label="Dirección y barrio"><input className="field" maxLength={200} autoComplete="off" {...field('address')} /></Field>}
        <Field label="Nota (opcional)"><input className="field" maxLength={300} autoComplete="off" {...field('notes')} /></Field>
        <fieldset><legend className="label">¿Ya pagó?</legend><div className="flex gap-3"><Chip on={!paid} onClick={() => setPaid(false)}>Todavía no</Chip><Chip on={paid} onClick={() => setPaid(true)}>Sí, ya pagó</Chip></div></fieldset>
        <fieldset><legend className="label">{paid ? 'Cómo pagó' : 'Cómo va a pagar'}</legend><div className="flex flex-wrap gap-3">{methods}</div></fieldset>
      </>}
      {order !== null && <button type="button" className="btn neu-vino w-full" disabled={busy || (order && !zone)} onClick={() => void save()}>{order ? 'Guardar pedido' : 'Guardar venta'} por {cop(total)}</button>}
    </div>
  )
}
