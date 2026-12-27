import { ArrowLeft, ImagePlus, Plus, Star, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { Lot, Product, Variant, VariantKind } from '../data/types.ts'
import { isExpired, syncStock, today } from '../lib/lots.ts'
import { mergeProduct } from '../lib/merge.ts'
import { discountPct, listPrice, salePrice, unitCost } from '../lib/pricing.ts'
import { cop, digits, uid } from '../lib/util.ts'
import { attempt, toast } from '../ui/toast.tsx'
import { Photo, Switch } from '../ui/ui.tsx'
import { removeProduct } from './actions.ts'
import { Chip, ConfirmButton, Field, Money, PageTitle, Panel } from './bits.tsx'
import { useDraft } from './useDraft.ts'

const MAX_PHOTOS = 3
const SUGGESTED: Record<VariantKind, string[]> = { Talla: ['S', 'M', 'L', 'XL'], Color: ['Negro', 'Rojo', 'Blanco', 'Rosa'], Aroma: ['Vainilla', 'Fresa', 'Coco'], Presentación: ['30 ml', '60 ml', '120 ml'] }
const option = (name: string, stock = 0): Variant => ({ id: uid(), name, stock, price: null, cost: null, lots: [] })
const blank = (category: string): Product => ({
  id: uid(), ref: '', name: '', category, description: '', images: [], variantKind: 'Presentación', variants: ['30 ml', '60 ml', '120 ml'].map((name) => option(name)),
  usage: '', ingredients: '', invima: '', cosmetic: false, trackLots: false,
  price: 0, cost: 0, promo: { active: false, type: 'percent', value: 10 }, isNew: true, active: true, createdAt: Date.now(), pending: { cost: false, stock: false },
})

const OF: Record<VariantKind, string> = { Talla: 'la talla', Color: 'el color', Aroma: 'el aroma', Presentación: 'la presentación' }
const newLot = (qty = 0): Lot => ({ id: uid(), code: '', expires: null, qty })

/** Lotes de una opción. Los agotados (`spent`) no se muestran, pero se conservan: un pedido cancelado devuelve ahí sus unidades. */
function Lots({ name, lots, spent, onChange }: { name: string; lots: Lot[]; spent: (id: string) => boolean; onChange: (lots: Lot[]) => void }) {
  const set = (id: string, patch: Partial<Lot>) => onChange(lots.map((l) => (l.id === id ? { ...l, ...patch } : l))), day = today()
  return (
    <div className="mt-3 space-y-3">
      {lots.filter((l) => l.qty > 0 || !spent(l.id)).map((l) => (
        <div key={l.id} role="group" aria-label={`Lote ${l.code || 'nuevo'} de ${name}`} className="neu-in rounded-2xl p-3">
          <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_auto] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_5rem_auto]">
            <div className="col-span-3 sm:col-span-1"><Field label="Lote"><input className="field" value={l.code} maxLength={40} placeholder="Código del envase" onChange={(e) => set(l.id, { code: e.target.value })} /></Field></div>
            <Field label="Vence"><input type="date" className="field px-3" value={l.expires ?? ''} onChange={(e) => set(l.id, { expires: e.target.value || null })} /></Field>
            <Field label="Unidades"><input className="field px-2 text-center tabular-nums" inputMode="numeric" value={l.qty} onChange={(e) => set(l.id, { qty: Math.min(digits(e.target.value), 9999) })} /></Field>
            <button type="button" className="grid size-11 place-items-center text-humo hover:text-vino" aria-label={`Quitar el lote ${l.code || 'sin código'}`} onClick={() => onChange(lots.filter((x) => x.id !== l.id))}><X size={19} /></button>
          </div>
          {isExpired(l, day) && <p className="mt-2 text-sm text-[#a3262f]">Vencido: estas unidades no se venden. Sepáralas y quita el lote.</p>}
        </div>
      ))}
      <button type="button" className="btn neu" onClick={() => onChange([...lots, newLot()])}><Plus size={18} />Agregar lote</button>
    </div>
  )
}

