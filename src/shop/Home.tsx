import { Banknote, MapPin, RefreshCw, Truck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router'
import { useDB } from '../data/hooks.ts'
import type { Product, Settings } from '../data/types.ts'
import { browse, BUDGETS, NO_FILTERS } from '../lib/catalog.ts'
import { discountPct, totalStock } from '../lib/pricing.ts'
import { cop } from '../lib/util.ts'
import { Photo, Scene } from '../ui/ui.tsx'
import { ProductGrid } from './ProductCard.tsx'
import type { PolicyKey, ShopContext } from './ShopLayout.tsx'

const WRAP = 'mx-auto max-w-7xl px-4 sm:px-6'

function Hero() {
  const { settings: s } = useDB()
  return (
    <section className="relative isolate flex flex-col overflow-hidden lg:min-h-[min(56rem,100svh)] lg:justify-center">
      <div className="relative aspect-[1/1.02] w-full lg:absolute lg:inset-0 lg:-z-10 lg:aspect-auto">
        <Scene name="portada" phone eager className="foto-portada absolute inset-0 size-full object-cover object-[50%_100%] lg:object-[72%_70%]" />
        <div className="llama absolute top-[42%] left-[4%] size-[52vw] lg:top-[34%] lg:left-[30%] lg:size-[38vw]" aria-hidden="true" />
        <div className="velo-portada absolute inset-0" />
      </div>
      <div className={`${WRAP} relative -mt-14 w-full pb-12 lg:mt-0 lg:pt-20 lg:pb-24`}>
        <h1 className="max-w-[11ch] text-[clamp(2.9rem,12.6vw,4.4rem)] text-nube lg:text-[clamp(4rem,6.1vw,6.4rem)]">{s.tagline}</h1>
        <p className="mt-4 max-w-md text-lg text-nube/85 lg:max-w-xs lg:text-xl">{s.announcement}</p>
        <div className="mt-7 flex gap-3 lg:max-w-xs lg:flex-col">
          <Link to="/tienda" className="btn neu-vino min-h-13 flex-1 px-4 text-lg whitespace-nowrap lg:min-h-14">Ver la tienda</Link>
          <a href="#presupuesto" className="btn neu min-h-13 flex-1 px-4 text-lg whitespace-nowrap lg:min-h-14">Elegir un regalo</a>
        </div>
      </div>
    </section>
  )
}

/** Lo que la gente pregunta antes de comprar. Sale de Ajustes: si allí cambia, aquí también. */
function Facts({ openPolicy }: { openPolicy: (k: PolicyKey) => void }) {
  const { settings: s } = useDB(), on = s.zones.filter((z) => z.active)
  const local = on.find((z) => z.kind === 'local'), away = on.find((z) => z.kind === 'envio'), pickup = on.find((z) => z.kind === 'recoger')
  const facts = ([
    local && [<Truck />, `Domicilio ${cop(local.price)}`, local.detail, 'shipping'],
    s.payment.cash && [<Banknote />, 'Pagas al recibir', 'En efectivo, Nequi o Bancolombia', 'shipping'],
    away && [<MapPin />, 'Enviamos a otros municipios', away.detail, 'shipping'],
    !away && pickup && [<MapPin />, pickup.name, pickup.detail, 'shipping'],
    s.policies.exchanges.trim() && [<RefreshCw />, 'Cambios sin enredos', 'Mira cómo funcionan', 'exchanges'],
  ] as (false | '' | undefined | [ReactNode, string, string, PolicyKey])[]).filter((x) => !!x)
  return (
    <section aria-label="Entregas, pagos y cambios" className="border-y border-white/8 bg-tinto">
      <ul className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
        {facts.map(([icon, title, text, policy]) => (
          <li key={title} className="border-white/8 not-first:border-l max-lg:odd:border-l-0 max-lg:nth-[n+3]:border-t">
            <button type="button" onClick={() => openPolicy(policy)} className="flex h-full w-full flex-col items-start gap-2.5 px-4 py-5 text-left transition-colors hover:bg-white/4 sm:px-6 lg:flex-row lg:items-center lg:gap-4 lg:py-7 [&>svg]:flex-none [&>svg]:text-vino">
              {icon}<span><span className="block leading-snug font-semibold">{title}</span><span className="block text-sm leading-snug text-humo">{text}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Foto de cada categoría: la que mejor la cuenta de un vistazo, si sigue en la tienda. */
const COVER: Record<string, string> = { regalos: '058', tazas: '100', velas: '055', materas: '053', hogar: '057' }
const SPAN = ['col-span-2 aspect-[5/4] lg:col-span-5 lg:aspect-auto', 'lg:col-span-4', 'lg:col-span-3', 'lg:col-span-3', 'lg:col-span-4', 'col-span-2 aspect-[5/4] lg:col-span-5 lg:aspect-auto']

function Aisles({ open }: { open: Product[] }) {
  const { categories } = useDB(), promo = open.filter((p) => discountPct(p) > 0), top = Math.max(0, ...promo.map((p) => discountPct(p)))
  const tiles = categories.filter((c) => !c.adult).map((c) => {
    const items = open.filter((p) => p.category === c.id)
    return { to: `/tienda?cat=${c.id}`, title: c.name, text: `${items.length} ${items.length === 1 ? 'producto' : 'productos'}`, photo: items.find((p) => p.id === COVER[c.id]) ?? items[0] }
  }).filter((t) => t.photo)
  if (promo.length) tiles.splice(5, 0, { to: '/tienda?promo=1', title: 'Promociones', text: `Hasta ${top}% menos`, photo: promo.find((p) => p.id === '059') ?? promo[0] })
  return (
    <section className={`${WRAP} pt-20 lg:pt-28`} aria-labelledby="pasillos">
      <h2 id="pasillos" className="text-4xl sm:text-5xl lg:text-6xl">¿Qué buscas hoy?</h2>
      <div className="mt-7 grid grid-cols-2 gap-2.5 sm:gap-4 lg:mt-10 lg:auto-rows-[25rem] lg:grid-cols-12">
        {tiles.map((t, i) => (
          <Link key={t.to} to={t.to} className={`asoma velo-abajo group relative isolate aspect-[4/5] overflow-hidden rounded-card bg-capa ${SPAN[i] ?? 'lg:col-span-4 lg:aspect-auto'} ${SPAN[i]?.includes('col-span-2') ? '' : 'lg:aspect-auto'}`}>
            <span className="absolute inset-0 -z-10 transition-transform duration-900 ease-suave group-hover:scale-[1.045]"><Photo src={t.photo!.images[0]} alt="" sizes={i === 0 || i === 5 ? '(min-width:1024px) 42vw, 100vw' : '(min-width:1024px) 33vw, 50vw'} className="asoma-foto size-full object-[50%_62%]" /></span>
            <span className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-5"><span className="block font-display text-2xl leading-tight font-semibold text-nube sm:text-3xl">{t.title}</span><span className="block text-nube/80">{t.text}</span></span>
          </Link>
        ))}
      </div>
    </section>
  )
}

function Budget() {
  const { products, categories } = useDB(), [max, setMax] = useState(BUDGETS[1]!)
  const all = browse({ products, categories, hideSoldOut: true, wish: [] }, { ...NO_FILTERS, max, sort: 'caro' }).list
  // Primero lo que ya viene listo para regalar; luego lo más cercano al presupuesto.
  const list = [...all].sort((a, b) => Number(b.category === 'regalos') - Number(a.category === 'regalos')).slice(0, 4)
  return (
    <section id="presupuesto" className="mt-20 scroll-mt-20 lg:mt-32" aria-labelledby="presupuesto-t">
      <div className="relative isolate overflow-hidden">
        <div className="relative aspect-[5/4] lg:absolute lg:inset-0 lg:-z-10 lg:aspect-auto">
          <Scene name="regalo" className="absolute inset-0 size-full object-cover object-[12%_70%] lg:object-[50%_72%]" />
          <div className="absolute inset-0 bg-linear-to-t from-perla via-perla/10 via-35% to-transparent lg:from-perla/90" />
          <div className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-perla to-transparent" />
          <div className="absolute inset-0 hidden bg-linear-to-l from-tinto/80 via-tinto/35 via-45% to-transparent lg:block" />
        </div>
        <div className={`${WRAP} relative -mt-12 lg:mt-0 lg:flex lg:min-h-[44rem] lg:items-center lg:justify-end`}>
          <div className="lg:w-[46%]">
            <h2 id="presupuesto-t" className="text-4xl text-nube sm:text-5xl lg:text-7xl">Un regalo para cada presupuesto</h2>
            <p className="mt-4 max-w-md text-lg text-nube/85">Dinos cuánto quieres gastar y te mostramos lo que alcanza.</p>
            <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Presupuesto">
              {BUDGETS.map((b) => <button key={b} type="button" aria-pressed={max === b} onClick={() => setMax(b)} className="btn neu frost min-h-16 flex-col gap-0 px-1"><span className="text-sm font-normal opacity-85">Hasta</span><span className="text-lg tabular-nums sm:text-xl">{cop(b)}</span></button>)}
            </div>
          </div>
        </div>
      </div>
      <div className={`${WRAP} mt-8 lg:-mt-6`}>
        <ProductGrid items={list} rail />
        <p className="mt-7"><Link to={`/tienda?hasta=${max}`} className="enlace inline-block py-2">{all.length === 1 ? 'Ver el producto' : `Ver los ${all.length} productos`} de hasta {cop(max)}</Link></p>
      </div>
    </section>
  )
}

function Delivery({ s, openPolicy }: { s: Settings; openPolicy: (k: PolicyKey) => void }) {
  const zones = s.zones.filter((z) => z.active)
  if (!zones.length) return null
  return (
    <section className={`${WRAP} grid gap-8 pt-24 lg:grid-cols-[1fr_1.35fr] lg:gap-16 lg:pt-36`} aria-labelledby="entrega">
      <div>
        <h2 id="entrega" className="text-4xl sm:text-5xl lg:text-6xl">Así te llega</h2>
        <p className="mt-4 max-w-sm text-humo">Haces el pedido aquí y lo confirmamos contigo por WhatsApp.{s.freeShippingFrom > 0 && <> Si tu compra pasa de <b className="font-semibold text-tinta tabular-nums">{cop(s.freeShippingFrom)}</b>, el envío va por nuestra cuenta.</>}</p>
        {s.policies.shipping.trim() && <button type="button" onClick={() => openPolicy('shipping')} className="enlace mt-4 py-2">Leer sobre los envíos</button>}
      </div>
      <ul className="divide-y divide-linea border-y border-linea">
        {zones.map((z) => (
          <li key={z.id} className="asoma flex items-baseline justify-between gap-5 py-5 lg:py-7">
            <span><span className="block font-display text-xl leading-tight font-semibold sm:text-2xl">{z.name}</span><span className="text-humo">{z.kind === 'recoger' && s.address ? [s.address, s.hours].filter(Boolean).join('. ') : z.detail}</span></span>
            <span className="flex-none font-display text-2xl font-semibold tabular-nums sm:text-3xl">{z.price ? cop(z.price) : 'Gratis'}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const IDEAS = ['Un regalo de menos de $50.000', '¿Qué hay en promoción?', '¿Cuánto cuesta el envío?']
const Ask = ({ openChat }: { openChat: (q?: string) => void }) => (
  <section className={`${WRAP} pt-24 lg:pt-36`} aria-labelledby="asistente">
    <div className="rounded-card bg-alta px-5 py-9 sm:p-12 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14 lg:p-16">
      <div><h2 id="asistente" className="text-4xl sm:text-5xl">¿No sabes qué regalar?</h2><p className="mt-4 max-w-md text-lg text-humo">Pregúntale al asistente de la tienda. Conoce los productos, los precios y los envíos.</p></div>
      <div className="mt-7 flex flex-col gap-2.5 lg:mt-0">
        {IDEAS.map((q) => <button key={q} type="button" onClick={() => openChat(q)} className="btn neu min-h-14 justify-start text-left text-[1.05rem]">{q}</button>)}
        <button type="button" onClick={() => openChat()} className="btn neu-vino min-h-14">Escribir otra pregunta</button>
      </div>
    </div>
  </section>
)

export function Home() {
  const { products, categories, settings } = useDB(), { openPolicy, openChat } = useOutletContext<ShopContext>()
  const open = products.filter((p) => p.active && totalStock(p) > 0 && !categories.some((c) => c.adult && c.id === p.category))
  const promo = open.filter((p) => discountPct(p) > 0).slice(0, 4), fresh = open.filter((p) => p.isNew).slice(0, 4)
  return (
    <>
      <Hero />
      <Facts openPolicy={openPolicy} />
      <Aisles open={open} />
      {fresh.length > 0 && <Row title="Recién llegados" to="/tienda?nuevo=1" items={fresh} />}
      <Budget />
      {promo.length > 0 && <Row title="En promoción" to="/tienda?promo=1" items={promo} />}
      <Delivery s={settings} openPolicy={openPolicy} />
      <Ask openChat={openChat} />
    </>
  )
}
const Row = ({ title, to, items }: { title: string; to: string; items: Product[] }) => (
  <section className={`${WRAP} pt-20 lg:pt-32`}>
    <div className="mb-6 flex items-end justify-between gap-4 lg:mb-9"><h2 className="text-4xl sm:text-5xl lg:text-6xl">{title}</h2><Link to={to} className="enlace flex-none py-2">Ver todo</Link></div>
    <ProductGrid items={items} rail />
  </section>
)
