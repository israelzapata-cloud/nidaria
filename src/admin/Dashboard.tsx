import { ChevronRight, CircleCheck, CircleQuestionMark, Plus, Receipt, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useDB } from '../data/hooks.ts'
import type { DB, Owner } from '../data/types.ts'
import { installed } from '../lib/install.ts'
import { PANEL, SHOP_URL } from '../lib/site.ts'
import { monthSummary } from '../lib/accounting.ts'
import { isOpen } from '../lib/messages.ts'
import { expiring } from '../lib/lots.ts'
import { totalStock } from '../lib/pricing.ts'
import { cop, dayLabel, monthKey, monthLabel } from '../lib/util.ts'
import { attempt } from '../ui/toast.tsx'
import { clearDemo, hasDemo } from './actions.ts'
import { ConfirmButton, Panel } from './bits.tsx'
import { OrderCard } from './Orders.tsx'
import { ExpenseForm } from './ExpenseForm.tsx'
import { QuickSale } from './QuickSale.tsx'

/** Lo que las dueñas aún deben entregar, calculado a partir de los datos. */
function todo(db: DB) {
  const act = db.products.filter((p) => p.active), s = db.settings, count = (f: (p: DB['products'][0]) => boolean) => act.filter(f).length
  const items = [
    { n: count((p) => p.pending.stock), one: 'producto con existencias de ejemplo', many: 'productos con existencias de ejemplo', to: '/admin/productos?ver=stock' },
    { n: count((p) => p.pending.cost), one: 'producto con costo estimado', many: 'productos con costo estimado', to: '/admin/productos?ver=costo' },
    { n: count((p) => p.images.length < 2), one: 'producto con menos de 2 fotos', many: 'productos con menos de 2 fotos', to: '/admin/productos?ver=fotos' },
    { n: count((p) => p.cosmetic && !p.invima), one: 'cosmético sin notificación del INVIMA', many: 'cosméticos sin notificación del INVIMA', to: '/admin/productos?ver=invima' },
    { n: count((p) => p.cosmetic && !(p.usage && p.ingredients)), one: 'cosmético sin ingredientes o modo de uso', many: 'cosméticos sin ingredientes o modo de uso', to: '/admin/productos?ver=ficha' },
  ].filter((x) => x.n).map((x) => ({ text: `${x.n} ${x.n === 1 ? x.one : x.many}`, to: x.to }))
  if (s.payment.mode !== 'gateway' && !s.payment.nequi && !s.payment.bancolombia) items.push({ text: 'Falta el número de Nequi o de Bancolombia', to: '/admin/ajustes#pagos' })
  if (!s.whatsapp) items.push({ text: 'Falta el WhatsApp de la tienda', to: '/admin/ajustes#contacto' })
  if (!s.address) items.push({ text: 'Falta la dirección del local, para quien recoge', to: '/admin/ajustes#contacto' })
  if (!s.instagram && !s.tiktok) items.push({ text: 'Falta el Instagram o el TikTok', to: '/admin/ajustes#contacto' })
  if (Object.values(s.policies).some((x) => /\[[^\]]+\]/.test(x))) items.push({ text: 'Faltan datos en las políticas', to: '/admin/ajustes#politicas' })
  return items
}

