import { Calculator, ClipboardList, ExternalLink, House, LogOut, Package, Settings as Gear } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router'
import { useDB } from '../data/hooks.ts'
import { store } from '../data/store.ts'
import { isOpen } from '../lib/messages.ts'
import { installed } from '../lib/install.ts'
import { PANEL, SHOP_URL } from '../lib/site.ts'
import { useOwner } from '../services/auth.ts'
import { attempt } from '../ui/toast.tsx'
import { useEnter } from '../ui/ui.tsx'
import { Accounts } from './Accounts.tsx'
import { Dashboard } from './Dashboard.tsx'
import { Help } from './Help.tsx'
import { Orders } from './Orders.tsx'
import { ProductEditor } from './ProductEditor.tsx'
import { Products } from './Products.tsx'
import { SettingsPage } from './SettingsPage.tsx'

export default function Admin() {
  const { owners, orders } = useDB(), id = useOwner(), owner = owners.find((o) => o.id === id), { pathname } = useLocation(), main = useEnter<HTMLElement>(pathname, false)
  useEffect(() => { const t = document.title; document.title = 'Panel · Nidaria'; return () => { document.title = t } }, [])
  if (!owner) return store.remote ? <AccountLogin /> : <Login />
  const pending = orders.filter(isOpen).length
  const tabs = [
    { to: '/admin', label: 'Inicio', icon: House, end: true }, { to: '/admin/pedidos', label: 'Pedidos', icon: ClipboardList, badge: pending },
    { to: '/admin/productos', label: 'Productos', icon: Package }, { to: '/admin/cuentas', label: 'Cuentas', icon: Calculator }, { to: '/admin/ajustes', label: 'Ajustes', icon: Gear },
  ]
  const current = tabs.findIndex((t) => (t.end ? pathname.replace(/\/$/, '') === t.to : pathname.startsWith(t.to)))
  return (
    <div className="mesh min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="glass frost fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-30 rounded-[1.6rem] lg:sticky lg:inset-auto lg:top-4 lg:m-4 lg:mr-0 lg:flex lg:h-[calc(100dvh-2rem)] lg:flex-col lg:p-4">
        <img src="/marca/logo-vino.svg" alt="Nidaria" width="874" height="200" className="mb-8 hidden h-auto w-36 px-2 pt-3 lg:block" />
        <nav className="relative grid grid-cols-5 lg:flex lg:flex-col lg:gap-1" aria-label="Panel" style={{ '--i': current } as CSSProperties}>
          {/* Una sola marca que se desliza hasta la sección elegida. */}
          {current >= 0 && <span aria-hidden="true" className="neu-in absolute top-0 left-0 h-16 w-1/5 translate-x-[calc(var(--i)*100%)] rounded-[1.4rem] transition-transform duration-300 ease-suave lg:h-12 lg:w-full lg:translate-x-0 lg:translate-y-[calc(var(--i)*3.25rem)] lg:rounded-2xl" />}
          {tabs.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-[1.4rem] text-[0.8rem] transition-colors duration-300 lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-2xl lg:px-4 lg:text-base ${isActive ? 'font-semibold text-vino' : 'text-humo'}`}>
              <Icon size={21} strokeWidth={1.8} />{label}
              {!!badge && <span className="absolute top-1.5 left-[calc(50%+0.5rem)] min-w-5 rounded-full bg-vino px-1 text-center text-xs leading-5 text-nube tabular-nums lg:static lg:ml-auto"><span className="sr-only">Por atender: </span>{badge}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden flex-col lg:flex">
          <a href={SHOP_URL} target="_blank" rel="noopener" className="flex min-h-11 items-center gap-3 px-4 text-humo hover:text-vino"><ExternalLink size={18} />Ver la tienda</a>
          <button type="button" onClick={() => void attempt(() => store.signOut())} className="flex min-h-11 items-center gap-3 px-4 text-humo hover:text-vino"><LogOut size={18} />Salir ({owner.name})</button>
        </div>
      </aside>
      <main ref={main} className="mx-auto w-full max-w-5xl px-4 pt-[calc(1.5rem+var(--arriba))] pb-[calc(8rem+var(--abajo))] sm:px-6 lg:pb-16">
        <Routes>
          <Route index element={<Dashboard owner={owner} />} />
          <Route path="pedidos" element={<Orders />} />
          <Route path="productos" element={<Products />} />
          <Route path="productos/:id" element={<ProductEditor />} />
          <Route path="cuentas" element={<Accounts />} />
          <Route path="ayuda" element={<Help />} />
          <Route path="ajustes" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  )
}

/** Acceso real, con la cuenta de Supabase de cada dueña. */
function AccountLogin() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const enter = async () => {
    setBusy(true); setError('')
    try { await store.signIn(email, password) } catch (e) { setError(e instanceof Error ? e.message : 'No pudimos entrar. Intenta de nuevo.'); setPassword('') }
    setBusy(false)
  }
  return (
    <div className="mesh grid min-h-dvh place-items-center px-4">
      <form className="glass w-full max-w-sm rounded-card p-7" onSubmit={(e) => { e.preventDefault(); void enter() }}>
        <img src="/marca/logo-vino.svg" alt="Nidaria" width="874" height="200" className="mx-auto h-9 w-auto" />
        <h1 className="mt-6 text-center text-3xl">Panel de gestión</h1>
        <label className="label mt-6" htmlFor="correo">Correo</label>
        <input id="correo" className="field" type="email" autoComplete="username" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="label mt-4" htmlFor="clave">Contraseña</label>
        <input id="clave" className="field" type="password" autoComplete="current-password" value={password} aria-invalid={!!error} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="mt-2 text-sm text-[#a3262f]">{error}</p>}
        <button type="submit" className="btn neu-vino mt-5 w-full" disabled={!email || !password || busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        {!PANEL ? <Link to="/" className="mt-4 block py-2 text-center text-humo hover:underline">Volver a la tienda</Link>
          : !installed() && <Link to="/instalar" className="mt-4 block py-2 text-center text-vino underline underline-offset-4">Instalar en mi celular</Link>}
      </form>
    </div>
  )
}

function Login() {
  const { owners } = useDB(), [who, setWho] = useState(owners[0]?.id ?? ''), [pin, setPin] = useState(''), [bad, setBad] = useState(false)
  return (
    <div className="mesh grid min-h-dvh place-items-center px-4">
      <form className="glass w-full max-w-sm rounded-card p-7" onSubmit={(e) => { e.preventDefault(); store.signIn(who, pin).catch(() => { setBad(true); setPin('') }) }}>
        <img src="/marca/logo-vino.svg" alt="Nidaria" width="874" height="200" className="mx-auto h-9 w-auto" />
        <h1 className="mt-6 text-center text-3xl">¿Quién entra?</h1>
        <div className="mt-5 grid grid-cols-2 gap-4">{owners.map((o) => <button key={o.id} type="button" aria-pressed={who === o.id} onClick={() => setWho(o.id)} className={`neu min-h-16 rounded-2xl px-3 ${who === o.id ? 'font-semibold' : ''}`}>{o.name}</button>)}</div>
        <label className="label mt-6" htmlFor="pin">PIN</label>
        <input id="pin" className="field text-center text-2xl tracking-[0.4em]" type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={pin} aria-invalid={bad} aria-describedby="pin-info" onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setBad(false) }} />
        <p id="pin-info" className={`mt-2 text-sm ${bad ? 'text-[#a3262f]' : 'text-humo'}`} role={bad ? 'alert' : undefined}>{bad ? 'Ese PIN no es correcto. Intenta de nuevo.' : 'Demostración: entra con el PIN 1234.'}</p>
        <button type="submit" className="btn neu-vino mt-5 w-full" disabled={!pin}>Entrar</button>
        <Link to="/" className="mt-4 block py-2 text-center text-humo hover:underline">Volver a la tienda</Link>
      </form>
    </div>
  )
}
