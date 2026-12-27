import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { Member } from '../data/types.ts'
import { useOwner } from '../services/auth.ts'
import { attempt } from '../ui/toast.tsx'
import { Modal, Switch } from '../ui/ui.tsx'
import { ConfirmButton, Field } from './bits.tsx'
import { Section } from './SettingsPage.tsx'

const NEW: Member = { name: '', email: '', admin: false, active: true, password: '' }

/** Personas que entran al panel. Solo la ve quien administra el equipo. */
export function Team() {
  const { owners } = useDB(), me = useOwner(), [m, setM] = useState<Member | null>(null), [was, setWas] = useState<Member>(NEW), [busy, setBusy] = useState(false)
  if (!owners.find((o) => o.id === me)?.admin) return null
  const set = (patch: Partial<Member>) => setM((x) => x && { ...x, ...patch })
  const edit = (x: Member) => { setWas(x); setM(x) }
  /** Al editar viaja solo lo que se tocó: así no se deshace un cambio de acceso que otra persona hizo mientras tanto. */
  const save = (x: Member) => store.saveMember!(x.id ? { id: x.id, ...Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== was[k as keyof Member])) } : x)
  const run = async (job: () => Promise<void>, ok: string) => { setBusy(true); if (await attempt(job, ok)) setM(null); setBusy(false) }
  return (
    <Section id="equipo" title="Equipo" summary="Quién entra al panel, sus datos y contraseñas">
      <ul className="divide-y divide-linea">
        {owners.map((o) => (
          <li key={o.id} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0"><span className="block font-medium">{o.name}{o.id === me && ' (tú)'}</span><span className="block truncate text-humo">{o.email}</span>{(o.admin || !o.active) && <span className="block text-sm text-vino">{o.active ? 'Administra el equipo' : 'Sin acceso'}</span>}</span>
            <button type="button" className="btn neu flex-none" aria-label={`Editar a ${o.name}`} onClick={() => edit({ id: o.id, name: o.name, email: o.email ?? '', admin: !!o.admin, active: !!o.active, password: '' })}>Editar</button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn neu" onClick={() => edit(NEW)}><Plus size={18} />Agregar persona</button>
      <p className="text-humo">Todas las personas con acceso ven pedidos, productos y cuentas.</p>
      <Modal open={!!m} onClose={() => setM(null)} title={m?.id ? 'Editar persona' : 'Agregar persona'}>
        {m && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(() => save(m), m.id ? 'Cambios guardados' : 'Ya puede entrar al panel') }}>
          <Field label="Nombre"><input className="field" required maxLength={40} autoComplete="off" value={m.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Correo" hint="Con este correo entra al panel"><input className="field" type="email" required autoComplete="off" autoCapitalize="none" value={m.email} onChange={(e) => set({ email: e.target.value })} /></Field>
          <Field label={m.id ? 'Nueva contraseña (opcional)' : 'Contraseña'} hint={m.id ? 'Déjala vacía para no cambiarla. Mínimo 8 caracteres' : 'Mínimo 8 caracteres. Después puede cambiarla en Mi contraseña'}><input className="field" required={!m.id} minLength={8} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={m.password} onChange={(e) => set({ password: e.target.value })} /></Field>
          {m.id !== me && <><Switch checked={m.active} onChange={(active) => set({ active })} label="Puede entrar al panel" hint="Apágalo para suspender el acceso sin borrar la cuenta" /><Switch checked={m.admin} onChange={(admin) => set({ admin })} label="Administra el equipo" hint="Puede agregar, editar y quitar personas" /></>}
          <button type="submit" className="btn neu-vino w-full" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
          {m.id && m.id !== me && <ConfirmButton className="btn neu w-full" confirm="Toca otra vez para quitarla" onConfirm={() => void run(() => store.removeMember!(m.id!), 'Persona quitada del equipo')}>Quitar del equipo</ConfirmButton>}
        </form>}
      </Modal>
    </Section>
  )
}
