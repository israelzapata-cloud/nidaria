import { describe, expect, it } from 'vitest'
import { createSeed } from '../data/seed.ts'
import { browse, near, NO_FILTERS, suggest, type Filters } from './catalog.ts'
import { discountPct, fromPrice, totalStock } from './pricing.ts'

const { products, categories } = createSeed(new Date(2026, 11, 27).getTime())
const look = (f: Partial<Filters>, more: { hideSoldOut?: boolean; wish?: string[] } = {}) => browse({ products, categories, hideSoldOut: false, wish: [], ...more }, { ...NO_FILTERS, ...f })
const names = (f: Partial<Filters>) => look(f).list.map((p) => p.name)

describe('búsqueda', () => {
  it('encuentra sin tildes, en mayúsculas y por referencia', () => {
    expect(names({ text: 'COJIN' })).toEqual(['Cojín Sol'])
    expect(names({ text: 'tz-02' })).toEqual(['Taza Gotas'])
  })
  it('perdona errores de escritura y avisa que son parecidos', () => {
    for (const [typo, name] of [['florreo', 'Florero Luna'], ['suculneta', 'Mini matera con suculenta'], ['portabasos', 'Portavasos de corcho'], ['labanda', 'Vela de lavanda en frasco']] as const) {
      const r = look({ text: typo })
      expect(r.similar, typo).toBe(true)
      expect(r.list[0]?.name, typo).toBe(name)
    }
  })
  it('no marca como parecido lo que encontró exacto', () => expect(look({ text: 'taza' }).similar).toBe(false))
  it('no corrige palabras cortas ni inventa resultados', () => {
    expect(look({ text: 'bicicleta' }).list).toEqual([])
    expect(look({ text: 'zol' }).list).toEqual([])
  })
  it('pone primero lo que lleva la palabra en el nombre', () => {
    const list = look({ text: 'vela' }).list.filter((p) => totalStock(p) > 0)
    expect(list.at(-1)?.name).toBe('Caja Cumpleaños')
    expect(list[0]?.category).toBe('velas')
  })
  it('cuenta los cambios entre palabras', () => {
    expect(near('taza', 'tasa', 1)).toBe(true)
    expect(near('florreo', 'florero', 1)).toBe(true)
    expect(near('taza', 'mesa', 1)).toBe(false)
  })
})

describe('filtros', () => {
  it('el presupuesto usa el precio con promoción', () => {
    const list = look({ max: 50000 }).list
    expect(list.every((p) => fromPrice(p).price <= 50000)).toBe(true)
    expect(list.map((p) => p.name)).toContain('Florero Luna')
    expect(look({ max: 30000 }).list.map((p) => p.name).sort()).toEqual(['Mini matera con suculenta', 'Portavasos de corcho'])
  })
  it('se combinan entre sí', () => {
    const list = look({ promo: true, max: 50000, cat: 'regalos' }).list
    expect(list.map((p) => p.name)).toEqual(['Caja Cumpleaños'])
    expect(discountPct(list[0]!)).toBe(10)
  })
  it('deja lo agotado al final, o lo oculta', () => {
    expect(totalStock(look({ sort: 'barato' }).list.at(-1)!)).toBe(0)
    expect(look({}, { hideSoldOut: true }).list.every((p) => totalStock(p) > 0)).toBe(true)
  })
  it('ordena por precio y muestra solo los favoritos', () => {
    const prices = look({ sort: 'caro' }).list.filter((p) => totalStock(p)).map((p) => fromPrice(p).price)
    expect(prices).toEqual([...prices].sort((a, b) => b - a))
    expect(look({ fav: true }, { wish: ['057'] }).list.map((p) => p.id)).toEqual(['057'])
  })
})

describe('sugerencias de la bolsa', () => {
  it('ofrece cosas disponibles, distintas de lo que ya lleva y de otra categoría', () => {
    const out = suggest(products, categories, ['100'])
    expect(out).toHaveLength(3)
    expect(out.every((p) => totalStock(p) > 0 && p.id !== '100' && p.category !== 'tazas')).toBe(true)
  })
})
