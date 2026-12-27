import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { Product, Settings } from '../data/types.ts'
import { expiring } from '../lib/lots.ts'
import { mergeProduct } from '../lib/merge.ts'
import { discountPct, totalStock } from '../lib/pricing.ts'
import { productMessage } from '../lib/messages.ts'
import { PANEL, SHOP_URL } from '../lib/site.ts'
import { digits, normalize, waLink } from '../lib/util.ts'
import { attempt } from '../ui/toast.tsx'
import { Photo, Price, WhatsAppIcon } from '../ui/ui.tsx'
import { adjustStock } from './actions.ts'
import { Chip, Money, PageTitle } from './bits.tsx'

const VIEWS: Record<string, { label: string; test: (p: Product, s: Settings) => boolean }> = {
  '': { label: 'Todos', test: () => true },
  agotados: { label: 'Agotados', test: (p) => totalStock(p) === 0 },
  pocas: { label: 'Pocas unidades', test: (p, s) => totalStock(p) <= s.lowStock },
  vencer: { label: 'Por vencer', test: (p, settings) => expiring({ products: [p], settings }).length > 0 },
  promo: { label: 'En promoción', test: (p) => discountPct(p) > 0 },
  ocultos: { label: 'Ocultos', test: (p) => !p.active },
  stock: { label: 'Existencias por confirmar', test: (p) => p.pending.stock },
  costo: { label: 'Costo por confirmar', test: (p) => p.pending.cost },
  invima: { label: 'Falta INVIMA', test: (p) => p.cosmetic && !p.invima },
  ficha: { label: 'Faltan ingredientes o uso', test: (p) => p.cosmetic && !(p.usage && p.ingredients) },
  fotos: { label: 'Faltan fotos', test: (p) => p.images.length < 2 },
}

export function Products() {
  const { products, categories, settings } = useDB(), [params, setParams] = useSearchParams()
  const view = Object.hasOwn(VIEWS, params.get('ver') ?? '') ? (params.get('ver') ?? '') : '', cat = params.get('cat') ?? '', q = params.get('q') ?? ''
  const [bulk, setBulk] = useState(false), [limit, setLimit] = useState(30)
  const set = (k: string, v: string) => { setLimit(30); setParams((prev) => { const n = new URLSearchParams(prev); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true, preventScrollReset: true }) }
  const words = normalize(q).split(/\s+/).filter(Boolean)
  const list = products.filter((p) => VIEWS[view]!.test(p, settings) && (!cat || p.category === cat) && words.every((w) => normalize(`${p.name} ${p.ref}`).includes(w)))
  return (
    <>
      <PageTitle action={!bulk && <Link to="/admin/productos/nuevo" className="btn neu-vino"><Plus size={19} />Agregar</Link>}>Productos</PageTitle>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <input type="search" className="field rounded-full" aria-label="Buscar producto" placeholder="Nombre o referencia" value={q} onChange={(e) => set('q', e.target.value)} />
        <select className="field rounded-full" aria-label="Categoría" value={cat} onChange={(e) => set('cat', e.target.value)}><option value="">Todas las categorías</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      <div className="no-bar -mx-4 flex gap-3 overflow-x-auto px-5 py-5">{Object.entries(VIEWS).map(([k, v]) => <Chip key={k} on={view === k} onClick={() => set('ver', k)}>{v.label}</Chip>)}</div>
      {bulk ? <BulkEdit list={list} onDone={() => setBulk(false)} /> : (
        <>
          <div className="mb-3 flex items-center justify-between gap-3"><p className="text-humo" role="status">{list.length} {list.length === 1 ? 'producto' : 'productos'}</p>{list.length > 0 && <button type="button" className="btn neu" onClick={() => setBulk(true)}>Editar varios</button>}</div>
          <ul className="space-y-3">{list.slice(0, limit).map((p) => <Row key={p.id} p={p} />)}</ul>
          {!list.length && <p className="py-14 text-center text-humo">No hay productos en esta lista.</p>}
          {list.length > limit && <button type="button" className="btn neu mt-6 w-full" onClick={() => setLimit(limit + 30)}>Ver más</button>}
        </>
      )}
    </>
  )
}

/** En el panel publicado, sin la dirección de la tienda no se puede armar el enlace. */
const shopLink = (id: string) => (PANEL && SHOP_URL === '/' ? undefined : new URL(`producto/${id}`, new URL(SHOP_URL, location.origin)).href)

