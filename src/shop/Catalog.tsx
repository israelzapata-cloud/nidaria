import { Search, SlidersHorizontal } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { browse, BUDGETS, type Filters } from '../lib/catalog.ts'
import { totalStock } from '../lib/pricing.ts'
import { cop } from '../lib/util.ts'
import { Modal, useEnter } from '../ui/ui.tsx'
import { AdultGate } from './AdultGate.tsx'
import { useWish } from './cart.ts'
import { ProductGrid } from './ProductCard.tsx'

const PAGE = 24
const SIZES = ['S', 'M', 'L', 'XL']
const ORDER = [['', 'Más nuevos'], ['barato', 'Menor precio'], ['caro', 'Mayor precio']] as const
/** Nombre de cada filtro en la dirección de la página, para poder compartirla. */
const KEYS: { [K in keyof Filters]: string } = { cat: 'cat', text: 'q', size: 'talla', sort: 'orden', max: 'hasta', promo: 'promo', fresh: 'nuevo', fav: 'fav' }
const read = (q: URLSearchParams): Filters => ({
  cat: q.get('cat') ?? '', text: q.get('q') ?? '', size: q.get('talla') ?? '', sort: q.get('orden') ?? '', max: Math.max(0, Number(q.get('hasta')) || 0),
  promo: q.has('promo'), fresh: q.has('nuevo'), fav: q.has('fav'),
})

