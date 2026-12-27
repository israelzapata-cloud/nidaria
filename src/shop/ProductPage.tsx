import { Banknote, ChevronDown, Heart, RefreshCw, Truck } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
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
  const cat = categories.find((c) => c.id === p.category), adult = categories.filter((c) => c.adult).map((c) => c.id)
  // Primero lo de la misma categoría; si no alcanza para llenar la fila, se completa con lo demás de la tienda.
  const others = products.filter((x) => x.active && x.id !== p.id && totalStock(x) > 0 && (x.category === p.category || !adult.includes(x.category)))
  const related = [...others.filter((x) => x.category === p.category), ...others.filter((x) => x.category !== p.category)].slice(0, 4)
  return (
    <AdultGate needed={!!cat?.adult}>
      <div className="mx-auto max-w-7xl sm:px-6 lg:pt-6">
        <Detail key={p.id} product={p} category={cat?.name ?? ''} />
        {related.length > 0 && <section className="px-4 pt-20 sm:px-0 lg:pt-28"><h2 className="mb-7 text-4xl lg:text-5xl">También te puede gustar</h2><ProductGrid items={related} rail /></section>}
      </div>
    </AdultGate>
  )
}

function Detail({ product: p, category }: { product: Product; category: string }) {
  const { settings: s } = useDB(), { openCart, openPolicy } = useOutletContext<ShopContext>()
  const fav = useWish().includes(p.id), stock = totalStock(p), { varies } = fromPrice(p)
  const [picked, setPicked] = useState<string | null>(null), [qty, setQty] = useState(1), [ask, setAsk] = useState(false)
  const options = useRef<HTMLFieldSetElement>(null), buy = useRef<HTMLDivElement>(null), bar = useBuyBar(buy, stock > 0)
  const variant = p.variantKind ? p.variants.find((v) => v.id === picked) : p.variants[0]
  const pct = discountPct(p, variant), max = variant?.stock ?? 1, amount = Math.min(qty, Math.max(1, max))
  const add = () => {
    if (!variant) { setAsk(true); options.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return }
    const next = cartQty(p.id, variant.id) + amount
    if (next > variant.stock) { toast(`Ya tienes en la bolsa todas las unidades disponibles (${variant.stock})`, true); return }
    setCartQty(p.id, variant.id, next)
    openCart()
  }
  const local = s.zones.find((z) => z.active && z.kind === 'local')
  const facts = ([
    local && [<Truck size={20} />, `${local.name}, ${local.price ? cop(local.price) : 'gratis'}`, 'shipping'],
    s.payment.cash && [<Banknote size={20} />, 'Puedes pagar al recibir', 'shipping'],
    s.policies.exchanges.trim() && [<RefreshCw size={20} />, 'Cómo son los cambios', 'exchanges'],
  ] as (false | '' | undefined | [ReactNode, string, PolicyKey])[]).filter((x) => !!x)
  return (
    <div className="grid gap-7 md:grid-cols-[1.08fr_1fr] md:gap-10 lg:gap-16">
      <Gallery product={p} />
      <div className="px-4 sm:px-0 md:pt-2 lg:pt-8">
        <nav aria-label="Ruta" className="text-humo"><Link to="/tienda" className="inline-block py-1.5 hover:text-tinta">Tienda</Link>{category && <> / <Link to={`/tienda?cat=${p.category}`} className="inline-block py-1.5 hover:text-tinta">{category}</Link></>}</nav>
        <h1 className="mt-1 text-[2.6rem] sm:text-5xl lg:text-6xl">{p.name}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-3"><Price product={p} variant={variant} big />{pct > 0 && <span className="rounded-lg bg-coral px-2.5 py-1 text-sm font-semibold text-tinto tabular-nums">−{pct}%</span>}</div>
        <p className="mt-5 max-w-prose text-lg text-tinta/90">{p.description}</p>

        {p.variantKind && (
          <fieldset ref={options} className="mt-7">
            <legend className="label">{p.variantKind}</legend>
            <div className="flex flex-wrap gap-2.5">
              {p.variants.map((v) => (
                <label key={v.id} className={`neu relative grid min-h-12 min-w-14 place-items-center rounded-[0.85rem] px-4 font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-vino ${v.stock ? 'cursor-pointer' : 'line-through opacity-45'}`}>
                  <input type="radio" name="variante" className="sr-only" disabled={!v.stock} checked={picked === v.id} onChange={() => { setPicked(v.id); setQty(1); setAsk(false) }} /><span className="py-1.5 text-center leading-tight">{v.name}{varies && <span className="block text-sm font-normal text-humo tabular-nums">{cop(salePrice(p, v))}</span>}</span>{!v.stock && <span className="sr-only"> agotada</span>}
                </label>
              ))}
            </div>
            {ask && <p role="alert" className="mt-3 text-error">Elige {p.variantKind === 'Talla' ? 'tu talla' : p.variantKind === 'Presentación' ? 'una presentación' : `un ${p.variantKind.toLowerCase()}`} para continuar.</p>}
          </fieldset>
        )}
        <p className="mt-4 min-h-6" role="status">
          {!stock ? 'Agotado por ahora. Escríbenos y te avisamos cuando vuelva.'
            : variant ? (variant.stock <= s.lowStock ? <span className="text-alerta">{variant.stock === 1 ? 'Queda la última unidad' : `Quedan ${variant.stock} unidades`}</span> : <span className="text-bien">Disponible</span>) : null}
        </p>
        <div ref={buy} className="mt-3 flex flex-wrap items-center gap-3">
          {stock > 0 && <Qty value={amount} max={max} onChange={setQty} label="Cantidad" />}
          <button type="button" className="btn neu-vino min-h-14 flex-1 text-lg" disabled={!stock} onClick={add}>{stock ? 'Agregar a la bolsa' : 'Agotado'}</button>
          <button type="button" className={`icon-btn neu size-14 ${fav ? 'text-vino!' : ''}`} aria-label={fav ? 'Quitar de favoritos' : 'Guardar en favoritos'} onClick={() => toggleWish(p.id)}><Heart size={22} fill={fav ? 'currentColor' : 'none'} /></button>
        </div>
        <a className="btn neu mt-3 w-full" target="_blank" rel="noopener noreferrer" href={waLink(s.whatsapp, `Hola, quiero información de ${p.name}${p.variantKind && variant ? ` (${variant.name})` : ''}, ref. ${p.ref}.${store.remote ? ` ${location.href}` : ''}`)}><WhatsAppIcon />Preguntar por WhatsApp</a>
        {facts.length > 0 && <ul className="mt-7 space-y-1">{facts.map(([icon, text, policy]) => <li key={text}><button type="button" onClick={() => openPolicy(policy)} className="flex min-h-11 items-center gap-3 text-left hover:text-vino [&>svg]:flex-none [&>svg]:text-vino">{icon}{text}</button></li>)}</ul>}
        <div className="mt-6 divide-y divide-linea border-y border-linea">
          {([['Modo de uso', p.usage], ['Ingredientes', p.ingredients]] as const).filter(([, text]) => p.cosmetic && text.trim()).map(([t, text]) => <Fold key={t} title={t} text={text} />)}
          {([['shipping', 'Envíos'], ['exchanges', 'Cambios'], ['warranty', 'Garantía']] as [PolicyKey, string][]).filter(([k]) => s.policies[k].trim()).map(([k, t]) => <Fold key={k} title={t} text={s.policies[k]} />)}
        </div>
        <p className="mt-4 text-sm text-humo">Referencia {p.ref}{p.cosmetic && p.invima && `. Notificación sanitaria INVIMA: ${p.invima}`}</p>
      </div>

      {/* Celular: el precio y el botón siguen a mano cuando los de arriba salen de la pantalla. */}
      {bar && (
        <div className="sheet-in glass frost fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-x-0 border-b-0 px-4 pt-3 pb-[max(0.75rem,var(--abajo))] md:hidden">
          <Photo src={p.images[0]} alt="" sizes="48px" className="h-14 w-11 flex-none rounded-lg" />
          <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-sm text-humo">{p.name}{p.variantKind && variant ? `, ${variant.name}` : ''}</span><Price product={p} variant={variant} /></span>
          <button type="button" className="btn neu-vino flex-none px-5" onClick={add}>{variant ? 'Agregar' : 'Elegir'}</button>
        </div>
      )}
    </div>
  )
}

