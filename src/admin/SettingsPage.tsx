import { ChevronDown, Plus, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { Category, DeliveryKind, Owner, PaymentMode, Settings, ShippingZone } from '../data/types.ts'
import { phone10, socialLink, uid } from '../lib/util.ts'
import { gatewayReady } from '../services/payments.ts'
import { attempt, toast } from '../ui/toast.tsx'
import { Switch } from '../ui/ui.tsx'
import { patchSettings } from './actions.ts'
import { Backups } from './Backups.tsx'
import { Chip, Field, Money, PageTitle } from './bits.tsx'
import { Team } from './Team.tsx'
import { useDraft } from './useDraft.ts'

export function Section({ id, title, summary, children, onSave }: { id: string; title: string; summary: string; children: ReactNode; onSave?: () => Promise<unknown> | void }) {
  const { hash } = useLocation()
  useEffect(() => { if (hash === `#${id}`) document.getElementById(id)?.scrollIntoView() }, [hash, id])
  return (
    <details id={id} open={hash === `#${id}` || undefined} className="glass group rounded-card">
      <summary className="flex min-h-18 list-none items-center justify-between gap-4 px-5 py-4 [&::-webkit-details-marker]:hidden"><span><span className="block font-display text-2xl">{title}</span><span className="text-humo">{summary}</span></span><ChevronDown className="flex-none transition-transform group-open:rotate-180" /></summary>
      {onSave ? <form className="space-y-5 px-5 pb-6" onSubmit={(e) => { e.preventDefault(); void onSave() }}>{children}<button type="submit" className="btn neu-vino w-full sm:w-auto">Guardar</button></form> : <div className="space-y-5 px-5 pb-6">{children}</div>}
    </details>
  )
}

function Password() {
  const [now, setNow] = useState(''), [a, setA] = useState(''), [b, setB] = useState('')
  const save = async () => {
    if (!now) return toast('Escribe tu contraseña actual', true)
    if (a.length < 8) return toast('Usa al menos 8 caracteres', true)
    if (a !== b) return toast('Las dos contraseñas no coinciden', true)
    if (await attempt(() => store.changePassword!(now, a), 'Contraseña cambiada')) { setNow(''); setA(''); setB('') }
  }
  return (
    <Section id="accesos" title="Mi contraseña" summary="Cambia la contraseña con la que entras al panel" onSave={save}>
      <Field label="Contraseña actual"><input className="field" type="password" autoComplete="current-password" value={now} onChange={(e) => setNow(e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nueva contraseña" hint="Mínimo 8 caracteres"><input className="field" type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} /></Field>
        <Field label="Repítela"><input className="field" type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></Field>
      </div>
    </Section>
  )
}

export function SettingsPage() {
  const db = useDB(), s = db.settings
  const { value: d, set: setD } = useDraft<Settings>(s), catDraft = useDraft<Category[]>(db.categories), ownerDraft = useDraft<Owner[]>(db.owners)
  const cats = catDraft.value, owners = ownerDraft.value, setCats = (v: Category[]) => catDraft.set(() => v), setOwners = (v: Owner[]) => ownerDraft.set(() => v)
  const set = (patch: Partial<Settings>) => setD((x) => ({ ...x, ...patch }))
  const pay = (patch: Partial<Settings['payment']>) => set({ payment: { ...d.payment, ...patch } })
  const zone = (id: string, patch: Partial<ShippingZone>) => set({ zones: d.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)) })
  /** Guarda solo los campos de la sección, para no pisar lo que la otra dueña cambie en otra parte. */
  const save = (...keys: (keyof Settings)[]) => attempt(() => patchSettings(Object.fromEntries(keys.map((k) => [k, d[k]]))), 'Guardado. Ya se ve en la tienda')

  const saveContact = () => {
    for (const [k, label] of [['whatsapp', 'WhatsApp principal'], ['whatsapp2', 'segundo WhatsApp']] as const) {
      if ((k === 'whatsapp' || d[k]) && !/^3\d{9}$/.test(phone10(d[k]))) return toast(`Revisa el ${label}: son 10 dígitos y empieza por 3`, true)
    }
    for (const k of ['instagram', 'tiktok'] as const) if (d[k].trim() && !socialLink(k, d[k])) return toast(`Revisa el usuario de ${k === 'instagram' ? 'Instagram' : 'TikTok'}`, true)
    const fix = (n: string) => (n ? `57${phone10(n)}` : '')
    const patch = { storeName: d.storeName.trim() || 'Nidaria', tagline: d.tagline.trim(), announcement: d.announcement.trim(), whatsapp: fix(d.whatsapp), whatsapp2: fix(d.whatsapp2), instagram: d.instagram.trim(), tiktok: d.tiktok.trim(), address: d.address.trim(), hours: d.hours.trim(), city: d.city.trim() || s.city }
    set(patch)
    return attempt(() => patchSettings(patch), 'Guardado. Ya se ve en la tienda')
  }
  const saveCats = () => {
    if (cats.some((c) => !c.name.trim())) return toast('Todas las categorías necesitan nombre', true)
    return attempt(() => store.update((now) => {
      const next = catDraft.resolve(now.categories), gone = now.categories.filter((c) => !next.some((x) => x.id === c.id)), used = gone.find((c) => now.products.some((p) => p.category === c.id))
      if (used) throw new Error(`Primero mueve los productos de ${used.name} a otra categoría.`)
      return { ...now, categories: next }
    }), 'Categorías guardadas')
  }
  const saveOwners = () => {
    if (owners.some((o) => !o.name.trim() || !/^\d{4,8}$/.test(o.pin))) return toast('Cada persona necesita un nombre y un PIN de 4 a 8 números', true)
    return attempt(() => store.update((now) => ({ ...now, owners: ownerDraft.resolve(now.owners) })), 'Accesos guardados')
  }
  const x = 'grid size-11 flex-none place-items-center text-humo hover:text-vino'
  return (
    <div className="space-y-4">
      <PageTitle>Ajustes</PageTitle>
      <Section id="contacto" title="Contacto y redes" summary="WhatsApp, dirección, horario, redes y portada" onSave={saveContact}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="WhatsApp principal" hint="Aquí llegan los pedidos"><input className="field" inputMode="tel" value={phone10(d.whatsapp)} onChange={(e) => set({ whatsapp: e.target.value })} /></Field>
          <Field label="Segundo WhatsApp (opcional)"><input className="field" inputMode="tel" value={phone10(d.whatsapp2)} onChange={(e) => set({ whatsapp2: e.target.value })} /></Field>
          <Field label="Instagram" hint="Usuario o enlace"><input className="field" placeholder="@usuario" value={d.instagram} onChange={(e) => set({ instagram: e.target.value })} /></Field>
          <Field label="TikTok" hint="Usuario o enlace"><input className="field" placeholder="@usuario" value={d.tiktok} onChange={(e) => set({ tiktok: e.target.value })} /></Field>
          <Field label="Dirección del local" hint="La ven todos los clientes"><input className="field" maxLength={90} value={d.address} onChange={(e) => set({ address: e.target.value })} /></Field>
          <Field label="Horario"><input className="field" maxLength={90} placeholder="Lunes a sábado, 9 a. m. a 7 p. m." value={d.hours} onChange={(e) => set({ hours: e.target.value })} /></Field>
          <Field label="Ciudad" hint="La de los domicilios"><input className="field" maxLength={60} value={d.city} onChange={(e) => set({ city: e.target.value })} /></Field>
          <Field label="Frase de la marca"><input className="field" maxLength={60} value={d.tagline} onChange={(e) => set({ tagline: e.target.value })} /></Field>
          <Field label="Aviso de portada"><input className="field" maxLength={90} value={d.announcement} onChange={(e) => set({ announcement: e.target.value })} /></Field>
        </div>
      </Section>

      <Section id="envios" title="Entregas" summary="Domicilio, recoger en el local, envíos y tarifas" onSave={() => { if (d.zones.some((z) => !z.name.trim())) return toast('Todas las entregas necesitan nombre', true); return save('zones', 'freeShippingFrom') }}>
        {d.zones.map((z) => (
          <div key={z.id} className="space-y-3 border-b border-linea pb-5">
            <div className="flex items-end gap-2"><div className="flex-1"><Field label="Nombre"><input className="field" maxLength={40} value={z.name} onChange={(e) => zone(z.id, { name: e.target.value })} /></Field></div><button type="button" className={x} aria-label={`Quitar ${z.name}`} onClick={() => set({ zones: d.zones.filter((k) => k.id !== z.id) })}><X size={20} /></button></div>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Tarifa"><Money value={z.price} onChange={(price) => zone(z.id, { price })} /></Field><Field label="Tiempo"><input className="field" maxLength={50} value={z.detail} onChange={(e) => zone(z.id, { detail: e.target.value })} /></Field></div>
            <div className="flex flex-wrap gap-3" role="group" aria-label={`Tipo de entrega de ${z.name}`}>{([['local', 'En la ciudad'], ['recoger', 'En el local'], ['envio', 'Otro municipio']] as [DeliveryKind, string][]).map(([k, t]) => <Chip key={k} on={z.kind === k} onClick={() => zone(z.id, { kind: k })}>{t}</Chip>)}</div>
            <Switch checked={z.active} onChange={(active) => zone(z.id, { active })} label="Disponible" />
          </div>
        ))}
        <button type="button" className="btn neu" onClick={() => set({ zones: [...d.zones, { id: uid(), kind: 'envio', name: '', detail: '', price: 0, active: true }] })}><Plus size={18} />Agregar entrega</button>
        <Switch checked={d.freeShippingFrom > 0} onChange={(v) => set({ freeShippingFrom: v ? 200000 : 0 })} label="Envío gratis por monto" />
        {d.freeShippingFrom > 0 && <Field label="Gratis desde"><Money value={d.freeShippingFrom} onChange={(freeShippingFrom) => set({ freeShippingFrom })} /></Field>}
      </Section>

      <Section id="pagos" title="Pagos" summary="Al recibir, transferencia o pasarela" onSave={() => save('payment')}>
        <Switch checked={d.payment.cash} onChange={(cash) => pay({ cash })} label="Aceptar pago al recibir" hint="En efectivo, en la ciudad y en el local. No se ofrece para otros municipios" />
        <fieldset><legend className="label">Cómo reciben los demás pagos</legend><div className="flex flex-wrap gap-3">{([['transfer', 'Transferencia'], ['gateway', 'Pasarela'], ['both', 'Ambas']] as [PaymentMode, string][]).map(([k, t]) => <Chip key={k} on={d.payment.mode === k} onClick={() => pay({ mode: k })}>{t}</Chip>)}</div></fieldset>
        {d.payment.mode !== 'gateway' && <div className="grid gap-4 sm:grid-cols-2"><Field label="Número de Nequi"><input className="field" value={d.payment.nequi} onChange={(e) => pay({ nequi: e.target.value })} /></Field><Field label="Cuenta Bancolombia" hint="Tipo y número"><input className="field" value={d.payment.bancolombia} onChange={(e) => pay({ bancolombia: e.target.value })} /></Field><Field label="A nombre de"><input className="field" value={d.payment.holder} onChange={(e) => pay({ holder: e.target.value })} /></Field></div>}
        {d.payment.mode !== 'transfer' && <><fieldset><legend className="label">Pasarela</legend><div className="flex gap-3"><Chip on={d.payment.provider === 'wompi'} onClick={() => pay({ provider: 'wompi' })}>Wompi</Chip><Chip on={d.payment.provider === 'epayco'} onClick={() => pay({ provider: 'epayco' })}>ePayco</Chip></div></fieldset>{!gatewayReady() && <p className="text-humo">{store.remote ? 'La pasarela aún no está conectada: por ahora la tienda solo ofrece transferencia.' : 'En el prototipo el pago en línea es una simulación. PSE funciona solo con pasarela.'}</p>}</>}
      </Section>

      <Section id="politicas" title="Políticas" summary="Cambios, garantía, envíos y datos personales" onSave={() => save('policies')}>
        {([['exchanges', 'Cambios'], ['warranty', 'Garantía'], ['shipping', 'Envíos'], ['privacy', 'Datos personales']] as const).map(([k, t]) => <Field key={k} label={t} {...(k === 'privacy' && { hint: 'Borrador: completen lo que está entre corchetes y pidan a un abogado que lo revise.' })}><textarea className={`field ${k === 'privacy' ? 'min-h-80' : 'min-h-32'}`} value={d.policies[k]} onChange={(e) => set({ policies: { ...d.policies, [k]: e.target.value } })} /></Field>)}
      </Section>

      <Section id="inventario" title="Inventario" summary="Avisos de pocas unidades, vencimientos y agotados" onSave={() => save('lowStock', 'expiryDays', 'hideSoldOut')}>
        <Field label="Avisar cuando queden"><select className="field" value={d.lowStock} onChange={(e) => set({ lowStock: Number(e.target.value) })}>{[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n} o menos</option>)}</select></Field>
        <Field label="Avisar antes de que venza un lote"><select className="field" value={d.expiryDays} onChange={(e) => set({ expiryDays: Number(e.target.value) })}>{[30, 60, 90, 180].map((n) => <option key={n} value={n}>{n} días antes</option>)}</select></Field>
        <Switch checked={d.hideSoldOut} onChange={(hideSoldOut) => set({ hideSoldOut })} label="Ocultar los agotados en la tienda" hint="Si está apagado, se ven con la etiqueta Agotado" />
      </Section>

      <Section id="categorias" title="Categorías" summary={db.categories.map((c) => c.name).join(', ')} onSave={saveCats}>
        <ul className="divide-y divide-linea">{cats.map((c) => <li key={c.id} className="py-3"><div className="flex items-center gap-2"><input className="field flex-1" aria-label="Nombre de la categoría" maxLength={30} value={c.name} onChange={(e) => setCats(cats.map((k) => (k.id === c.id ? { ...k, name: e.target.value } : k)))} /><button type="button" className={x} aria-label={`Quitar ${c.name}`} onClick={() => setCats(cats.filter((k) => k.id !== c.id))}><X size={20} /></button></div><Switch checked={c.adult} onChange={(adult) => setCats(cats.map((k) => (k.id === c.id ? { ...k, adult } : k)))} label="Pedir mayoría de edad" /></li>)}</ul>
        <button type="button" className="btn neu" onClick={() => setCats([...cats, { id: `cat-${uid()}`, name: '', adult: false }])}><Plus size={18} />Agregar categoría</button>
      </Section>

      {store.changePassword ? <><Backups /><Team /><Password /></> : <Section id="accesos" title="Accesos" summary="Nombre y PIN de cada persona" onSave={saveOwners}>
        {owners.map((o) => <div key={o.id} className="grid grid-cols-2 gap-3"><Field label="Nombre"><input className="field" maxLength={30} value={o.name} onChange={(e) => setOwners(owners.map((k) => (k.id === o.id ? { ...k, name: e.target.value } : k)))} /></Field><Field label="PIN"><input className="field tabular-nums" inputMode="numeric" maxLength={8} value={o.pin} onChange={(e) => setOwners(owners.map((k) => (k.id === o.id ? { ...k, pin: e.target.value.replace(/\D/g, '') } : k)))} /></Field></div>)}
        <p className="text-humo">Este PIN es solo para el prototipo. La versión final usará correo y contraseña.</p>
      </Section>}
      <button type="button" className="btn neu w-full lg:hidden" onClick={() => void attempt(() => store.signOut())}>Salir del panel</button>
    </div>
  )
}
