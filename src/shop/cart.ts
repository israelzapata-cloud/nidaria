import { useMemo, useSyncExternalStore } from 'react'
import { useDB } from '../data/hooks.ts'
import { salePrice } from '../lib/pricing.ts'

/** La bolsa y los favoritos son de cada cliente, así que viven solo en su navegador. */
interface CartLine { productId: string; variantId: string; qty: number }
interface Local { cart: CartLine[]; wish: string[] }
const KEY = 'nidaria.cliente.v1'

const read = (): Local => {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '') as Local
    if (Array.isArray(d.cart) && Array.isArray(d.wish)) return d
  } catch { /* primera visita o datos dañados: se empieza de cero */ }
  return { cart: [], wish: [] }
}
let state = read()
const subs = new Set<() => void>()
const set = (next: Local) => {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* sin almacenamiento, la bolsa dura lo que dure la visita */ }
  subs.forEach((f) => f())
}
addEventListener('storage', (e) => { if (e.key === KEY) { state = read(); subs.forEach((f) => f()) } })
const useLocal = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb) } }, () => state)

export const cartQty = (productId: string, variantId: string) => state.cart.find((l) => l.productId === productId && l.variantId === variantId)?.qty ?? 0
export function setCartQty(productId: string, variantId: string, qty: number) {
  const same = (l: CartLine) => l.productId === productId && l.variantId === variantId
  const cart = qty <= 0 ? state.cart.filter((l) => !same(l)) : state.cart.some(same) ? state.cart.map((l) => (same(l) ? { ...l, qty } : l)) : [...state.cart, { productId, variantId, qty }]
  set({ ...state, cart })
}
export const clearCart = () => set({ ...state, cart: [] })
export const toggleWish = (id: string) => set({ ...state, wish: state.wish.includes(id) ? state.wish.filter((x) => x !== id) : [...state.wish, id] })
export const useWish = () => useLocal().wish

/** Bolsa cruzada con el inventario en vivo: precio y stock siempre son los actuales. */
export function useCart() {
  const { cart } = useLocal(), { products } = useDB()
  return useMemo(() => {
    const lines = cart.flatMap((l) => {
      const product = products.find((p) => p.id === l.productId && p.active), variant = product?.variants.find((v) => v.id === l.variantId)
      return product && variant ? [{ product, variant, qty: l.qty, price: salePrice(product, variant), short: variant.stock < l.qty }] : []
    })
    return { lines, count: lines.reduce((a, l) => a + l.qty, 0), subtotal: lines.reduce((a, l) => a + l.price * l.qty, 0), blocked: lines.some((l) => l.short) }
  }, [cart, products])
}
