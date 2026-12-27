import { useState } from 'react'
import type { Expense } from '../data/types.ts'
import { changeExpense } from '../lib/accounting.ts'
import { addMonths, dayKey, monthKey, monthLabel, uid } from '../lib/util.ts'
import { attempt } from '../ui/toast.tsx'
import { Modal, Switch } from '../ui/ui.tsx'
import { removeExpense, saveExpenses } from './actions.ts'
import { ConfirmButton, Field, Money } from './bits.tsx'

const CATEGORIES = ['Arriendo', 'Servicios', 'Publicidad', 'Empaques', 'Transporte', 'Sueldos', 'Otros']

export function ExpenseForm({ open, onClose, expense, month = monthKey(Date.now()) }: { open: boolean; onClose: () => void; expense?: Expense | undefined; month?: string }) {
  return <Modal open={open} onClose={onClose} title={expense ? 'Editar gasto' : 'Anotar gasto'}>{open && <Body initial={expense} month={month} onDone={onClose} />}</Modal>
}
function Body({ initial, month, onDone }: { initial: Expense | undefined; month: string; onDone: () => void }) {
  const [e, setE] = useState<Expense>(initial ?? { id: uid(), concept: '', category: 'Otros', amount: 0, date: dayKey(Date.now()), recurring: false, until: null })
  const older = !!initial?.recurring && initial.date.slice(0, 7) < month, from = monthLabel(month).toLowerCase()
  const run = async (fn: () => Promise<void>, msg: string) => { if (await attempt(fn, msg)) onDone() }
  return (
    <form className="space-y-4" onSubmit={(ev) => { ev.preventDefault(); const { demo: _demo, ...real } = e; const next = { ...real, concept: e.concept.trim() || e.category }; void run(() => saveExpenses(initial ? changeExpense(initial, next, month, uid()) : [next]), 'Gasto guardado') }}>
      <Field label="Valor"><Money value={e.amount} onChange={(amount) => setE({ ...e, amount })} /></Field>
      <Field label="En qué se gastó"><input className="field" value={e.concept} maxLength={60} placeholder="Ejemplo: bolsas de empaque" onChange={(x) => setE({ ...e, concept: x.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Tipo"><select className="field" value={e.category} onChange={(x) => setE({ ...e, category: x.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label={e.recurring ? 'Desde' : 'Fecha'}><input type="date" className="field" value={e.date} onChange={(x) => { if (x.target.value) setE({ ...e, date: x.target.value }) }} /></Field>
      </div>
      <Switch checked={e.recurring} onChange={(recurring) => setE({ ...e, recurring, until: null })} label="Se repite cada mes" hint="Se suma solo todos los meses" />
      {e.recurring && initial && <Field label="Último mes (opcional)" hint="Úsalo cuando dejes de pagarlo. Los meses anteriores no cambian."><input type="month" className="field" value={e.until ?? ''} min={e.date.slice(0, 7)} onChange={(x) => setE({ ...e, until: x.target.value || null })} /></Field>}
      {older && initial && e.recurring && e.amount !== initial.amount && <p className="text-humo">El nuevo valor cuenta desde {from}. Los meses anteriores no cambian.</p>}
      {older && initial && !initial.until && <ConfirmButton className="btn neu w-full" confirm={`Sí, ya no se paga desde ${from}`} onConfirm={() => void run(() => saveExpenses([{ ...initial, until: addMonths(month, -1) }]), 'Listo, no se suma más')}>Ya no lo pagamos</ConfirmButton>}
      <button type="submit" className="btn neu-vino w-full" disabled={!e.amount}>Guardar gasto</button>
      {initial && <ConfirmButton className="btn neu w-full" confirm={older ? 'Sí, borrarlo de todos los meses' : 'Sí, eliminar gasto'} onConfirm={() => void run(() => removeExpense(initial.id), 'Gasto eliminado')}>Eliminar</ConfirmButton>}
    </form>
  )
}
