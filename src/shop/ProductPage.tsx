import { ChevronDown, Heart } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import type { Product } from '../data/types.ts'
import { discountPct, fromPrice, salePrice, totalStock } from '../lib/pricing.ts'
import { cop, waLink } from '../lib/util.ts'
import { toast } from '../ui/toast.tsx'
import { Photo, Price, Qty, WhatsAppIcon } from '../ui/ui.tsx'
import { AdultGate } from './AdultGate.tsx'
import { cartQty, setCartQty, toggleWish, useWish } from './cart.ts'
import { ProductGrid } from './ProductCard.tsx'
import type { PolicyKey, ShopContext } from './ShopLayout.tsx'

export function ProductPage() {
  const { id } = useParams(), { products, categories } = useDB()
  const p = products.find((x) => x.id === id && x.active)
  if (!p) return <div className="mx-auto max-w-lg px-5 py-28 text-center"><h1 className="text-4xl">Este producto ya no está disponible</h1><Link to="/tienda" className="btn neu-vino mt-8">Ver la tienda</Link></div>
  const cat = categories.find((c) => c.id === p.category)
  const same = products.filter((x) => x.active && x.id !== p.id && x.category === p.category && totalStock(x) > 0)
  const start = Math.max(0, same.findIndex((x) => x.createdAt < p.createdAt)), related = [...same.slice(start), ...same.slice(0, start)].slice(0, 4)
  return (
    <AdultGate needed={!!cat?.adult}>
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-5">
        <nav aria-label="Ruta" className="px-1 text-sm text-humo"><Link to="/tienda" className="inline-block py-2 hover:underline">Tienda</Link> / <Link to={`/tienda?cat=${p.category}`} className="inline-block py-2 hover:underline">{cat?.name}</Link></nav>
        <Detail key={p.id} product={p} />
        {related.length > 0 && <section className="pt-20"><h2 className="mb-7 px-1 text-4xl">También en {cat?.name.toLowerCase()}</h2><ProductGrid items={related} /></section>}
      </div>
    </AdultGate>
  )
}

