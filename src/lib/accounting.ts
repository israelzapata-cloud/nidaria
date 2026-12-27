import type { DB, Expense, Order } from '../data/types.ts'
import { addMonths, monthKey } from './util.ts'

/** Una venta cuenta como ingreso cuando el pago está confirmado. */
export const isSale = (o: Order) => o.status === 'pagado' || o.status === 'enviado' || o.status === 'entregado'
export const expenseInMonth = (e: Expense, ym: string) => {
  const start = e.date.slice(0, 7)
  return e.recurring ? start <= ym && (!e.until || ym <= e.until) : start === ym
}

/**
 * Cambiar el valor de un gasto fijo rige desde `month`: el anterior se cierra el mes previo y los meses pasados
 * quedan como estaban. Devuelve los registros a guardar.
 */
export function changeExpense(old: Expense, next: Expense, month: string, newId: string): Expense[] {
  const start = old.date.slice(0, 7)
  if (!old.recurring || !next.recurring || old.amount === next.amount || start >= month) return [next]
  return [{ ...next, amount: old.amount, date: old.date, until: addMonths(month, -1) }, { ...next, id: newId, date: `${month}-01` }]
}

export interface MonthSummary { month: string; revenue: number; cogs: number; expenses: number; profit: number; margin: number | null; orders: number; units: number }

/** El domicilio o envío cobrado no es ingreso: se le paga a quien lo lleva. */
export function monthSummary(db: DB, month: string): MonthSummary {
  const sales = db.orders.filter((o) => isSale(o) && monthKey(o.createdAt) === month)
  const lines = sales.flatMap((o) => o.lines)
  const revenue = lines.reduce((a, l) => a + l.price * l.qty, 0)
  const cogs = lines.reduce((a, l) => a + l.cost * l.qty, 0)
  const expenses = db.expenses.filter((e) => expenseInMonth(e, month)).reduce((a, e) => a + e.amount, 0)
  const profit = revenue - cogs - expenses
  return { month, revenue, cogs, expenses, profit, margin: revenue ? profit / revenue : null, orders: sales.length, units: lines.reduce((a, l) => a + l.qty, 0) }
}
export const lastMonths = (db: DB, until: string, n: number) => Array.from({ length: n }, (_, i) => monthSummary(db, addMonths(until, i - n + 1)))

export function topProducts(db: DB, month: string, n = 5) {
  const acc = new Map<string, { id: string; name: string; units: number; profit: number }>()
  for (const o of db.orders) {
    if (!isSale(o) || monthKey(o.createdAt) !== month) continue
    for (const l of o.lines) {
      const r = acc.get(l.productId) ?? { id: l.productId, name: l.name, units: 0, profit: 0 }
      r.units += l.qty; r.profit += (l.price - l.cost) * l.qty
      acc.set(l.productId, r)
    }
  }
  return [...acc.values()].sort((a, b) => b.profit - a.profit).slice(0, n)
}
