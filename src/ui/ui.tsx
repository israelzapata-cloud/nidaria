import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useImage } from '../data/hooks.ts'
import type { Product, Variant } from '../data/types.ts'
import { fromPrice, listPrice, salePrice } from '../lib/pricing.ts'
import { cop } from '../lib/util.ts'

/** Entrada suave cada vez que cambia `key` (otra página, otra categoría). Solo opacidad y posición, que no recalculan la página. */
export function useEnter<T extends HTMLElement>(key: string, first = true) {
  const ref = useRef<T>(null), seen = useRef(first ? null : key)
  useLayoutEffect(() => {
    if (seen.current === key) return
    seen.current = key
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) ref.current?.animate([{ opacity: 0, translate: '0 0.75rem' }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)' })
  }, [key])
  return ref
}

const EXIT = 220
/** Ventana modal nativa (<dialog>): maneja foco, Escape y lector de pantalla. `side` = cajón lateral (derecha, o izquierda). */
export function Modal({ open, onClose, title, children, footer, side = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; side?: boolean | 'left' }) {
  const ref = useRef<HTMLDialogElement>(null), [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  // El gesto o botón "atrás" cambia de página: la ventana no puede quedarse encima de la nueva.
  const { key } = useLocation(), at = useRef(key)
  useEffect(() => { if (at.current !== key) { at.current = key; if (open) onClose() } }, [key, open, onClose])
  // Al cerrar se conserva lo último que mostraba hasta que termina la salida.
  const now = { title, children, footer }, last = useRef(now)
  useEffect(() => { if (open) last.current = now })
  const view = open ? now : last.current, leaving = shown && !open
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) { if (!d.open) d.showModal(); return }
    if (!shown) return
    const t = setTimeout(() => { d.close(); setShown(false) }, EXIT)
    return () => clearTimeout(t)
  }, [open, shown])
  const shape = side
    ? `h-dvh w-[min(28rem,100vw)] ${side === 'left' ? 'mr-auto panel-left' : 'ml-auto panel-in'}`
    : 'mx-auto mt-auto w-full max-w-xl sm:my-auto max-h-[92dvh] sheet-in rounded-t-3xl sm:rounded-3xl'
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === e.currentTarget) onClose() }} className={`fixed inset-0 h-dvh w-screen open:flex ${leaving ? 'leaving' : ''}`}>
      {shown && <div inert={leaving} className={`flex flex-col overflow-hidden bg-capa shadow-2xl ${shape}`}>
        <header className={`flex items-center justify-between gap-3 px-5 pb-3 ${side ? 'pt-[calc(1rem+var(--arriba))]' : 'pt-4'}`}>
          <h2 className="text-3xl">{view.title}</h2>
          <button type="button" onClick={onClose} className="icon-btn neu" aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{view.children}</div>
        {view.footer && <footer className="border-t border-linea px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{view.footer}</footer>}
      </div>}
    </dialog>
  )
}

/** Las fotos de la tienda vienen en tres tamaños AVIF, con WebP de respaldo. Las subidas desde el panel van tal cual. */
const shot = /^\/productos\/([\w-]+)\.webp$/
export function Photo({ src, alt, sizes = '(min-width: 1024px) 25vw, 50vw', eager = false, className = '', style }: { src: string | undefined; alt: string; sizes?: string | undefined; eager?: boolean | undefined; className?: string; style?: CSSProperties }) {
  const url = useImage(src), name = url && shot.exec(url)?.[1]
  if (!url) return <div style={style} role="img" aria-label={`${alt}, foto pendiente`} className={`grid place-items-center overflow-hidden bg-alta text-center leading-tight text-humo ${/^\d+px$/.test(sizes) ? 'text-[0.6rem]' : 'text-sm'} ${className}`}>Foto pendiente</div>
  const img = <img style={style} src={url} srcSet={name ? `/productos/${name}-s.webp 460w, ${url} 900w` : undefined} sizes={name ? sizes : undefined} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className={`object-cover ${className}`} />
  return name ? <picture className="contents"><source type="image/avif" srcSet={[360, 600, 900].map((w) => `/productos/${name}-${w}.avif ${w}w`).join(', ')} sizes={sizes} />{img}</picture> : img
}

