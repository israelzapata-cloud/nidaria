import { Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { suggest } from '../lib/catalog.ts'
import { freeShippingLeft } from '../lib/pricing.ts'
import { cop } from '../lib/util.ts'
import { Modal, Photo, Price, Qty } from '../ui/ui.tsx'
import { setCartQty, useCart } from './cart.ts'

export function FreeShipping({ subtotal }: { subtotal: number }) {
  const { settings: s } = useDB(), left = freeShippingLeft(subtotal, s)
  if (left === null) return null
  return (
    <div>
      <p className="text-sm">{left > 0 ? <>Te faltan <b className="font-semibold tabular-nums">{cop(left)}</b> para el envío gratis</> : 'Tu envío va gratis'}</p>
      <div className="neu-in mt-2 h-2 overflow-hidden rounded-full"><div className="h-full origin-left rounded-full bg-vino transition-transform duration-500 ease-suave" style={{ transform: `scaleX(${Math.min(1, subtotal / s.freeShippingFrom)})` }} /></div>
    </div>
  )
}

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { products, categories } = useDB(), { lines, subtotal, blocked } = useCart(), navigate = useNavigate()
  const go = (to: string) => { onClose(); navigate(to) }
  const ideas = open ? suggest(products, categories, lines.map((l) => l.product.id)) : []
  return (
    <Modal open={open} onClose={onClose} title="Tu bolsa" side footer={lines.length > 0 && (
      <div className="space-y-4">
        <FreeShipping subtotal={subtotal} />
        <p className="flex items-baseline justify-between"><span>Subtotal</span><b className="font-display text-2xl font-semibold tabular-nums">{cop(subtotal)}</b></p>
        {blocked && <p className="text-sm text-error">Ajusta las cantidades marcadas para continuar.</p>}
        <button type="button" className="btn neu-vino min-h-14 w-full text-lg" disabled={blocked} onClick={() => go('/checkout')}>Hacer mi pedido</button>
      </div>
    )}>
      {!lines.length ? (
        <div className="py-10"><p className="text-xl">Tu bolsa está vacía.</p><p className="mt-1 text-humo">Lo que agregues queda guardado aquí.</p><button type="button" className="btn neu-vino mt-6 w-full" onClick={() => go('/tienda')}>Ver la tienda</button></div>
      ) : (
        <ul className="divide-y divide-linea">
          {lines.map(({ product: p, variant: v, qty, price, short }) => (
            <li key={v.id} className="flex gap-4 py-4 first:pt-1">
              <Photo src={p.images[0]} alt={p.name} sizes="90px" className="h-28 w-21 flex-none rounded-xl" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <p className="leading-snug font-medium">{p.name}</p>
                  <button type="button" className="-mt-2 -mr-2 grid size-11 flex-none place-items-center text-humo hover:text-tinta" onClick={() => setCartQty(p.id, v.id, 0)} aria-label={`Quitar ${p.name}`}><Trash2 size={18} /></button>
                </div>
                {p.variantKind && <p className="text-sm text-humo">{p.variantKind}: {v.name}</p>}
                {short && <p className="text-sm text-error">{v.stock ? `Solo quedan ${v.stock}` : 'Se agotó. Quítalo para continuar'}</p>}
                <div className="mt-auto flex items-center justify-between pt-2">
                  <Qty value={qty} max={v.stock} onChange={(n) => setCartQty(p.id, v.id, n)} label={`Cantidad de ${p.name}`} />
                  <span className="font-medium tabular-nums">{cop(price * qty)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {ideas.length > 0 && (
        <section className="mt-3 border-t border-linea pt-5">
          <h3 className="font-display text-xl font-semibold">{lines.length ? 'Va bien con tu pedido' : 'Para empezar'}</h3>
          <ul className="mt-3 grid grid-cols-3 gap-2.5">
            {ideas.map((p) => <li key={p.id}><button type="button" onClick={() => go(`/producto/${p.id}`)} className="group block w-full text-left"><Photo src={p.images[0]} alt="" sizes="130px" className="aspect-4/5 w-full rounded-xl transition-opacity group-hover:opacity-85" /><span className="mt-1.5 line-clamp-2 block text-sm leading-tight">{p.name}</span><span className="text-sm"><Price product={p} compact /></span></button></li>)}
          </ul>
        </section>
      )}
    </Modal>
  )
}