export function Catalog() {
  const { products, categories, settings } = useDB(), wish = useWish()
  const [q, setQ] = useSearchParams(), f = useMemo(() => read(q), [q])
  const pages = Math.max(1, Number(q.get('pagina')) || 1)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!q.has('buscar')) return
    input.current?.focus()
    setQ((prev) => { const n = new URLSearchParams(prev); n.delete('buscar'); return n }, { replace: true })
  }, [q, setQ])

  // La categoría elegida entra con suavidad y su botón queda a la vista.
  const section = `${f.cat}|${f.promo}|${f.fresh}|${f.fav}|${f.max}`, results = useEnter<HTMLDivElement>(section, false), chips = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = chips.current, on = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && on) row.scrollTo({ left: on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' })
  }, [section])

  const set = (change: Partial<Filters>) => setQ((prev) => {
    const n = new URLSearchParams(prev)
    n.delete('pagina')
    for (const k of Object.keys(change) as (keyof Filters)[]) { const v = change[k]; if (v) n.set(KEYS[k], v === true ? '1' : String(v)); else n.delete(KEYS[k]) }
    return n
  }, { replace: true, preventScrollReset: true })
  const clear = () => setQ({}, { replace: true, preventScrollReset: true })

  const shelf = useMemo(() => ({ products, categories, hideSoldOut: settings.hideSoldOut, wish }), [products, categories, settings.hideSoldOut, wish])
  const { list, similar } = useMemo(() => browse(shelf, f), [shelf, f])
  const current = categories.find((c) => c.id === f.cat), adult = categories.filter((c) => c.adult).map((c) => c.id)
  const sizes = SIZES.filter((s) => products.some((p) => p.variantKind === 'Talla' && p.variants.some((v) => v.name === s)))
  const title = f.fav ? 'Mis favoritos' : current?.name ?? (f.promo ? 'Promociones' : f.fresh ? 'Recién llegados' : f.max ? `Hasta ${cop(f.max)}` : 'Toda la tienda')
  const count = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`
  const active = [f.max, f.promo, f.fresh, f.size, f.sort].filter(Boolean).length
  const budgets = f.max && !BUDGETS.includes(f.max) ? [...BUDGETS, f.max].sort((a, b) => a - b) : BUDGETS

  // En el celular los filtros se eligen en una ventana y se aplican todos juntos.
  const [sheet, setSheet] = useState(false), [draft, setDraft] = useState(f)
  const found = sheet ? browse(shelf, draft).list.length : 0
  const pick = (label: string, on: boolean, click: () => void) => <button key={label} type="button" aria-pressed={on} onClick={click} className="btn neu px-4">{label}</button>
  const chip = (label: string, on: boolean, click: () => void) => <button key={label} type="button" aria-pressed={on} onClick={click} className="btn neu min-h-11 flex-none px-4.5">{label}</button>

  return (
    <AdultGate needed={!!current?.adult || (f.fav && products.some((p) => adult.includes(p.category) && wish.includes(p.id)))}>
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:pt-14">
        <h1 className="text-[2.75rem] sm:text-6xl lg:text-7xl">{title}</h1>
        <div className="mt-6 flex gap-2.5 lg:mt-9">
          <label className="relative block min-w-0 flex-1"><span className="sr-only">Buscar productos</span><Search size={19} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-humo" />
            <input ref={input} type="search" enterKeyHint="search" className="field pl-11" placeholder="Busca una taza, una vela…" value={f.text} onChange={(e) => set({ text: e.target.value })} /></label>
          <button type="button" className="btn neu flex-none px-4 lg:hidden" onClick={() => { setDraft(f); setSheet(true) }}><SlidersHorizontal size={18} />Filtros{active > 0 && <span className="grid size-5 place-items-center rounded-md bg-vino text-xs font-bold text-tinto">{active}</span>}</button>
          <div className="hidden gap-2.5 lg:flex">
            {sizes.length > 0 && <label><span className="sr-only">Talla</span><select className="field" value={f.size} onChange={(e) => set({ size: e.target.value })}><option value="">Todas las tallas</option>{sizes.map((s) => <option key={s} value={s}>Talla {s}</option>)}</select></label>}
            <label><span className="sr-only">Precio</span><select className="field" value={f.max || ''} onChange={(e) => set({ max: Number(e.target.value) })}><option value="">Cualquier precio</option>{budgets.map((b) => <option key={b} value={b}>Hasta {cop(b)}</option>)}</select></label>
            <label><span className="sr-only">Ordenar</span><select className="field" value={f.sort} onChange={(e) => set({ sort: e.target.value })}>{ORDER.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          </div>
        </div>
        <div ref={chips} className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 py-4 sm:-mx-6 sm:px-6 lg:py-6">
          {chip('Todo', !f.cat && !f.promo && !f.fresh && !f.fav, () => set({ cat: '', promo: false, fresh: false, fav: false }))}
          {categories.map((c) => chip(c.name, c.id === f.cat, () => set({ cat: c.id === f.cat ? '' : c.id, fav: false })))}
          {chip('Promociones', f.promo, () => set({ promo: !f.promo }))}
        </div>
        <div ref={results}>
          <p className="mb-5 text-humo" role="status">{similar ? <>No encontramos «{f.text.trim()}». Esto es lo más parecido.</> : count(list.length)}</p>
          {list.length ? <ProductGrid items={list.slice(0, pages * PAGE)} eager={4} /> : <Empty fav={f.fav} text={f.text.trim()} onClear={clear} />}
          {list.length > pages * PAGE && <div className="mt-12 text-center"><button type="button" className="btn neu" onClick={() => setQ((prev) => { const n = new URLSearchParams(prev); n.set('pagina', String(pages + 1)); return n }, { replace: true, preventScrollReset: true })}>Ver más productos</button></div>}
        </div>
      </div>

      <Modal open={sheet} onClose={() => setSheet(false)} title="Filtros" footer={
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <button type="button" className="btn neu" onClick={() => setDraft({ ...draft, cat: '', max: 0, size: '', sort: '', promo: false, fresh: false })}>Limpiar</button>
          <button type="button" className="btn neu-vino" disabled={!found} onClick={() => { setSheet(false); set(draft) }}>{found ? `Ver ${count(found)}` : 'Nada con esos filtros'}</button>
        </div>
      }>
        <div className="space-y-6 pt-1">
          {([
            ['Categoría', [['Todas', !draft.cat, () => setDraft({ ...draft, cat: '' })], ...categories.map((c) => [c.name, draft.cat === c.id, () => setDraft({ ...draft, cat: c.id })])]],
            ['Precio', [['Cualquiera', !draft.max, () => setDraft({ ...draft, max: 0 })], ...budgets.map((b) => [`Hasta ${cop(b)}`, draft.max === b, () => setDraft({ ...draft, max: b })])]],
            ...(sizes.length ? [['Talla', [['Todas', !draft.size, () => setDraft({ ...draft, size: '' })], ...sizes.map((s) => [s, draft.size === s, () => setDraft({ ...draft, size: s })])]]] : []),
            ['Solo ver', [['En promoción', draft.promo, () => setDraft({ ...draft, promo: !draft.promo })], ['Recién llegados', draft.fresh, () => setDraft({ ...draft, fresh: !draft.fresh })]]],
            ['Ordenar por', ORDER.map(([k, t]) => [t, draft.sort === k, () => setDraft({ ...draft, sort: k })])],
          ] as [string, [string, boolean, () => void][]][]).map(([name, options]) => (
            <fieldset key={name}><legend className="label">{name}</legend><div className="flex flex-wrap gap-2">{options.map(([label, on, click]) => pick(label, on, click))}</div></fieldset>
          ))}
        </div>
      </Modal>
    </AdultGate>
  )
}

/** Sin resultados: decir por qué y ofrecer algo que sí hay. */
function Empty({ fav, text, onClear }: { fav: boolean; text: string; onClear: () => void }) {
  const { products, categories } = useDB(), adult = categories.filter((c) => c.adult).map((c) => c.id)
  const ideas = products.filter((p) => p.active && totalStock(p) > 0 && !adult.includes(p.category)).slice(0, 4)
  return (
    <div className="pt-4">
      <p className="max-w-lg text-xl">{fav ? 'Toca el corazón de un producto para guardarlo aquí.' : text ? <>No tenemos nada con «{text}». Prueba con otra palabra.</> : 'No hay productos con esos filtros.'}</p>
      <button type="button" className="btn neu mt-5" onClick={onClear}>Ver toda la tienda</button>
      {ideas.length > 0 && <><h2 className="mt-14 mb-6 text-3xl">Mientras tanto, mira esto</h2><ProductGrid items={ideas} /></>}
    </div>
  )
}