/** ¿Ya pasó de largo el botón de compra? Mientras la barra está a la vista, los botones flotantes le hacen lugar. */
function useBuyBar(ref: React.RefObject<HTMLElement | null>, on: boolean) {
  const [past, setPast] = useState(false)
  useEffect(() => {
    if (!ref.current || !on) return
    // El margen de abajo cuenta como «a la vista»: así avisa aunque un deslizamiento rápido se salte el botón entero.
    const io = new IntersectionObserver(([e]) => setPast(!e!.isIntersecting), { rootMargin: '0px 0px 6000px 0px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [ref, on])
  useEffect(() => {
    if (!past || !matchMedia('(max-width: 47.99rem)').matches) return
    document.documentElement.style.setProperty('--barra', '5rem')
    return () => { document.documentElement.style.removeProperty('--barra') }
  }, [past])
  return past && on
}

const Fold = ({ title, text }: { title: string; text: string }) => <details className="pliegue group"><summary className="flex min-h-14 list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">{title}<ChevronDown size={18} className="text-humo transition-transform duration-300 group-open:rotate-180" /></summary><p className="pb-5 break-words whitespace-pre-line text-humo">{text}</p></details>

function Gallery({ product: p }: { product: Product }) {
  const rail = useRef<HTMLDivElement>(null), [at, setAt] = useState(0)
  const images = p.images.length ? p.images : [undefined]
  const go = (i: number) => rail.current?.scrollTo({ left: i * rail.current.clientWidth, behavior: 'smooth' })
  return (
    <div className="relative md:sticky md:top-24 md:self-start">
      <div ref={rail} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="no-bar flex snap-x snap-mandatory overflow-x-auto sm:rounded-card" tabIndex={images.length > 1 ? 0 : -1} role="group" aria-label={`Fotos de ${p.name}`}>
        {images.map((src, i) => <Photo key={src ?? i} src={src} alt={`${p.name}, foto ${i + 1} de ${images.length}`} eager={i === 0} sizes="(min-width:1280px) 620px, (min-width:768px) 50vw, 100vw" className="aspect-4/5 w-full flex-none snap-center md:aspect-3/4" />)}
      </div>
      {images.length > 1 && <div className="absolute right-3 bottom-3 flex gap-2">{images.map((src, i) => <button key={src ?? i} type="button" onClick={() => go(i)} aria-label={`Ver foto ${i + 1}`} aria-current={at === i} className={`overflow-hidden rounded-xl border-2 transition-colors ${at === i ? 'border-vino' : 'border-nube/35'}`}><Photo src={src} alt="" sizes="60px" className="h-16 w-12" /></button>)}</div>}
    </div>
  )
}
