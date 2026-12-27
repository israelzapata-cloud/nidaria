import { Heart } from 'lucide-react'
import { Link } from 'react-router'
import type { Product } from '../data/types.ts'
import { discountPct, totalStock } from '../lib/pricing.ts'
import { Photo, Price } from '../ui/ui.tsx'
import { toggleWish, useWish } from './cart.ts'

export function ProductCard({ product: p, eager, sizes }: { product: Product; eager?: boolean; sizes?: string }) {
  const stock = totalStock(p), pct = discountPct(p), fav = useWish().includes(p.id), second = p.images[1]
  return (
    <article className="group relative">
      <Link to={`/producto/${p.id}`} className="block rounded-card">
        <div className="relative isolate overflow-hidden rounded-card bg-capa">
          <Photo src={p.images[0]} alt="" eager={eager} sizes={sizes} className={`aspect-3/4 w-full transition-transform duration-900 ease-suave group-hover:scale-[1.04] ${stock ? '' : 'opacity-45 grayscale'}`} />
          {/* Con ratón, la segunda foto aparece al pasar por encima. En el celular no se descarga. */}
          {second && stock > 0 && <Photo src={second} alt="" sizes={sizes} className="absolute inset-0 size-full opacity-0 transition-opacity duration-500 pointer-coarse:hidden group-hover:opacity-100" />}
          {!stock ? <span className="absolute bottom-3 left-3 rounded-lg bg-tinto/85 px-2.5 py-1 text-sm text-nube">Agotado</span>
            : pct > 0 ? <span className="absolute bottom-3 left-3 rounded-lg bg-coral px-2.5 py-1 text-sm font-semibold text-tinto tabular-nums">−{pct}%</span> : null}
        </div>
        <h3 className="mt-3 leading-snug font-medium sm:text-lg">{p.name}</h3>
        <Price product={p} />{stock > 0 && stock <= 3 && <p className="text-sm text-alerta">{stock === 1 ? 'Última unidad' : `Últimas ${stock} unidades`}</p>}
      </Link>
      <button type="button" onClick={() => toggleWish(p.id)} aria-pressed={fav} aria-label={`Guardar ${p.name} en favoritos`} className={`absolute top-2 right-2 z-10 grid size-11 place-items-center rounded-[0.85rem] bg-tinto/55 transition-colors hover:bg-tinto/80 ${fav ? 'text-vino' : 'text-nube'}`}><Heart size={19} fill={fav ? 'currentColor' : 'none'} /></button>
    </article>
  )
}
/** `rail`: en el celular va en una fila que se desliza con el dedo; en computador, cuatro columnas. */
export const ProductGrid = ({ items, eager = 0, rail = false }: { items: Product[]; eager?: number; rail?: boolean }) => (
  <div className={rail
    ? 'no-bar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 *:w-[62%] *:flex-none *:snap-start sm:-mx-6 sm:scroll-px-6 sm:px-6 sm:*:w-[36%] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0 lg:*:w-auto'
    : 'grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4'}>{items.map((p, i) => <ProductCard key={p.id} product={p} eager={i < eager} sizes={rail ? '(min-width:1024px) 23vw, (min-width:640px) 36vw, 62vw' : '(min-width:1024px) 23vw, (min-width:768px) 31vw, 46vw'} />)}</div>
)