export function Dashboard({ owner }: { owner: Owner }) {
  const db = useDB(), [sale, setSale] = useState(false), [expense, setExpense] = useState(false)
  const m = monthSummary(db, monthKey(Date.now())), items = todo(db), soon = expiring(db)
  const pending = db.orders.filter(isOpen).sort((a, b) => a.createdAt - b.createdAt)
  const low = db.products.filter((p) => p.active && totalStock(p) <= db.settings.lowStock).sort((a, b) => totalStock(a) - totalStock(b))
  const quick = 'neu flex min-h-24 flex-col items-center justify-center gap-2 rounded-card px-2 text-center leading-tight font-medium'
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-4xl">Hola, {owner.name}</h1><Link to="/admin/ayuda" className="btn neu"><CircleQuestionMark size={19} />¿Cómo se usa?</Link></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <button type="button" className="neu-vino col-span-2 flex min-h-24 flex-col items-center justify-center gap-2 rounded-card px-2 text-center text-lg leading-tight font-medium sm:col-span-1 sm:text-base" onClick={() => setSale(true)}><ShoppingBag size={24} />Anotar venta o pedido</button>
        <Link to="/admin/productos/nuevo" className={quick}><Plus size={24} />Agregar producto</Link>
        <button type="button" className={quick} onClick={() => setExpense(true)}><Receipt size={24} />Anotar gasto</button>
      </div>

      {hasDemo(db) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-champan bg-[#fbf3df] p-4 sm:px-6">
          <p className="max-w-prose">Las ventas y los gastos que ves son de ejemplo, para que conozcas el panel.</p>
          <ConfirmButton confirm="Sí, borrar ejemplos" onConfirm={() => void attempt(clearDemo, 'Listo, las cuentas empiezan en cero')}>Empezar en limpio</ConfirmButton>
        </div>
      )}

      <Panel title="Pedidos por atender" action={pending.length > 3 && <Link to="/admin/pedidos" className="py-2 text-vino underline underline-offset-4">Ver los {pending.length}</Link>}>
        {pending.length ? <ul className="divide-y divide-linea">{pending.slice(0, 3).map((o) => <OrderCard key={o.id} o={o} />)}</ul> : <p className="flex items-center gap-2 text-bien"><CircleCheck size={20} />No hay pedidos por atender.</p>}
      </Panel>

      {soon.length > 0 && (
        <Panel title="Por vencer" action={soon.length > 5 && <Link to="/admin/productos?ver=vencer" className="py-2 text-vino underline underline-offset-4">Ver todos</Link>}>
          <ul className="divide-y divide-linea">{soon.slice(0, 5).map(({ product: p, variant: v, lot: l, days }) => (
            <li key={l.id}><Link to={`/admin/productos/${p.id}`} className="flex min-h-13 items-center justify-between gap-3 py-2">
              <span>{p.name}{p.variantKind && `, ${v.name}`}<span className="block text-sm text-humo">{l.qty} {l.qty === 1 ? 'unidad' : 'unidades'}, lote {l.code || 'sin código'}, {days < 0 ? 'venció' : 'vence'} el {dayLabel(l.expires!)}</span></span>
              <span className={`flex-none ${days < 0 ? 'font-medium text-[#a3262f]' : 'text-alerta'}`}>{days < 0 ? 'Vencido' : days === 0 ? 'Vence hoy' : days === 1 ? 'Mañana' : `${days} días`}</span>
            </Link></li>
          ))}</ul>
          {soon[0]!.days < 0 && <p className="mt-3 text-humo">Lo vencido ya no se vende. Sepáralo y quita el lote en el producto.</p>}
        </Panel>
      )}

      <Panel title={monthLabel(m.month)} action={<Link to="/admin/cuentas" className="py-2 text-vino underline underline-offset-4">Ver cuentas</Link>}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
          {[['Ventas', cop(m.revenue)], ['Ganancia', cop(m.profit)], ['Pedidos', String(m.orders)], ['Unidades', String(m.units)]].map(([k, v]) => <div key={k}><dt className="text-humo">{k}</dt><dd className="text-2xl font-medium">{v}</dd></div>)}
        </dl>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Por completar">
          {items.length ? <ul className="divide-y divide-linea">{items.map((i) => <li key={i.text}><Link to={i.to} className="flex min-h-13 items-center justify-between gap-3 py-2">{i.text}<ChevronRight size={18} className="flex-none text-humo" /></Link></li>)}</ul> : <p className="flex items-center gap-2 text-bien"><CircleCheck size={20} />Todo está al día.</p>}
        </Panel>
        <Panel title="Pocas unidades" action={low.length > 5 && <Link to="/admin/productos?ver=pocas" className="py-2 text-vino underline underline-offset-4">Ver {low.length}</Link>}>
          {low.length ? <ul className="divide-y divide-linea">{low.slice(0, 5).map((p) => { const n = totalStock(p); return <li key={p.id}><Link to={`/admin/productos/${p.id}`} className="flex min-h-13 items-center justify-between gap-3 py-2"><span>{p.name}</span><span className={`flex-none ${n ? 'text-alerta' : 'text-[#a3262f]'}`}>{n ? `Quedan ${n}` : 'Agotado'}</span></Link></li> })}</ul> : <p className="text-humo">Ningún producto está por agotarse.</p>}
        </Panel>
      </div>
      {PANEL && !installed() && <Link to="/instalar" className="btn neu w-full lg:hidden">Instalar en mi celular</Link>}
      <a href={SHOP_URL} target={PANEL ? '_blank' : undefined} rel="noopener" className="btn neu w-full lg:hidden">Ver la tienda</a>
      <QuickSale open={sale} onClose={() => setSale(false)} />
      <ExpenseForm open={expense} onClose={() => setExpense(false)} />
    </div>
  )
}
