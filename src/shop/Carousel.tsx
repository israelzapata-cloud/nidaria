import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { totalStock } from '../lib/pricing.ts'
import { Price } from '../ui/ui.tsx'

/**
 * Portada: cada categoría llena la pantalla con su color, con su nombre gigante detrás de un producto.
 * Medidas en `--u`, la unidad del dibujo (1440 × 900 en computador). Adornos: [recorte, x, y, ancho, giro, lejos], desde el centro. Los de lejos usan la foto ya desenfocada.
 */
type Extra = [name: string, x: number, y: number, w: number, turn: number, far?: true]
interface Look { product: string; color: string; size: [w: number, h: number]; tall: number; /** Ancho de la palabra, en veces el tamaño de su letra. */ word: number; extras: Extra[] }
export const LOOKS: Record<string, Look> = {
  regalos: { product: '059', color: '#2c6b55', size: [852, 688], tall: 405, word: 3.92, extras: [['f-galleta', -400, 55, 128, 0], ['f-mono', 385, -205, 170, 8], ['f-galleta2', 420, 130, 104, 10], ['f-galleta', -715, -150, 230, 30, true]] },
  tazas: { product: '100', color: '#a35c1e', size: [790, 717], tall: 425, word: 2.83, extras: [['f-cafe', -390, -170, 120, 0], ['f-galleta2', -400, 70, 138, -6], ['f-cafe', 405, 95, 108, 70], ['f-galleta', 640, -230, 220, 0, true]] },
  velas: { product: '099', color: '#6b5ca0', size: [726, 916], tall: 480, word: 2.7, extras: [['f-lavanda', -375, 20, 170, -14], ['f-lavanda2', 370, -70, 180, 10], ['f-lavanda', 640, 120, 290, 40, true]] },
  materas: { product: '053', color: '#b04a32', size: [540, 1144], tall: 610, word: 4.1, extras: [['f-suculenta', -355, 75, 150, 0], ['f-hoja', 350, -165, 175, 0], ['f-suculenta', 370, 175, 96, 40], ['f-hoja', -640, -200, 310, 150, true]] },
  hogar: { product: '057', color: '#2a6585', size: [560, 1124], tall: 620, word: 2.85, extras: [['f-corcho', -370, 75, 142, -8], ['f-flor', -360, -185, 150, -20], ['f-hoja2', 355, -20, 118, 24], ['f-flor', 640, 140, 290, 60, true]] },
}

/** Producto sin fondo. `small` baja la versión liviana. */
export const Cutout = ({ name, size, small, eager, className, style }: { name: string; size?: [number, number]; small?: boolean; eager?: boolean; className?: string; style?: CSSProperties }) => {
  const one = name.startsWith('f-')
  const src = (ext: string) => one ? `/recortes/${name}.${ext}` : undefined, set = (ext: string) => one ? undefined : small ? `/recortes/${name}-m.${ext}` : `/recortes/${name}.${ext}`
  return (
    <picture className="contents">
      {!one && !small && <source media="(max-width: 63.99rem)" type="image/avif" srcSet={`/recortes/${name}-m.avif`} />}
      <source type="image/avif" srcSet={src('avif') ?? set('avif')} />
      <img src={src('webp') ?? set('webp')} alt="" width={size?.[0]} height={size?.[1]} draggable={false} decoding={eager ? 'sync' : 'async'} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager && !one ? 'high' : undefined} className={className} style={style} />
    </picture>
  )
}

