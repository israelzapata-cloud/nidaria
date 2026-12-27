import { store } from '../data/store.ts'
import type { DB, Expense, Settings } from '../data/types.ts'

export const removeProduct = (id: string) => store.update((db) => ({ ...db, products: db.products.filter((p) => p.id !== id) }))
/** Suma o resta sobre el stock actual, para no pisar una venta que entre al mismo tiempo. */
export const adjustStock = (productId: string, variantId: string, delta: number) => store.update((db) => ({
  ...db, products: db.products.map((p) => (p.id !== productId ? p : { ...p, pending: { ...p.pending, stock: false }, variants: p.variants.map((v) => (v.id === variantId ? { ...v, stock: Math.max(0, v.stock + delta) } : v)) })),
}))
export const patchSettings = (patch: Partial<Settings>) => store.update((db) => ({ ...db, settings: { ...db.settings, ...patch } }))
export const saveExpenses = (list: Expense[]) => store.update((db) => ({ ...db, expenses: [...list, ...db.expenses.filter((x) => !list.some((e) => e.id === x.id))] }))
export const removeExpense = (id: string) => store.update((db) => ({ ...db, expenses: db.expenses.filter((e) => e.id !== id) }))
export const clearDemo = () => store.update((db) => ({ ...db, orders: db.orders.filter((o) => !o.demo), expenses: db.expenses.filter((e) => !e.demo) }))
export const hasDemo = (db: DB) => db.orders.some((o) => o.demo) || db.expenses.some((e) => e.demo)