export function ProductEditor() {
  const { id } = useParams(), { products, categories } = useDB()
  const found = products.find((p) => p.id === id)
  if (id !== 'nuevo' && !found) return <p className="py-20 text-center">Ese producto ya no existe. <Link className="text-vino underline" to="/admin/productos">Volver a productos</Link></p>
  return <Form key={id} saved={found} category={categories[0]?.id ?? ''} />
}

function Form({ saved, category }: { saved: Product | undefined; category: string }) {
  const { categories } = useDB(), navigate = useNavigate(), { key } = useLocation()
  const [fresh] = useState(() => blank(category)), { value: p, set: setP, resolve } = useDraft(saved ?? fresh, mergeProduct)
  const [busy, setBusy] = useState(false), [tried, setTried] = useState(false), [extra, setExtra] = useState('')
  const set = (patch: Partial<Product>) => setP((x) => syncStock({ ...x, ...patch }))
  const setVariant = (id: string, patch: Partial<Variant>) => set({ variants: p.variants.map((v) => (v.id === id ? { ...v, ...patch } : v)) })
  // Los precios por opción se ven si ya hay alguno o si se acaba de encender el interruptor.
  const [opened, setOpened] = useState(false), own = !!p.variantKind && (opened || p.variants.some((v) => v.price !== null || v.cost !== null))
  const ownPrices = (on: boolean) => { setOpened(on); if (!on) set({ variants: p.variants.map((v) => ({ ...v, price: null, cost: null })) }) }
  // Al encender los lotes, las existencias pasan a un primer lote para no volver a contarlas.
  const trackLots = (on: boolean) => set({ trackLots: on, variants: p.variants.map((v) => ({ ...v, lots: on && !v.lots.length && v.stock ? [newLot(v.stock)] : v.lots })) })
  const names = p.variants.map((v) => v.name), pct = discountPct({ ...p, promo: { ...p.promo, active: true } })
  const errors = {
    name: p.name.trim() ? '' : 'Escribe el nombre del producto.',
    price: p.price > 0 ? '' : 'Escribe el precio de venta.',
    variants: p.variants.length ? '' : 'Agrega al menos una opción o elige "Sin variantes".',
    promo: !p.promo.active || pct > 0 ? '' : 'La promoción debe dejar un precio menor al normal.',
  }
  const invalid = Object.values(errors).some(Boolean)

  // Recuerda las opciones de cada tipo: tocar "Color" por error y volver a "Talla" no borra las unidades.
  const kept = useRef(new Map<VariantKind | null, Variant[]>())
  const kind = (k: VariantKind | null) => {
    if (k === p.variantKind) return
    kept.current.set(p.variantKind, p.variants)
    const total = p.variants.reduce((a, v) => a + v.stock, 0), lots = p.variants.flatMap((v) => v.lots)
    set({ variantKind: k, variants: kept.current.get(k) ?? (k ? [] : [{ ...option('Única', total), lots }]) })
  }
  const addVariant = (name: string) => {
    const n = name.trim()
    if (!n) return
    if (names.some((x) => x.toLowerCase() === n.toLowerCase())) { toast(`${n} ya está en la lista`, true); return }
    set({ variants: [...p.variants, option(n)] }); setExtra('')
  }
  const addPhotos = async (files: FileList | null) => {
    const room = MAX_PHOTOS - p.images.length
    if (!files?.length) return
    if (files.length > room) toast(`Cada producto lleva máximo ${MAX_PHOTOS} fotos`, true)
    setBusy(true)
    await attempt(async () => { for (const f of Array.from(files).slice(0, room)) { const ref = await store.savePhoto(f); setP((x) => ({ ...x, images: [...x.images, ref] })) } })
    setBusy(false)
  }
  // Volver conserva la búsqueda y los filtros de la lista.
  const back = () => { if (key !== 'default') navigate(-1); else navigate('/admin/productos') }
  const save = async () => {
    setTried(true)
    if (invalid) { toast('Revisa los campos marcados', true); return }
    setBusy(true)
    const ok = await attempt(() => store.update((db) => {
      const now = db.products.find((x) => x.id === p.id), m = now ? resolve(now) : p
      const next: Product = { ...m, name: m.name.trim(), description: m.description.trim(), ref: m.ref.trim() || 'S/R', usage: m.usage.trim(), ingredients: m.ingredients.trim(), invima: m.invima.trim(),
        variants: m.variants.map((v) => ({ ...v, lots: m.trackLots ? v.lots.map((l) => ({ ...l, code: l.code.trim() })) : [] })) }
      return { ...db, products: now ? db.products.map((x) => (x.id === p.id ? next : x)) : [next, ...db.products] }
    }), saved ? 'Cambios guardados. Ya se ven en la tienda' : 'Producto publicado en la tienda')
    if (ok) back(); else setBusy(false)
  }
  const err = (t: string) => tried && t ? <p role="alert" className="mt-1 text-sm text-[#a3262f]">{t}</p> : null
  const gain = (v?: Variant) => {
    const price = salePrice(p, v), cost = unitCost(p, v), n = price - cost
    return price > 0 && cost > 0 ? <span className={n > 0 ? 'text-bien' : 'text-[#a3262f]'}>{n > 0 ? `Ganas ${cop(n)} por unidad (${Math.round((n / price) * 100)}%)` : `Pierdes ${cop(-n)} por unidad con este precio`}</span> : null
  }

  return (
    <div className="space-y-5">
      <button type="button" onClick={back} className="inline-flex min-h-11 items-center gap-2 text-humo hover:text-vino"><ArrowLeft size={18} />Volver</button>
      <PageTitle>{saved ? 'Editar producto' : 'Agregar producto'}</PageTitle>

      <Panel title={`Fotos (${p.images.length} de ${MAX_PHOTOS})`}>
        <div className="grid grid-cols-3 gap-3 sm:max-w-md">
          {p.images.map((src, i) => (
            <figure key={src} className="relative"><Photo src={src} alt={`Foto ${i + 1}`} sizes="140px" className="aspect-3/4 w-full rounded-2xl" />
              <button type="button" className="absolute top-1 right-1 grid size-10 place-items-center rounded-full bg-nube text-vino shadow" aria-label={`Quitar foto ${i + 1}`} onClick={() => set({ images: p.images.filter((x) => x !== src) })}><X size={18} /></button>
              {i === 0 ? <figcaption className="mt-1 text-center text-sm text-humo">Principal</figcaption> : <button type="button" className="mt-1 flex min-h-10 w-full items-center justify-center gap-1 text-sm text-vino" onClick={() => set({ images: [src, ...p.images.filter((x) => x !== src)] })}><Star size={15} />Principal</button>}
            </figure>
          ))}
          {p.images.length < MAX_PHOTOS && <label className="neu flex aspect-3/4 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl text-center has-focus-visible:outline-2 has-focus-visible:outline-vino"><ImagePlus size={26} />{busy ? 'Subiendo…' : 'Agregar foto'}<input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files; void addPhotos(f).finally(() => { e.target.value = '' }) }} /></label>}
        </div>
        <p className="mt-3 text-sm text-humo">Ideal: frente, espalda y detalle, en vertical y con buena luz.</p>
      </Panel>

      <Panel title="Datos">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Nombre"><input className="field" value={p.name} maxLength={80} aria-invalid={tried && !!errors.name} onChange={(e) => set({ name: e.target.value })} /></Field>{err(errors.name)}</div>
          <Field label="Categoría"><select className="field" value={p.category} onChange={(e) => set({ category: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Referencia (opcional)"><input className="field" value={p.ref} maxLength={20} onChange={(e) => set({ ref: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label="Descripción breve"><textarea className="field min-h-24" value={p.description} maxLength={400} onChange={(e) => set({ description: e.target.value })} /></Field></div>
        </div>
      </Panel>

      <Panel title="Precio">
        <div className="grid grid-cols-2 gap-4">
          <div><Field label={own ? 'Precio general' : 'Precio de venta'}><Money value={p.price} aria-invalid={tried && !!errors.price} onChange={(price) => set({ price })} /></Field>{err(errors.price)}</div>
          <Field label={own ? 'Costo general' : 'Lo que te cuesta'}><Money value={p.cost} onChange={(cost) => set({ cost, pending: { ...p.pending, cost: false } })} /></Field>
        </div>
        {p.price > 0 && p.cost > 0 && <p className="mt-3">{gain()}{p.pending.cost && <span className="text-humo">. El costo es estimado</span>}</p>}
        {p.variantKind && <div className="mt-4 border-t border-linea pt-2"><Switch checked={own} onChange={ownPrices} label={`Precio distinto según ${OF[p.variantKind]}`} hint={own ? 'Escríbelo abajo, en cada opción. Las que dejes vacías usan el general' : 'Por ejemplo, 30 ml y 120 ml a precios diferentes'} /></div>}
        <div className="mt-4 border-t border-linea pt-2">
          <Switch checked={p.promo.active} onChange={(active) => set({ promo: { ...p.promo, active } })} label="Promoción" hint="Se ve al instante en la tienda" />
          {p.promo.active && (
            <div className="mt-2 space-y-4">
              <div className="flex gap-3"><Chip on={p.promo.type === 'percent'} onClick={() => { if (p.promo.type !== 'percent') set({ promo: { active: true, type: 'percent', value: 10 } }) }}>Porcentaje</Chip><Chip on={p.promo.type === 'price'} onClick={() => { if (p.promo.type !== 'price') set({ promo: { active: true, type: 'price', value: Math.round((p.price * 0.9) / 1000) * 1000 } }) }}>Precio fijo</Chip></div>
              {p.promo.type === 'percent' ? <Field label="Descuento (%)"><input className="field max-w-40 tabular-nums" inputMode="numeric" value={p.promo.value || ''} onChange={(e) => set({ promo: { ...p.promo, value: Math.min(digits(e.target.value), 99) } })} /></Field> : <div className="max-w-56"><Field label="Precio en promoción"><Money value={p.promo.value} onChange={(value) => set({ promo: { ...p.promo, value } })} /></Field></div>}
              {errors.promo ? <p className="text-[#a3262f]">{errors.promo}</p> : <p>En la tienda: <s className="text-humo tabular-nums">{cop(p.price)}</s> <b className="font-semibold tabular-nums">{cop(salePrice(p))}</b> <span className="text-vino">−{pct}%</span></p>}
              {p.promo.type === 'price' && p.variants.some((v) => v.price !== null) && <p className="text-humo">El precio fijo no cambia las opciones con precio propio. Para rebajarlas todas usa Porcentaje.</p>}
            </div>
          )}
        </div>
      </Panel>

      <Panel title="Variantes y unidades">
        <div className="flex flex-wrap gap-3">{([null, 'Talla', 'Color', 'Aroma', 'Presentación'] as const).map((k) => <Chip key={k ?? 'no'} on={p.variantKind === k} onClick={() => kind(k)}>{k ?? 'Sin variantes'}</Chip>)}</div>
        <div className="mt-4 border-t border-linea pt-2"><Switch checked={p.trackLots} onChange={trackLots} label="Llevar lotes y vencimientos" hint="Avisa lo que está por vencer, vende primero lo más próximo y no vende lo vencido" />{p.trackLots && <p className="mt-2 text-sm text-humo">Si el envase solo trae mes y año, usa el último día de ese mes. Si no trae vencimiento, déjalo vacío.</p>}</div>
        <ul className="mt-3 divide-y divide-linea">
          {p.variants.map((v) => (
            <li key={v.id} className="py-3"><div className="flex items-center gap-3">
              {p.variantKind ? <input className="field min-w-0 flex-1" aria-label={`Nombre de ${p.variantKind.toLowerCase()}`} value={v.name} maxLength={30} onChange={(e) => setVariant(v.id, { name: e.target.value })} /> : <span className="flex-1">Unidades disponibles</span>}
              {p.trackLots ? <span className="flex-none tabular-nums">{v.stock} {v.stock === 1 ? 'unidad' : 'unidades'}</span> : <input className="field w-20 flex-none text-center tabular-nums" inputMode="numeric" aria-label={`Unidades de ${v.name}`} value={v.stock} onChange={(e) => set({ pending: { ...p.pending, stock: false }, variants: p.variants.map((x) => (x.id === v.id ? { ...x, stock: Math.min(digits(e.target.value), 9999) } : x)) })} />}
              {p.variantKind && <button type="button" className="grid size-11 flex-none place-items-center text-humo hover:text-vino" aria-label={`Quitar ${v.name}`} onClick={() => set({ variants: p.variants.filter((x) => x.id !== v.id) })}><X size={19} /></button>}
              </div>
              {own && <div className="mt-3 grid grid-cols-2 gap-3"><Field label="Precio"><Money value={v.price ?? 0} placeholder={listPrice(p).toLocaleString('es-CO')} onChange={(n) => setVariant(v.id, { price: n || null })} /></Field><Field label="Costo"><Money value={v.cost ?? 0} placeholder={p.cost.toLocaleString('es-CO')} onChange={(n) => setVariant(v.id, { cost: n || null })} /></Field><p className="col-span-2 text-sm">{gain(v)}</p></div>}
              {p.trackLots && <Lots name={v.name} lots={v.lots} spent={(id) => saved?.variants.some((x) => x.lots.some((l) => l.id === id && !l.qty)) ?? false} onChange={(lots) => set({ pending: { ...p.pending, stock: false }, variants: p.variants.map((x) => (x.id === v.id ? { ...x, lots } : x)) })} />}
            </li>
          ))}
        </ul>
        {err(errors.variants)}
        {p.variantKind && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-3">{SUGGESTED[p.variantKind].filter((n) => !names.includes(n)).map((n) => <Chip key={n} on={false} onClick={() => addVariant(n)}><Plus size={16} />{n}</Chip>)}</div>
            <div className="flex gap-3"><input className="field min-w-0 flex-1" aria-label={`Otra ${p.variantKind}`} placeholder="Otra opción" value={extra} maxLength={30} onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addVariant(extra) } }} /><button type="button" className="btn neu flex-none" onClick={() => addVariant(extra)}>Agregar</button></div>
          </div>
        )}
      </Panel>

      <Panel title="Ficha del cosmético">
        <Switch checked={p.cosmetic} onChange={(cosmetic) => set({ cosmetic })} label="Es un cosmético" hint="Enciéndelo solo si vendes maquillaje o cuidado personal" />
        {p.cosmetic && <div className="mt-3 space-y-4">
          <Field label="Modo de uso"><textarea className="field min-h-24" value={p.usage} maxLength={1000} onChange={(e) => set({ usage: e.target.value })} /></Field>
          <Field label="Ingredientes" hint="Cópialos del envase, en el mismo orden."><textarea className="field min-h-24" value={p.ingredients} maxLength={3000} onChange={(e) => set({ ingredients: e.target.value })} /></Field>
          <Field label="Notificación sanitaria del INVIMA" hint="El código del producto. Si no está en el envase, pídelo al proveedor."><input className="field" value={p.invima} maxLength={60} onChange={(e) => set({ invima: e.target.value })} /></Field>
        </div>}
      </Panel>

      <Panel title="En la tienda">
        <Switch checked={p.active} onChange={(active) => set({ active })} label="Visible para clientes" hint="Si llega a 0 unidades se marca Agotado sin que hagas nada" />
        <Switch checked={p.isNew} onChange={(isNew) => set({ isNew })} label="Mostrar en Nuevas referencias" />
      </Panel>

      <div className="glass frost sticky bottom-[calc(6rem+var(--abajo))] z-20 flex gap-3 rounded-full p-2 lg:bottom-4"><button type="button" className="btn neu-vino flex-1" disabled={busy} onClick={() => void save()}>{saved ? 'Guardar cambios' : 'Publicar producto'}</button></div>
      {saved && <ConfirmButton className="btn w-full text-[#a3262f]" confirm="Tocar de nuevo para eliminar" onConfirm={() => void attempt(() => removeProduct(p.id), 'Producto eliminado').then((ok) => { if (ok) navigate('/admin/productos') })}>Eliminar producto</ConfirmButton>}
    </div>
  )
}