const EVERY = 5200
export function Carousel() {
  const { settings: s, categories, products } = useDB()
  const slides = categories.flatMap((c) => {
    const look = LOOKS[c.id], p = look && products.find((x) => x.id === look.product && x.active && totalStock(x) > 0)
    return look && p ? [{ id: c.id, name: c.name, look, p }] : []
  })
  const n = slides.length, box = useRef<HTMLElement>(null), from = useRef<{ x: number; y: number } | null>(null)
  const [{ at, prev, dir }, set] = useState({ at: 0, prev: -1, dir: 1 })
  const [all, setAll] = useState(false), [auto, setAuto] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const go = (to: number, d = 1) => set((v) => (to === v.at ? v : { at: to, prev: v.at, dir: d }))
  const pick = (to: number, d: number) => { setAuto(false); setAll(true); go((to + n) % n, d) }

  // Primero carga solo lo que se ve; las demás fotos llegan después.
  useEffect(() => { const t = setTimeout(() => setAll(true), 1400); return () => clearTimeout(t) }, [])
  useEffect(() => {
    if (!auto || n < 2) return
    const t = setInterval(() => { if (!document.hidden && scrollY < innerHeight * 0.6) set((v) => ({ at: (v.at + 1) % n, prev: v.at, dir: 1 })) }, EVERY)
    return () => clearInterval(t)
  }, [auto, n])
  // Con ratón, las capas se mueven un poco y dan profundidad.
  useEffect(() => {
    const el = box.current
    if (!el || !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0
    const loop = () => {
      x += (tx - x) * 0.12; y += (ty - y) * 0.12
      el.style.setProperty('--mx', x.toFixed(4)); el.style.setProperty('--my', y.toFixed(4))
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(loop) : 0
    }
    const move = (e: PointerEvent) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; raf ||= requestAnimationFrame(loop) }
    el.addEventListener('pointermove', move)
    return () => { el.removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [])

  const now = slides[at]
  return (
    <section ref={box} aria-roledescription="carrusel" aria-label="Productos de la tienda" className="carrusel" style={{ '--c': now?.look.color ?? LOOKS['regalos']!.color, '--d': dir } as CSSProperties}
      onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY } }}
      onPointerUp={(e) => { const f = from.current, dx = f ? e.clientX - f.x : 0; from.current = null; if (f && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - f.y)) pick(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1) }}>
      {slides.map(({ id, name, look }, i) => (i === at || i === prev || all) && (
        <div key={id} aria-hidden="true" data-estado={i === at ? (prev < 0 ? 'primera' : 'entra') : i === prev ? 'sale' : 'espera'} className="lamina" style={{ background: look.color, '--em': look.word } as CSSProperties}>
          <div className="capa capa-palabra"><span className="palabra">{name}</span></div>
          <div className="capa capa-producto"><span className="sombra" style={{ width: `calc(${look.tall * look.size[0] / look.size[1] * 1.1} * var(--k) * var(--u))` }} /><Cutout name={id} size={look.size} eager className="producto" style={{ height: `calc(${look.tall} * var(--k) * var(--u))` }} /></div>
          <div className="capa capa-adornos">{look.extras.map(([f, x, y, w, turn, far], k) => <span key={k} className={`adorno ${far ? 'adorno-lejos' : ''}`} style={{ left: `calc(50% + ${x} * var(--ax) * var(--u))`, top: `calc(var(--cy) + (${y} + var(--ay)) * var(--u))`, width: `calc(${w} * var(--u))`, rotate: `${turn}deg`, animationDelay: `${-k * 1.3}s` }}><Cutout name={far ? `${f}-lejos` : f} eager className="h-auto w-full" /></span>)}</div>
        </div>
      ))}

      <div className="carrusel-texto">
        <div className="max-w-sm">
          <h1 className="text-[clamp(1.85rem,7.8vw,2.3rem)] text-nube lg:max-w-[12ch] lg:text-[clamp(2.1rem,2.9vw,2.9rem)]">{s.tagline}</h1>
          <p className="aviso mt-2 text-nube lg:mt-3 lg:text-lg">{s.announcement}</p>
          <div className="mt-4 flex gap-2.5 lg:mt-5">
            <Link to="/tienda" className="btn neu-vino flex-1 px-4 whitespace-nowrap lg:flex-none lg:px-6">Ver la tienda</Link>
            <a href="#presupuesto" className="btn flex-1 border border-nube/60 px-4 whitespace-nowrap text-nube transition-colors hover:bg-nube/12 lg:flex-none lg:px-6">Elegir un regalo</a>
          </div>
        </div>
        {now && <Link key={now.id} to={`/producto/${now.p.id}`} className="ficha group text-nube">
          <span className="block font-display text-xl leading-tight font-semibold lg:text-3xl">{now.p.name}</span>
          <span className="[&_*]:text-nube! lg:mt-1 lg:block lg:text-xl lg:[&>*]:justify-end"><Price product={now.p} /></span>
          <span className="enlace mt-2 hidden decoration-nube! group-hover:text-nube lg:inline-block">Ver producto</span>
        </Link>}
      </div>

      {n > 1 && <div className="carrusel-control" role="group" aria-label="Elegir categoría">
        <button type="button" className="icon-btn hidden hover:bg-nube/15 lg:inline-grid" aria-label="Anterior" onClick={() => pick(at - 1, -1)}><ChevronLeft /></button>
        {slides.map((x, i) => <button key={x.id} type="button" aria-pressed={i === at} onClick={() => pick(i, i > at ? 1 : -1)} className="pestana">{x.name}</button>)}
        <button type="button" className="icon-btn hidden hover:bg-nube/15 lg:inline-grid" aria-label="Siguiente" onClick={() => pick(at + 1, 1)}><ChevronRight /></button>
        <button type="button" className="icon-btn hover:bg-nube/15" aria-label={auto ? 'Pausar el carrusel' : 'Mover el carrusel solo'} onClick={() => setAuto(!auto)}>{auto ? <Pause size={18} /> : <Play size={18} />}</button>
      </div>}
    </section>
  )
}