/** Foto panorámica de la portada. Con `phone`, el celular recibe su propia toma. */
export function Scene({ name, phone = false, eager = false, className = '' }: { name: string; phone?: boolean; eager?: boolean; className?: string }) {
  const set = (n: string, widths: number[]) => widths.map((w) => `/escenas/${n}-${w}.avif ${w}w`).join(', ')
  return (
    <picture className="contents">
      {phone && <source media="(max-width: 63.99rem)" type="image/avif" srcSet={set(`${name}-cel`, [600, 900, 1200])} sizes="100vw" />}
      {phone && <source media="(max-width: 63.99rem)" type="image/webp" srcSet={`/escenas/${name}-cel.webp`} />}
      <source type="image/avif" srcSet={set(name, [900, 1400, 2000])} sizes="100vw" />
      <img src={`/escenas/${name}.webp`} alt="" loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" className={className} />
    </picture>
  )
}

/** Con `variant`, el precio de esa opción. Sin ella, el más bajo, con «Desde» si no todas valen lo mismo. */
export function Price({ product, variant, big = false, compact = false }: { product: Product; variant?: Variant | undefined; big?: boolean; compact?: boolean }) {
  const from = fromPrice(product), v = variant ?? from.variant, price = salePrice(product, v), before = listPrice(product, v)
  return (
    <span className={`flex flex-wrap items-baseline gap-x-2 tabular-nums ${big ? 'font-display text-3xl font-semibold' : ''}`}>
      <span className={big ? '' : 'font-semibold'}>{!variant && from.varies ? <span className={big ? 'text-lg font-normal' : 'text-sm font-normal'}>Desde </span> : <span className="sr-only">Precio </span>}{cop(price)}</span>
      {price < before && !compact && <><s className={`text-humo ${big ? 'text-lg' : 'text-sm'}`}><span className="sr-only">Antes </span>{cop(before)}</s></>}
    </span>
  )
}

export function Qty({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  const b = 'grid size-11 place-items-center text-xl disabled:opacity-35'
  return (
    <div className="neu-in inline-flex min-h-12 items-center rounded-[0.85rem]" role="group" aria-label={label}>
      <button type="button" className={b} disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label="Quitar una unidad">−</button>
      <span className="min-w-6 text-center tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={b} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="Agregar una unidad">+</button>
    </div>
  )
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex min-h-12 w-full items-center justify-between gap-4 text-left">
      <span><span className="block font-medium">{label}</span>{hint && <span className="block text-sm text-humo">{hint}</span>}</span>
      <span className={`relative h-8 w-14 flex-none rounded-full transition-colors ${checked ? 'bg-vino' : 'bg-linea'}`}><span className={`absolute top-1 left-1 size-6 rounded-full shadow transition-transform ${checked ? 'translate-x-6 bg-tinto' : 'bg-nube'}`} /></span>
    </button>
  )
}

export const InstagramIcon = () => <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17" cy="7" r=".9" fill="currentColor" stroke="none" /></svg>
export const TikTokIcon = () => <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4v10.5a3.8 3.8 0 1 1-3.8-3.8M14 4c.3 2.600 2 4.400 4.600 4.600" /></svg>
export const WhatsAppIcon = ({ size = 22 }: { size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.200a8.800 8.800 0 0 0-7.600 13.200L3.200 20.800l4.500-1.200A8.800 8.800 0 1 0 12 3.200z" /><path d="M9.200 8c-.4 2.900 3.200 6.500 6.300 6.400l.9-1.400-1.900-1-.9.700c-.8-.4-1.600-1.200-2-2l.7-.9-1-1.800z" fill="currentColor" stroke="none" /></svg>
