import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { store } from '../data/store.ts'
import type { Backup } from '../data/types.ts'
import { dateTime, dayKey } from '../lib/util.ts'
import { attempt } from '../ui/toast.tsx'
import { Section } from './SettingsPage.tsx'

/** El servidor guarda una copia cada día; aquí se descargan para tener una fuera de Supabase. */
export function Backups() {
  const [list, setList] = useState<Backup[] | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => { let on = true; store.listBackups!().then((l) => { if (on) setList(l) }).catch(() => {}); return () => { on = false } }, [])
  const download = async (id?: number) => {
    setBusy(true)
    await attempt(async () => {
      const copy = await store.getBackup!(id), a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([JSON.stringify(copy)], { type: 'application/json' }))
      a.download = `nidaria-copia-${dayKey(Date.parse(copy.at))}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
    }, 'Copia descargada')
    setBusy(false)
  }
  return (
    <Section id="copias" title="Copias de seguridad" summary={list?.[0] ? `Última: ${dateTime(Date.parse(list[0].at))}` : 'Se guarda una cada día'}>
      <p>Cada madrugada se guarda una copia de productos, pedidos, gastos y ajustes. Duran 30 días. Las fotos y las cuentas del equipo no van incluidas.</p>
      <button type="button" className="btn neu-vino w-full sm:w-auto" disabled={busy} onClick={() => void download()}><Download size={18} />Descargar los datos de hoy</button>
      <p className="text-sm text-humo">Descarga una al mes y guárdala en un lugar seguro: trae nombres, celulares y direcciones de las clientas.</p>
      {!!list?.length && <ul className="divide-y divide-linea">{list.map((b) => <li key={b.id} className="flex min-h-14 items-center justify-between gap-3"><span>{dateTime(Date.parse(b.at))}{b.kind !== 'diaria' && <span className="block text-sm text-humo">{b.kind}</span>}</span><button type="button" className="icon-btn neu" aria-label={`Descargar la copia del ${dateTime(Date.parse(b.at))}`} disabled={busy} onClick={() => void download(b.id)}><Download size={18} /></button></li>)}</ul>}
    </Section>
  )
}
