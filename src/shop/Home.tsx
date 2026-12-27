import { ArrowRight } from 'lucide-react'
import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useDB } from '../data/hooks.ts'
import type { Product } from '../data/types.ts'
import { discountPct, totalStock } from '../lib/pricing.ts'
import { cop, waLink } from '../lib/util.ts'
import { Photo, WhatsAppIcon } from '../ui/ui.tsx'
import { ProductGrid } from './ProductCard.tsx'
import { useParallax } from './useParallax.ts'

const depth = (d: number, s: number) => ({ '--d': d, '--s': s }) as CSSProperties

function Hero() {
  const { settings: s, products } = useDB(), ref = useParallax<HTMLElement>()
  // Las dos primeras fotos del catálogo. Sin fotos, el recuadro dice «Foto pendiente».
  const [first, second] = products.filter((p) => p.active && p.images[0]).map((p) => p.images[0])
  const frame = 'layer absolute overflow-hidden rounded-2xl border border-champan/50 shadow-[0_30px_60px_-20px_rgb(0_20_20/0.8)]'
  return (
    <section ref={ref} className="sobre-hondo relative isolate flex min-h-[max(38rem,94svh)] items-end overflow-hidden rounded-b-[2.25rem] bg-tinto text-nube lg:items-center">
      <div className="mesh-hondo layer absolute -inset-16 -z-20" style={depth(-14, 0.28)} />
      <svg className="layer absolute -inset-x-10 top-0 -z-10 h-full w-[calc(100%+5rem)] text-champan/45" style={depth(-26, 0.16)} viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
        <path d="M-20 560C150 520 190 700 340 690S560 470 700 520s120 220 300 190 180-200 260-190" /><path d="M620-20c-30 160 60 250 200 230s210 40 230 150 110 120 200 90" /><path d="M-20 140C90 110 150 190 120 280S-10 380-30 360" />
      </svg>
      <Photo src={first} alt="" eager sizes="(min-width:1024px) 20vw, 36vw" className={`${frame} top-[calc(17%+var(--arriba))] left-[7%] aspect-3/4 w-[37vw] max-w-56 lg:top-[44%] lg:left-[47%] lg:w-[17vw] lg:max-w-72`} style={depth(18, -0.1)} />
      <Photo src={second} alt="" eager sizes="(min-width:1024px) 26vw, 46vw" className={`${frame} top-[calc(11%+var(--arriba))] right-[6%] aspect-3/4 w-[46vw] max-w-72 lg:top-[15%] lg:right-[7%] lg:w-[25vw] lg:max-w-sm`} style={depth(34, -0.24)} />
      <div className="relative mx-auto w-full max-w-7xl px-5 pb-10 lg:pb-0">
        <div className="glass-hondo max-w-xl rounded-[1.75rem] p-6 sm:p-9 lg:max-w-[34rem]">
          <h1><img src="/marca/logo.svg" alt="Nidaria" width="874" height="200" className="h-auto w-52 sm:w-72" /></h1>
          <p className="mt-4 font-display text-2xl sm:text-3xl">{s.tagline}</p>
          <p className="mt-2 text-nube/85">{s.announcement}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/tienda" className="btn neu-vino flex-1 px-4 whitespace-nowrap">Ver la colección</Link>
            <Link to="/tienda?promo=1" className="btn neu flex-1 px-4">Promociones</Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function Bento({ products }: { products: Product[] }) {
  const { settings: s, categories } = useDB()
  const by = (f: (p: Product) => boolean) => products.filter((p) => p.active && f(p))
  const fresh = by((p) => p.isNew), promo = by((p) => discountPct(p) > 0)
  const top = Math.max(0, ...promo.map((p) => discountPct(p)))
  const cat = (id: string) => ({ name: categories.find((c) => c.id === id)?.name ?? id, items: by((p) => p.category === id) })
  const mugs = cat('tazas'), candles = cat('velas'), gifts = cat('regalos')
  const n = (k: number) => `${k} ${k === 1 ? 'producto' : 'productos'}`
  return (
    <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-5" aria-labelledby="bento">
      <h2 id="bento" className="px-1 text-4xl sm:text-5xl">Encuentra lo tuyo</h2>
      {/* Seis tarjetas y seis tamaños distintos, tanto en celular como en computador. */}
      <div className="mt-8 grid auto-rows-[4.8rem] grid-cols-6 gap-3 sm:gap-4 lg:auto-rows-[5.5rem] lg:grid-cols-12">
        <Tile to="/tienda?nuevo=1" className="col-span-6 row-span-4 lg:row-span-5" photo={fresh.at(-1)} title="Lo más nuevo" text={n(fresh.length)} big />
        <Tile to="/tienda?promo=1" className="col-span-3 row-span-5" photo={promo[0]} title="Promociones" text={promo.length ? `Hasta ${top}% menos` : 'Pronto habrá más'} accent />
        <Tile to="/tienda?cat=tazas" className="col-span-3 row-span-3" photo={mugs.items[1] ?? mugs.items[0]} title={mugs.name} text={n(mugs.items.length)} />
        <Tile to="/tienda?cat=velas" className="col-span-3 row-span-2" photo={candles.items[0]} title={candles.name} text={n(candles.items.length)} />
        <Tile to="/tienda?cat=regalos" className="col-span-6 row-span-3 lg:col-span-7 lg:row-span-2" photo={gifts.items[0]} title={gifts.name} text={n(gifts.items.length)} wide />
        <a href={waLink(s.whatsapp, 'Hola, necesito ayuda para elegir un producto.')} target="_blank" rel="noopener noreferrer" className="glass group col-span-6 row-span-2 flex lg:col-span-5 flex-col justify-between rounded-card p-5 sm:p-6">
          <span className="flex items-start justify-between gap-3"><span className="font-display text-2xl sm:text-3xl">¿Dudas para elegir?</span><span className="icon-btn neu"><WhatsAppIcon /></span></span>
          <span className="text-humo">Escríbenos por WhatsApp. {s.freeShippingFrom > 0 && <>Envío gratis desde <b className="font-medium text-tinta tabular-nums">{cop(s.freeShippingFrom)}</b>.</>}</span>
        </a>
      </div>
    </section>
  )
}

function Tile({ to, title, text, photo, className = '', big, wide, accent }: { to: string; title: string; text: ReactNode; photo: Product | undefined; className?: string; big?: boolean; wide?: boolean; accent?: boolean }) {
  return (
    <Link to={to} className={`glass group relative flex overflow-hidden rounded-card p-2.5 ${wide ? 'flex-row-reverse' : 'flex-col'} ${className}`}>
      <span className={`relative min-h-0 overflow-hidden rounded-2xl ${wide ? 'w-1/2' : 'flex-1'}`}>
        <Photo src={photo?.images[0]} alt="" sizes={big ? '(min-width:1024px) 50vw, 100vw' : '(min-width:1024px) 25vw, 50vw'} className="absolute inset-0 size-full object-[50%_76%] transition-transform duration-700 ease-suave group-hover:scale-105" />
      </span>
      <span className={`flex gap-2 ${wide ? 'w-1/2 flex-col justify-between p-3' : 'items-end justify-between px-2 pt-2.5 pb-1'}`}>
        <span className="min-w-0">
          <span className={`block font-display leading-tight ${big || wide ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'}`}>{title}</span>
          <span className={`block text-sm ${accent ? 'font-medium text-vino' : 'text-humo'}`}>{text}</span>
        </span>
        {(big || wide) && <span className="icon-btn neu"><ArrowRight size={19} /></span>}
      </span>
    </Link>
  )
}

export function Home() {
  const { products, categories } = useDB()
  const adult = useMemo(() => new Set(categories.filter((c) => c.adult).map((c) => c.id)), [categories])
  const open = products.filter((p) => p.active && !adult.has(p.category) && totalStock(p) > 0)
  const promo = open.filter((p) => discountPct(p) > 0).slice(0, 8), fresh = open.filter((p) => p.isNew).slice(0, 8)
  return (
    <>
      <Hero />
      <Bento products={products.filter((p) => !adult.has(p.category))} />
      {promo.length > 0 && <Row title="En promoción" to="/tienda?promo=1" items={promo} />}
      {fresh.length > 0 && <Row title="Recién llegados" to="/tienda?nuevo=1" items={fresh} />}
    </>
  )
}
const Row = ({ title, to, items }: { title: string; to: string; items: Product[] }) => (
  <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-5">
    <div className="mb-7 flex items-end justify-between gap-4 px-1"><h2 className="text-4xl">{title}</h2><Link to={to} className="btn neu flex-none">Ver todo</Link></div>
    <ProductGrid items={items} />
  </section>
)