function Row({ p }: { p: Product }) {
  const n = totalStock(p), pct = discountPct(p)
  return (
    <li className="glass rounded-card p-3 sm:p-4">
      <Link to={`/admin/productos/${p.id}`} className="flex items-center gap-4">
        <Photo src={p.images[0]} alt="" sizes="64px" className="h-20 w-15 flex-none rounded-xl" />
        <span className="min-w-0 flex-1"><span className="block leading-snug font-medium">{p.name}</span><span className="text-sm text-humo">Ref. {p.ref}{!p.active && ', oculto en la web'}</span>
          <span className="flex flex-wrap items-baseline gap-x-2"><Price product={p} />{pct > 0 && <span className="text-sm font-medium text-vino">−{pct}%</span>}</span></span>
        <span className={`flex-none text-sm ${n ? 'text-humo' : 'font-medium text-[#a3262f]'}`}>{n ? `${n} en total` : 'Agotado'}</span>
      </Link>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3 border-t border-linea pt-3">
        {p.variants.map((v) => (
          <div key={v.id} className="flex flex-none items-center gap-1" role="group" aria-label={`Unidades de ${p.name}, ${v.name}`}>
            <span className="mr-1 text-sm">{p.variantKind ? v.name : 'Unidades'}</span>
            {!p.trackLots && <button type="button" className="neu grid size-11 place-items-center rounded-full text-xl disabled:opacity-40" disabled={!v.stock} aria-label="Restar una" onClick={() => void attempt(() => adjustStock(p.id, v.id, -1))}>−</button>}
            <b className={`min-w-7 text-center font-medium tabular-nums ${v.stock ? '' : 'text-[#a3262f]'}`}>{v.stock}</b>
            {!p.trackLots && <button type="button" className="neu grid size-11 place-items-center rounded-full text-xl" aria-label="Sumar una" onClick={() => void attempt(() => adjustStock(p.id, v.id, 1))}>+</button>}
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link to={`/admin/productos/${p.id}`} className="btn neu px-3"><Pencil size={17} />{p.trackLots ? 'Editar y lotes' : 'Editar'}</Link>
        <a href={waLink('', productMessage(p, p.active ? shopLink(p.id) : undefined))} target="_blank" rel="noopener noreferrer" className="btn neu px-3"><WhatsAppIcon size={19} />Enviar por WhatsApp</a>
      </div>
    </li>
  )
}

/** Precio, costo y existencias de muchos productos en un solo guardado. Buscar o filtrar no pierde lo editado. */
function BulkEdit({ list, onDone }: { list: Product[]; onDone: () => void }) {
  const [edits, setEdits] = useState<Record<string, { base: Product; mine: Product }>>({}), [limit, setLimit] = useState(30), [busy, setBusy] = useState(false)
  const count = Object.keys(edits).length
  const shown = (now: Product) => { const e = edits[now.id]; return e ? mergeProduct(now, e.base, e.mine) : now }
  const save = async () => {
    setBusy(true)
    const ok = await attempt(() => store.update((db) => ({ ...db, products: db.products.map((now) => { const p = shown(now); return p.price ? p : { ...p, price: now.price } }) })), count === 1 ? '1 producto actualizado' : `${count} productos actualizados`)
    if (ok) onDone(); else setBusy(false)
  }
  return (
    <div>
      <ul className="space-y-3 pb-24">
        {list.slice(0, limit).map((now) => {
          const p = shown(now), set = (patch: Partial<Product>) => setEdits((all) => ({ ...all, [now.id]: { base: now, mine: { ...p, ...patch } } }))
          return (
            <li key={now.id} className={`glass rounded-card p-4 ${edits[now.id] ? 'outline-2 outline-champan' : ''}`}>
              <div className="flex items-center gap-3"><Photo src={p.images[0]} alt="" sizes="40px" className="h-13 w-10 rounded-lg" /><p className="leading-snug font-medium">{p.name} <span className="block text-sm font-normal text-humo">Ref. {p.ref}</span></p></div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label><span className="text-sm text-humo">Precio</span><Money value={p.price} onChange={(price) => set({ price })} /></label>
                <label><span className="text-sm text-humo">Costo</span><Money value={p.cost} onChange={(cost) => set({ cost, pending: { ...p.pending, cost: false } })} /></label>
                <div className="col-span-2 flex flex-wrap gap-3">{p.variants.map((v) => <label key={v.id} className="w-17"><span className="block truncate text-sm text-humo">{p.variantKind ? v.name : 'Unidades'}</span><input className="field px-2 text-center tabular-nums disabled:opacity-50" inputMode="numeric" disabled={p.trackLots} value={v.stock} onChange={(e) => set({ pending: { ...p.pending, stock: false }, variants: p.variants.map((x) => (x.id === v.id ? { ...x, stock: Math.min(digits(e.target.value), 9999) } : x)) })} /></label>)}</div>
              </div>
              {p.variants.some((v) => v.price !== null || v.cost !== null) && <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{p.variants.flatMap((v) => (['price', 'cost'] as const).map((k) => <label key={v.id + k}><span className="block truncate text-sm text-humo">{k === 'price' ? 'Precio' : 'Costo'} {v.name}</span><Money value={v[k] ?? 0} placeholder={p[k].toLocaleString('es-CO')} onChange={(n) => set({ variants: p.variants.map((x) => (x.id === v.id ? { ...x, [k]: n || null } : x)) })} /></label>))}</div>}
              {p.trackLots && <p className="mt-2 text-sm text-humo">Lleva lotes: las unidades se cambian en el producto.</p>}
            </li>
          )
        })}
        {!list.length && <li className="py-14 text-center text-humo">No hay productos en esta lista.</li>}
        {list.length > limit && <li><button type="button" className="btn neu w-full" onClick={() => setLimit(limit + 30)}>Ver más</button></li>}
      </ul>
      <div className="glass frost sticky bottom-[calc(6rem+var(--abajo))] z-20 flex items-center gap-3 rounded-full p-2 lg:bottom-4"><button type="button" className="btn neu" onClick={onDone}>Cancelar</button><button type="button" className="btn neu-vino flex-1" disabled={!count || busy} onClick={() => void save()}>{count ? `Guardar ${count} ${count === 1 ? 'producto' : 'productos'}` : 'Sin cambios'}</button></div>
    </div>
  )
}
