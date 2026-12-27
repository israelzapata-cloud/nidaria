import { Search } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { discountPct, fromPrice, totalStock } from '../lib/pricing.ts'
import { normalize } from '../lib/util.ts'
import { AdultGate } from './AdultGate.tsx'
import { useWish } from './cart.ts'
import { useEnter } from '../ui/ui.tsx'
import { ProductGrid } from './ProductCard.tsx'

const PAGE = 24
const SIZES = ['S', 'M', 'L', 'XL']

export function Catalog() {
  const { products, categories, settings } = useDB(), wish = useWish()
  const [q, setQ] = useSearchParams()
  const cat = q.get('cat') ?? '', text = q.get('q') ?? '', size = q.get('talla') ?? '', sort = q.get('orden') ?? ''
  const promo = q.has('promo'), fresh = q.has('nuevo'), fav = q.has('fav')
  const pages = Math.max(1, Number(q.get('pagina')) || 1)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!q.has('buscar')) return
    input.current?.focus()
    setQ((prev) => { const n = new URLSearchParams(prev); n.delete('buscar'); return n }, { replace: true })
  }, [q, setQ])

  // La categoría elegida entra con suavidad y su botón queda a la vista.
  const section = `${cat}|${promo}|${fresh}|${fav}`, results = useEnter<HTMLDivElement>(section, false), chips = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = chips.current, on = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && on) row.scrollTo({ left: on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' })
  }, [section])

  const set = (k: string, v: string) => setQ((prev) => { const n = new URLSearchParams(prev); n.delete('pagina'); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true, preventScrollReset: true })
  const current = categories.find((c) => c.id === cat)
  const adult = useMemo(() => new Set(categories.filter((c) => c.adult).map((c) => c.id)), [categories])
  const sizes = SIZES.filter((s) => products.some((p) => p.variantKind === 'Talla' && p.variants.some((v) => v.name === s)))

  const list = useMemo(() => {
    const words = normalize(text).split(/\s+/).filter(Boolean)
    const out = products.filter((p) => {
      if (!p.active || (settings.hideSoldOut && !totalStock(p))) return false
      if (cat ? p.category !== cat : !fav && adult.has(p.category)) return false
      if (promo && !discountPct(p)) return false
      if (fresh && !p.isNew) return false
      if (fav && !wish.includes(p.id)) return false
      if (size && !p.variants.some((v) => v.name === size && v.stock > 0)) return false
      const hay = normalize(`${p.name} ${p.ref} ${categories.find((c) => c.id === p.category)?.name ?? ''}`)
      return words.every((w) => hay.includes(w))
    })
    const dir = sort === 'barato' ? 1 : sort === 'caro' ? -1 : 0
    // Lo agotado siempre al final, sin perder el orden elegido.
    return out.sort((a, b) => Number(!totalStock(a)) - Number(!totalStock(b)) || (dir ? dir * (fromPrice(a).price - fromPrice(b).price) : Number(b.isNew) - Number(a.isNew)))
  }, [products, categories, settings.hideSoldOut, adult, cat, promo, fresh, fav, size, text, sort, wish])

  const title = fav ? 'Mis favoritos' : current?.name ?? (promo ? 'Promociones' : fresh ? 'Nuevas referencias' : 'Toda la tienda')
  const chip = (label: string, on: boolean, click: () => void) => <button key={label} type="button" aria-pressed={on} onClick={click} className={`btn neu flex-none px-5 ${on ? 'font-semibold' : ''}`}>{label}</button>

  return (
    <AdultGate needed={!!current?.adult || (fav && products.some((p) => adult.has(p.category) && wish.includes(p.id)))}>
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-5">
        <h1 className="px-1 text-5xl">{title}</h1>
        <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="relative block"><span className="sr-only">Buscar productos</span><Search size={19} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-humo" />
            <input ref={input} type="search" className="field rounded-full pl-11" placeholder="Busca por nombre o referencia" value={text} onChange={(e) => set('q', e.target.value)} /></label>
          <div className="grid grid-cols-2 gap-3 sm:flex">
            {sizes.length > 0 && <label><span className="sr-only">Talla</span><select className="field rounded-full" value={size} onChange={(e) => set('talla', e.target.value)}><option value="">Todas las tallas</option>{sizes.map((s) => <option key={s} value={s}>Talla {s}</option>)}</select></label>}
            <label><span className="sr-only">Ordenar</span><select className="field rounded-full" value={sort} onChange={(e) => set('orden', e.target.value)}><option value="">Más nuevos</option><option value="barato">Menor precio</option><option value="caro">Mayor precio</option></select></label>
          </div>
        </div>
        <div ref={chips} className="no-bar -mx-4 flex gap-3 overflow-x-auto px-5 py-5 sm:-mx-5">
          {chip('Todo', !cat && !promo, () => setQ({}, { replace: true }))}
          {chip('Promociones', promo, () => set('promo', promo ? '' : '1'))}
          {categories.map((c) => chip(c.name, c.id === cat, () => set('cat', c.id === cat ? '' : c.id)))}
        </div>
        <div ref={results}>
        <p className="mb-5 px-1 text-humo" role="status">{list.length} {list.length === 1 ? 'producto' : 'productos'}</p>
        {list.length ? <ProductGrid items={list.slice(0, pages * PAGE)} eager={4} /> : (
          <div className="py-16 text-center"><p className="text-lg">{fav ? 'Toca el corazón de un producto para guardarlo aquí.' : 'No hay productos con esos filtros.'}</p><button type="button" className="btn neu mt-6" onClick={() => setQ({}, { replace: true })}>Ver toda la tienda</button></div>
        )}
        {list.length > pages * PAGE && <div className="mt-12 text-center"><button type="button" className="btn neu" onClick={() => set('pagina', String(pages + 1))}>Ver más productos</button></div>}
        </div>
      </div>
    </AdultGate>
  )
}
