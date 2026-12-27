import { Menu, Search, ShoppingBag } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useDB } from '../data/hooks.ts'
import type { Settings } from '../data/types.ts'
import { installed } from '../lib/install.ts'
import { SHOP } from '../lib/site.ts'
import { socialLink, waLink } from '../lib/util.ts'
import { useOwner } from '../services/auth.ts'
import { toast } from '../ui/toast.tsx'
import { InstagramIcon, Modal, TikTokIcon, useEnter, WhatsAppIcon } from '../ui/ui.tsx'
import { CartDrawer } from './CartDrawer.tsx'
import { useCart } from './cart.ts'
import { Chat } from './Chat.tsx'

export type PolicyKey = keyof Settings['policies']
export interface ShopContext { openCart: () => void; openPolicy: (k: PolicyKey) => void }
const POLICY_TITLE: Record<PolicyKey, string> = { exchanges: 'Cambios', warranty: 'Garantía', shipping: 'Envíos', privacy: 'Datos personales' }

export function ShopLayout() {
  const { settings: s, categories } = useDB()
  const { count } = useCart()
  const { pathname, search } = useLocation(), owner = useOwner(), main = useEnter<HTMLElement>(pathname)
  const navigate = useNavigate()
  const [cart, setCart] = useState(false), [menu, setMenu] = useState(false), [policy, setPolicy] = useState<PolicyKey | null>(null)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const f = () => setScrolled(scrollY > 40)
    f(); addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  const dark = pathname === '/' && !scrolled
  const ctx: ShopContext = { openCart: () => setCart(true), openPolicy: setPolicy }
  // Página del menú en la que está la persona, para marcarla.
  const here = pathname === '/tienda' ? ['promo', 'fav'].find((k) => new URLSearchParams(search).has(k)) ?? new URLSearchParams(search).get('cat') ?? '' : null
  const at = (id: string) => (here === id ? 'page' as const : undefined)
  const link = 'nav-link py-2 text-[0.97rem]'
  const iconBtn = `icon-btn relative ${dark ? 'glass-hondo text-nube' : 'neu'}`

  return (
    <div className="mesh flex min-h-dvh flex-col">
      <a href="#contenido" className="btn neu fixed top-2 left-2 z-50 -translate-y-24 focus:translate-y-0">Saltar al contenido</a>
      <header className="sticky top-0 z-30 px-3 pt-[calc(0.75rem+var(--arriba))] sm:px-5">
        <div className={`mx-auto flex max-w-7xl items-center gap-2 rounded-full py-2 pr-2 pl-3 transition-colors duration-300 sm:gap-6 sm:pl-6 frost ${dark ? 'glass-hondo text-nube' : 'glass'}`}>
          <button type="button" className={`${iconBtn} lg:hidden`} onClick={() => setMenu(true)} aria-label="Abrir menú"><Menu size={20} /></button>
          <Link to="/" className={`mr-auto flex min-h-11 items-center transition-opacity duration-300 lg:mr-0 ${dark ? "opacity-0 focus-visible:opacity-100" : ""}`} aria-label={`${s.storeName}, inicio`}>
            <img src={dark ? '/marca/logo.svg' : '/marca/logo-vino.svg'} alt="" width="874" height="200" className="h-6 w-auto sm:h-7" />
          </Link>
          <nav className="mx-auto hidden gap-6 lg:flex" aria-label="Categorías">
            <Link to="/tienda" className={link} aria-current={at('')}>Todo</Link>
            {categories.map((c) => <Link key={c.id} to={`/tienda?cat=${c.id}`} className={link} aria-current={at(c.id)}>{c.name}</Link>)}
          </nav>
          <button type="button" className={iconBtn} onClick={() => navigate('/tienda?buscar=1')} aria-label="Buscar"><Search size={20} /></button>
          <button type="button" className={iconBtn} onClick={() => setCart(true)} aria-label={`Abrir bolsa, ${count} ${count === 1 ? 'producto' : 'productos'}`}>
            <ShoppingBag size={20} />
            {count > 0 && <span key={count} className="pop absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-champan px-1 text-xs leading-5 font-semibold text-tinto tabular-nums">{count}</span>}
          </button>
        </div>
      </header>

      <main ref={main} id="contenido" className={`flex-1 ${pathname === '/' ? '-mt-[calc(4.75rem+var(--arriba))]' : ''}`}><Outlet context={ctx} /></main>
      <Footer openPolicy={setPolicy} />

      <Chat hidden={/^\/(checkout|pedido)/.test(pathname)} />

      {!SHOP && !/^\/(checkout|pedido)/.test(pathname) && <Link to="/admin" className="glass frost fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-20 rounded-full px-4 py-3 text-sm leading-tight"><b className="font-semibold">Demostración</b> · Ver el panel</Link>}

      <CartDrawer open={cart} onClose={() => setCart(false)} />
      <Modal open={policy !== null} onClose={() => setPolicy(null)} title={policy ? POLICY_TITLE[policy] : ''}>
        <p className="whitespace-pre-line">{policy && s.policies[policy]}</p>
      </Modal>
      <Modal open={menu} onClose={() => setMenu(false)} title="Menú" side="left">
        <nav className="flex flex-col divide-y divide-linea" aria-label="Menú principal">
          {[{ id: '', name: 'Toda la tienda' }, ...categories].map((c, i) => (
            <Link key={c.id} to={c.id ? `/tienda?cat=${c.id}` : '/tienda'} onClick={() => setMenu(false)} aria-current={at(c.id)} style={{ '--i': i } as CSSProperties} className="menu-item py-3 font-display text-2xl">{c.name}</Link>
          ))}
          <Link to="/tienda?promo=1" onClick={() => setMenu(false)} aria-current={at('promo')} style={{ '--i': categories.length + 1 } as CSSProperties} className="menu-item py-3 font-display text-2xl text-vino">Promociones</Link>
          <Link to="/tienda?fav=1" onClick={() => setMenu(false)} aria-current={at('fav')} style={{ '--i': categories.length + 2 } as CSSProperties} className="menu-item py-3 text-lg">Mis favoritos</Link>
          {!installed() && <Link to="/instalar" onClick={() => setMenu(false)} style={{ '--i': categories.length + 3 } as CSSProperties} className="menu-item py-3 text-lg">Instalar la app</Link>}
          {!SHOP && owner && <Link to="/admin" onClick={() => setMenu(false)} style={{ '--i': categories.length + 4 } as CSSProperties} className="menu-item py-3 text-lg">Panel de gestión</Link>}
        </nav>
      </Modal>
    </div>
  )
}

