import { Heart } from 'lucide-react'
import { Link } from 'react-router'
import type { Product } from '../data/types.ts'
import { discountPct, totalStock } from '../lib/pricing.ts'
import { Photo, Price } from '../ui/ui.tsx'
import { toggleWish, useWish } from './cart.ts'

export function ProductCard({ product: p, eager }: { product: Product; eager?: boolean }) {
  const stock = totalStock(p), pct = discountPct(p), fav = useWish().includes(p.id)
  return (
    <article className="group relative">
      <Link to={`/producto/${p.id}`} className="block rounded-card">
        <div className="relative overflow-hidden rounded-card bg-linea/50">
          <Photo src={p.images[0]} alt="" eager={eager} className={`aspect-3/4 w-full transition-transform duration-700 ease-suave group-hover:scale-[1.03] ${stock ? '' : 'opacity-55 grayscale'}`} />
          {!stock ? <span className="absolute bottom-3 left-3 rounded-full bg-tinta px-3 py-1 text-sm text-nube">Agotado</span>
            : pct > 0 ? <span className="absolute bottom-3 left-3 rounded-full bg-vino px-3 py-1 text-sm font-medium text-nube tabular-nums">−{pct}%</span> : null}
        </div>
        <h3 className="mt-3 px-1 leading-snug">{p.name}</h3>
        <div className="px-1"><Price product={p} />{stock > 0 && stock <= 3 && <p className="text-sm text-alerta">{stock === 1 ? 'Última unidad' : `Últimas ${stock} unidades`}</p>}</div>
      </Link>
      <button type="button" onClick={() => toggleWish(p.id)} aria-pressed={fav} aria-label={`Guardar ${p.name} en favoritos`} className="absolute top-2 right-2 grid size-11 place-items-center rounded-full bg-nube/85 text-vino"><Heart size={19} fill={fav ? 'currentColor' : 'none'} /></button>
    </article>
  )
}
export const ProductGrid = ({ items, eager = 0 }: { items: Product[]; eager?: number }) => (
  <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">{items.map((p, i) => <ProductCard key={p.id} product={p} eager={i < eager} />)}</div>
)
