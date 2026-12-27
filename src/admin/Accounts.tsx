import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { useDB } from '../data/hooks.ts'
import type { Expense } from '../data/types.ts'
import { expenseInMonth, lastMonths, monthSummary, topProducts } from '../lib/accounting.ts'
import { addMonths, cop, monthKey, monthLabel } from '../lib/util.ts'
import { MonthsChart } from './MonthsChart.tsx'
import { PageTitle, Panel } from './bits.tsx'
import { ExpenseForm } from './ExpenseForm.tsx'
import { QuickSale } from './QuickSale.tsx'

export function Accounts() {
  const db = useDB(), today = monthKey(Date.now()), [month, setMonth] = useState(today)
  const [sale, setSale] = useState(false), [form, setForm] = useState<{ open: boolean; expense?: Expense }>({ open: false })
  const m = monthSummary(db, month), prev = monthSummary(db, addMonths(month, -1)), top = topProducts(db, month), best = top[0]?.profit ?? 0
  const expenses = db.expenses.filter((e) => expenseInMonth(e, month)).sort((a, b) => b.amount - a.amount)
  const change = prev.revenue ? Math.round((m.revenue / prev.revenue - 1) * 100) : null
  const line = (label: string, n: number, minus = false) => <div className="flex justify-between gap-4 py-2"><dt>{label}</dt><dd className="whitespace-nowrap tabular-nums">{minus && n > 0 ? '−' : ''}{cop(n)}</dd></div>
  return (
    <div className="space-y-5">
      <PageTitle action={<div className="flex gap-3"><button type="button" className="btn neu" onClick={() => setForm({ open: true })}><Plus size={18} />Gasto</button><button type="button" className="btn neu-vino" onClick={() => setSale(true)}><Plus size={18} />Venta</button></div>}>Cuentas</PageTitle>
      <div className="flex items-center justify-between gap-3 sm:justify-start">
        <button type="button" className="icon-btn neu" aria-label="Mes anterior" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={20} /></button>
        <p className="min-w-48 text-center text-lg font-medium" aria-live="polite">{monthLabel(month)}</p>
        <button type="button" className="icon-btn neu disabled:opacity-40" aria-label="Mes siguiente" disabled={month >= today} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={20} /></button>
      </div>

      <Panel>
        <p className="text-humo">{m.profit >= 0 ? 'Les quedó de ganancia' : 'Van perdiendo'}</p>
        <p className={`text-5xl font-medium tracking-tight ${m.profit >= 0 ? '' : 'text-[#a3262f]'}`}>{cop(Math.abs(m.profit))}</p>
        <p className="mt-1">{m.margin === null ? 'Aún no hay ventas este mes.' : `Margen neto: ${Math.round(m.margin * 100)}% de lo vendido.`}{change !== null && m.revenue > 0 && ` Ventas ${change >= 0 ? `${change}% por encima` : `${-change}% por debajo`} del mes anterior.`}</p>
        <dl className="mt-5 divide-y divide-linea border-t border-linea">
          {line(`Ventas (${m.units} ${m.units === 1 ? 'unidad' : 'unidades'})`, m.revenue)}
          {line('Costo de los productos vendidos', m.cogs, true)}
          {line('Gastos del mes', m.expenses, true)}
          <div className="flex justify-between gap-4 py-2 font-semibold"><dt>Ganancia</dt><dd className="tabular-nums">{cop(m.profit)}</dd></div>
        </dl>
        <p className="mt-2 text-sm text-humo">Cuenta los pedidos con pago confirmado. El domicilio o envío no se suma, porque se le paga a quien lo lleva.</p>
      </Panel>

      <Panel title="Últimos 6 meses"><MonthsChart data={lastMonths(db, month, 6)} selected={month} /></Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Lo que más ganancia dejó">
          {top.length ? <ol className="space-y-4">{top.map((t) => <li key={t.id}><p className="flex justify-between gap-3"><span>{t.name} <span className="text-sm text-humo">{t.units} {t.units === 1 ? 'vendida' : 'vendidas'}</span></span><span className="tabular-nums">{cop(t.profit)}</span></p><div className="mt-1.5 h-2.5"><div className="h-full rounded-r bg-[#0f6f68]" style={{ width: `${best > 0 ? Math.max(1, (Math.max(0, t.profit) / best) * 100) : 0}%` }} /></div></li>)}</ol> : <p className="text-humo">Sin ventas en {monthLabel(month).toLowerCase()}.</p>}
        </Panel>
        <Panel title="Gastos" action={<span className="tabular-nums">{cop(m.expenses)}</span>}>
          {expenses.length ? <ul className="divide-y divide-linea">{expenses.map((e) => <li key={e.id}><button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left" onClick={() => setForm({ open: true, expense: e })}><span>{e.concept}<span className="block text-sm text-humo">{e.category}{e.recurring && ', cada mes'}</span></span><span className="tabular-nums">{cop(e.amount)}</span></button></li>)}</ul> : <p className="text-humo">No hay gastos anotados este mes.</p>}
        </Panel>
      </div>
      <QuickSale open={sale} onClose={() => setSale(false)} />
      <ExpenseForm open={form.open} expense={form.expense} month={month} onClose={() => setForm({ open: false })} />
    </div>
  )
}
