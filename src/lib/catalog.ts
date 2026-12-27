import type { Category, Product } from '../data/types.ts'
import { discountPct, fromPrice, totalStock } from './pricing.ts'
import { normalize } from './util.ts'

/** Presupuestos que ofrece la tienda, en pesos. */
export const BUDGETS = [30000, 50000, 80000]
export interface Filters { cat: string; text: string; size: string; sort: string; max: number; promo: boolean; fresh: boolean; fav: boolean }
export const NO_FILTERS: Filters = { cat: '', text: '', size: '', sort: '', max: 0, promo: false, fresh: false, fav: false }

const words = (s: string) => normalize(s).split(/[^a-z0-9ñ]+/).filter(Boolean)

/** ¿Se llega de una palabra a la otra con `max` cambios o menos (letra de más, de menos, cambiada o en otro orden)? */
export function near(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false
  let before: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1]
      row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (same ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, before[j - 2]! + 1)
    }
    before = prev; prev = row
  }
  return prev[b.length]! <= max
}
/** Las palabras cortas no se corrigen: «té» o «sol» se parecen a demasiadas cosas. */
const slack = (w: string) => (w.length < 4 ? 0 : w.length < 7 ? 1 : 2)
const alike = (w: string, t: string) => { const k = slack(w); return k > 0 && (near(w, t, k) || (t.length > w.length && near(w, t.slice(0, w.length), k))) }

interface Shelf { products: Product[]; categories: Category[]; hideSoldOut: boolean; wish: string[] }
/**
 * Productos que cumplen los filtros, con lo agotado siempre al final.
 * Si la búsqueda exacta no encuentra nada, se intenta perdonando errores de escritura y `similar` queda en `true`.
 */
export function browse({ products, categories, hideSoldOut, wish }: Shelf, f: Filters): { list: Product[]; similar: boolean } {
  const adult = new Set(categories.filter((c) => c.adult).map((c) => c.id)), names = new Map(categories.map((c) => [c.id, c.name]))
  const pool = products.filter((p) =>
    p.active && !(hideSoldOut && !totalStock(p)) && (f.cat ? p.category === f.cat : f.fav || !adult.has(p.category))
    && (!f.promo || discountPct(p) > 0) && (!f.fresh || p.isNew) && (!f.fav || wish.includes(p.id))
    && (!f.max || fromPrice(p).price <= f.max) && (!f.size || p.variants.some((v) => v.name === f.size && v.stock > 0)))
  const asked = words(f.text), hay = new Map(pool.map((p) => [p, words(`${p.name} ${p.ref} ${names.get(p.category) ?? ''} ${p.description}`)]))
  const by = (test: (w: string, t: string) => boolean) => pool.filter((p) => asked.every((w) => hay.get(p)!.some((t) => test(w, t))))
  let list = asked.length ? by((w, t) => t.includes(w)) : pool, similar = false
  if (asked.length && !list.length) { list = by((w, t) => t.includes(w) || alike(w, t)); similar = list.length > 0 }
  const dir = f.sort === 'barato' ? 1 : f.sort === 'caro' ? -1 : 0
  // Quien busca «vela» quiere primero las velas, no lo que las menciona en la descripción.
  const named = (p: Product) => Number(asked.length > 0 && !asked.every((w) => words(p.name).some((t) => t.includes(w) || (similar && alike(w, t)))))
  return { similar, list: [...list].sort((a, b) => Number(!totalStock(a)) - Number(!totalStock(b)) || (dir ? dir * (fromPrice(a).price - fromPrice(b).price) : named(a) - named(b) || Number(b.isNew) - Number(a.isNew))) }
}

/** Ideas para acompañar lo que ya hay en la bolsa: disponibles, de otra categoría primero, y lo más económico antes. */
export function suggest(products: Product[], categories: Category[], inCart: string[], n = 3): Product[] {
  const adult = new Set(categories.filter((c) => c.adult).map((c) => c.id)), kinds = new Set(products.filter((p) => inCart.includes(p.id)).map((p) => p.category))
  return products.filter((p) => p.active && totalStock(p) > 0 && !adult.has(p.category) && !inCart.includes(p.id))
    .sort((a, b) => Number(kinds.has(a.category)) - Number(kinds.has(b.category)) || fromPrice(a).price - fromPrice(b).price).slice(0, n)
}