function Footer({ openPolicy }: { openPolicy: (k: PolicyKey) => void }) {
  const { settings: s } = useDB(), owner = useOwner()
  // Sin enlace, el botón solo lo ven las dueñas, como recordatorio; una clienta no debe leer avisos del panel.
  const social = (net: 'instagram' | 'tiktok', label: string, icon: React.ReactNode) => {
    const url = socialLink(net, s[net]), cls = 'icon-btn glass-hondo'
    return url
      ? <a href={url} target="_blank" rel="noopener noreferrer" className={cls} aria-label={label}>{icon}</a>
      : owner && <button type="button" className={`${cls} opacity-60`} aria-label={`${label}, enlace pendiente`} onClick={() => toast(`El enlace de ${label} se agrega en Ajustes del panel`)}>{icon}</button>
  }
  const item = 'min-h-10 text-left hover:underline underline-offset-4'
  return (
    <footer className="mesh-hondo sobre-hondo mt-24 text-nube">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 pt-14 pb-28 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <img src="/marca/logo.svg" alt={s.storeName} width="874" height="200" className="h-10 w-auto" loading="lazy" />
          <p className="mt-4 max-w-sm text-nube/80">{s.tagline}. {s.announcement}.</p>
          <p className="mt-2 max-w-sm text-sm text-nube/65">Tienda de demostración. La marca y los productos son inventados.</p>
          <div className="mt-6 flex gap-3">{social('instagram', 'Instagram', <InstagramIcon />)}{social('tiktok', 'TikTok', <TikTokIcon />)}</div>
        </div>
        <div className="flex flex-col items-start">
          <h2 className="mb-2 text-xl text-champan">Ayuda</h2>
          {(Object.keys(POLICY_TITLE) as PolicyKey[]).filter((k) => s.policies[k].trim()).map((k) => <button key={k} type="button" className={item} onClick={() => openPolicy(k)}>{POLICY_TITLE[k]}</button>)}
        </div>
        <div className="flex flex-col items-start">
          <h2 className="mb-2 text-xl text-champan">Contacto</h2>
          {[s.whatsapp, s.whatsapp2].filter(Boolean).map((n) => (
            <a key={n} className={`${item} inline-flex items-center gap-2 tabular-nums`} target="_blank" rel="noopener noreferrer" href={waLink(n, `Hola ${s.storeName}`)}><WhatsAppIcon size={18} />{n.replace(/^57(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3')}</a>
          ))}
          {(s.address || s.city) && <p className="mt-2 text-nube/80">{[s.address, s.city].filter(Boolean).join(', ')}{s.hours && <span className="block">{s.hours}</span>}</p>}
          {!SHOP && <Link to="/admin" className={`${item} mt-4 text-nube/70`}>Acceso equipo</Link>}
        </div>
      </div>
    </footer>
  )
}