function Detail({ product: p }: { product: Product }) {
  const { settings: s } = useDB(), { openCart } = useOutletContext<ShopContext>()
  const fav = useWish().includes(p.id), stock = totalStock(p), { varies } = fromPrice(p)
  const [picked, setPicked] = useState<string | null>(null), [qty, setQty] = useState(1), [ask, setAsk] = useState(false)
  const variant = p.variantKind ? p.variants.find((v) => v.id === picked) : p.variants[0]
  const pct = discountPct(p, variant), max = variant?.stock ?? 1, amount = Math.min(qty, Math.max(1, max))
  const add = () => {
    if (!variant) { setAsk(true); return }
    const next = cartQty(p.id, variant.id) + amount
    if (next > variant.stock) { toast(`Ya tienes en la bolsa todas las unidades disponibles (${variant.stock})`, true); return }
    setCartQty(p.id, variant.id, next)
    openCart()
  }
  return (
    <div className="mt-2 grid gap-8 md:grid-cols-[1.1fr_1fr] md:gap-12">
      <Gallery product={p} />
      <div className="md:pt-4">
        <h1 className="text-4xl sm:text-5xl">{p.name}</h1>
        <p className="mt-2 text-humo">Ref. {p.ref}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3"><Price product={p} variant={variant} big />{pct > 0 && <span className="rounded-full bg-vino px-3 py-1 text-sm font-medium text-nube tabular-nums">−{pct}%</span>}</div>

        {p.variantKind && (
          <fieldset className="mt-7">
            <legend className="label">{p.variantKind}</legend>
            <div className="flex flex-wrap gap-3">
              {p.variants.map((v) => (
                <label key={v.id} className={`neu relative grid min-h-12 min-w-14 place-items-center rounded-2xl px-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-vino ${picked === v.id ? 'neu-in font-semibold' : ''} ${v.stock ? 'cursor-pointer' : 'line-through opacity-45'}`}>
                  <input type="radio" name="variante" className="sr-only" disabled={!v.stock} checked={picked === v.id} onChange={() => { setPicked(v.id); setQty(1); setAsk(false) }} /><span className="py-1.5 text-center leading-tight">{v.name}{varies && <span className="block text-sm font-normal text-humo tabular-nums">{cop(salePrice(p, v))}</span>}</span>{!v.stock && <span className="sr-only"> agotada</span>}
                </label>
              ))}
            </div>
            {ask && <p role="alert" className="mt-3 text-[#a3262f]">Elige {p.variantKind === 'Talla' ? 'tu talla' : p.variantKind === 'Presentación' ? 'una presentación' : `un ${p.variantKind.toLowerCase()}`} para continuar.</p>}
          </fieldset>
        )}
        <p className="mt-4 min-h-6" role="status">
          {!stock ? 'Agotado por ahora. Escríbenos y te avisamos cuando vuelva.'
            : variant ? (variant.stock <= s.lowStock ? <span className="text-alerta">{variant.stock === 1 ? 'Queda la última unidad' : `Quedan ${variant.stock} unidades`}</span> : <span className="text-bien">Disponible</span>) : null}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {stock > 0 && <Qty value={amount} max={max} onChange={setQty} label="Cantidad" />}
          <button type="button" className="btn neu-vino min-h-13 flex-1" disabled={!stock} onClick={add}>{stock ? 'Agregar a la bolsa' : 'Agotado'}</button>
          <button type="button" className="icon-btn neu size-13" aria-pressed={fav} aria-label="Guardar en favoritos" onClick={() => toggleWish(p.id)}><Heart size={21} fill={fav ? 'currentColor' : 'none'} /></button>
        </div>
        <a className="btn neu mt-5 w-full" target="_blank" rel="noopener noreferrer" href={waLink(s.whatsapp, `Hola, quiero información de ${p.name}${p.variantKind && variant ? ` (${variant.name})` : ''}, ref. ${p.ref}.${store.remote ? ` ${location.href}` : ''}`)}><WhatsAppIcon />Preguntar por WhatsApp</a>
        <p className="mt-8 max-w-prose">{p.description}</p>
        <div className="mt-6 divide-y divide-linea border-y border-linea">
          {([['Modo de uso', p.usage], ['Ingredientes', p.ingredients]] as const).filter(([, text]) => p.cosmetic && text.trim()).map(([t, text]) => <Fold key={t} title={t} text={text} />)}
          {([['shipping', 'Envíos'], ['exchanges', 'Cambios'], ['warranty', 'Garantía']] as [PolicyKey, string][]).filter(([k]) => s.policies[k].trim()).map(([k, t]) => (
            <Fold key={k} title={t} text={s.policies[k]} />
          ))}
        </div>
        {p.cosmetic && p.invima && <p className="mt-4 text-sm text-humo">Notificación sanitaria INVIMA: {p.invima}</p>}
      </div>
    </div>
  )
}

const Fold = ({ title, text }: { title: string; text: string }) => <details className="group"><summary className="flex min-h-13 list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">{title}<ChevronDown size={18} className="transition-transform group-open:rotate-180" /></summary><p className="pb-4 break-words whitespace-pre-line text-humo">{text}</p></details>

function Gallery({ product: p }: { product: Product }) {
  const rail = useRef<HTMLDivElement>(null), [at, setAt] = useState(0)
  const images = p.images.length ? p.images : [undefined]
  const go = (i: number) => rail.current?.scrollTo({ left: i * rail.current.clientWidth, behavior: 'smooth' })
  return (
    <div>
      <div ref={rail} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="no-bar flex snap-x snap-mandatory overflow-x-auto rounded-card" tabIndex={images.length > 1 ? 0 : -1} role="group" aria-label={`Fotos de ${p.name}`}>
        {images.map((src, i) => <Photo key={src ?? i} src={src} alt={`${p.name}, foto ${i + 1} de ${images.length}`} eager={i === 0} sizes="(min-width:768px) 50vw, 100vw" className="aspect-3/4 w-full flex-none snap-center" />)}
      </div>
      {images.length > 1 && <div className="mt-4 flex gap-3">{images.map((src, i) => <button key={src ?? i} type="button" onClick={() => go(i)} aria-label={`Ver foto ${i + 1}`} aria-current={at === i} className={`overflow-hidden rounded-xl border-2 ${at === i ? 'border-vino' : 'border-transparent'}`}><Photo src={src} alt="" sizes="70px" className="h-20 w-15" /></button>)}</div>}
    </div>
  )
}
