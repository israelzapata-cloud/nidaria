import { Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { freeShippingLeft } from '../lib/pricing.ts'
import { cop } from '../lib/util.ts'
import { Modal, Photo, Qty } from '../ui/ui.tsx'
import { setCartQty, useCart } from './cart.ts'

export function FreeShipping({ subtotal }: { subtotal: number }) {
  const { settings: s } = useDB(), left = freeShippingLeft(subtotal, s)
  if (left === null) return null
  return (
    <div>
      <p className="text-sm">{left > 0 ? <>Te faltan <b className="font-semibold tabular-nums">{cop(left)}</b> para el envío gratis</> : 'Tu envío va gratis'}</p>
      <div className="neu-in mt-2 h-2 overflow-hidden rounded-full"><div className="h-full origin-left rounded-full bg-vino transition-transform duration-500" style={{ transform: `scaleX(${Math.min(1, subtotal / s.freeShippingFrom)})` }} /></div>
    </div>
  )
}

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lines, subtotal, blocked } = useCart(), navigate = useNavigate()
  const go = (to: string) => { onClose(); navigate(to) }
  return (
    <Modal open={open} onClose={onClose} title="Tu bolsa" side footer={lines.length > 0 && (
      <div className="space-y-4">
        <FreeShipping subtotal={subtotal} />
        <p className="flex justify-between text-lg"><span>Subtotal</span><b className="font-semibold tabular-nums">{cop(subtotal)}</b></p>
        {blocked && <p className="text-sm text-[#a3262f]">Ajusta las cantidades marcadas para continuar.</p>}
        <button type="button" className="btn neu-vino w-full" disabled={blocked} onClick={() => go('/checkout')}>Hacer mi pedido</button>
      </div>
    )}>
      {!lines.length ? (
        <div className="py-20 text-center"><p className="text-humo">Aún no has agregado productos.</p><button type="button" className="btn neu mt-6" onClick={() => go('/tienda')}>Ver la tienda</button></div>
      ) : (
        <ul className="divide-y divide-linea">
          {lines.map(({ product: p, variant: v, qty, price, short }) => (
            <li key={v.id} className="flex gap-4 py-4">
              <Photo src={p.images[0]} alt={p.name} sizes="90px" className="h-28 w-21 flex-none rounded-xl" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <p className="leading-snug font-medium">{p.name}</p>
                  <button type="button" className="-mt-2 -mr-2 grid size-11 flex-none place-items-center text-humo hover:text-vino" onClick={() => setCartQty(p.id, v.id, 0)} aria-label={`Quitar ${p.name}`}><Trash2 size={18} /></button>
                </div>
                {p.variantKind && <p className="text-sm text-humo">{p.variantKind}: {v.name}</p>}
                {short && <p className="text-sm text-[#a3262f]">{v.stock ? `Solo quedan ${v.stock}` : 'Se agotó. Quítalo para continuar'}</p>}
                <div className="mt-auto flex items-center justify-between pt-2">
                  <Qty value={qty} max={v.stock} onChange={(n) => setCartQty(p.id, v.id, n)} label={`Cantidad de ${p.name}`} />
                  <span className="font-medium tabular-nums">{cop(price * qty)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
