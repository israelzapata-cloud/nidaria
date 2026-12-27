import type { Product, Variant } from '../data/types.ts'
import { syncStock, takeLots, today } from './lots.ts'

type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
const byId = (x: unknown): x is (Obj & { id: string })[] => Array.isArray(x) && x.every((i) => isObj(i) && typeof i.id === 'string')

/**
 * Mezcla de tres versiones: lo que hay ahora, lo que había al empezar a editar y lo editado.
 * Solo gana lo que de verdad se editó; el resto conserva los cambios que hizo la otra dueña.
 */
export function merge3<T>(now: T, base: T, mine: T): T {
  if (same(mine, base)) return now
  if (same(now, base)) return mine
  if (byId(now) && byId(base) && byId(mine)) {
    const n = new Map(now.map((x) => [x.id, x])), b = new Map(base.map((x) => [x.id, x])), m = new Set(mine.map((x) => x.id))
    const kept = mine.flatMap((x) => {
      const nx = n.get(x.id), bx = b.get(x.id)
      if (!bx) return [x]
      if (!nx) return same(x, bx) ? [] : [x] // la otra persona lo quitó: solo vuelve si aquí se editó
      return [merge3<Obj>(nx, bx, x)]
    })
    return [...kept, ...now.filter((x) => !m.has(x.id) && !b.has(x.id))] as T
  }
  if (isObj(now) && isObj(base) && isObj(mine)) {
    const out: Obj = {}
    for (const k of new Set([...Object.keys(now), ...Object.keys(mine)])) out[k] = merge3(now[k], base[k], mine[k])
    return out as T
  }
  return mine
}

/** Igual que merge3, pero las unidades se mezclan por diferencia: una venta durante la edición no se pierde. */
export function mergeProduct(now: Product, base: Product, mine: Product): Product {
  const out = merge3(now, base, mine), stock = (list: Variant[], id: string) => list.find((v) => v.id === id)?.stock
  const units = (p: Product, variant: string, lot: string) => p.variants.find((v) => v.id === variant)?.lots.find((l) => l.id === lot)?.qty
  return syncStock({ ...out, variants: out.variants.map((v) => {
    let lots = v.lots.map((l) => {
      const n = units(now, v.id, l.id), b = units(base, v.id, l.id), m = units(mine, v.id, l.id)
      return n === undefined || b === undefined || m === undefined ? l : { ...l, qty: Math.max(0, n + m - b) }
    })
    const n = stock(now.variants, v.id), b = stock(base.variants, v.id), m = stock(mine.variants, v.id)
    // Se vendió mientras las existencias se repartían en lotes: esas unidades ya no están.
    if (out.trackLots && !now.trackLots && n !== undefined && b !== undefined && n < b) lots = takeLots(lots, b - n, today()).lots
    return { ...v, lots, stock: n === undefined || b === undefined || m === undefined ? v.stock : Math.max(0, n + m - b) }
  }) })
}
