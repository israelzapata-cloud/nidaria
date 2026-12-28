import { Menu, MessageCircle, Search, ShoppingBag } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState, type CSSProperties } from 'react'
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

const Chat = lazy(() => import('./Chat.tsx'))

export type PolicyKey = keyof Settings['policies']
export interface ShopContext { openCart: () => void; openPolicy: (k: PolicyKey) => void; /** Abre el asistente y, si se indica, le hace esa pregunta. */ openChat: (question?: string) => void }
const POLICY_TITLE: Record<PolicyKey, string> = { exchanges: 'Cambios', warranty: 'Garantía', shipping: 'Envíos', privacy: 'Datos personales' }

export function ShopLayout() {
  const { settings: s, categories } = useDB()
  const { count } = useCart()
  const { pathname, search } = useLocation(), main = useEnter<HTMLElement>(pathname)
  const navigate = useNavigate()
  const [cart, setCart] = useState(false), [menu, setMenu] = useState(false), [policy, setPolicy] = useState<PolicyKey | null>(null)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const f = () => setScrolled(scrollY > 40)
    f(); addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  // `chat` queda en null hasta la primera vez que se abre: así su código no se descarga antes.
  const [chat, setChat] = useState<{ open: boolean; ask: { text: string; n: number } | null } | null>(null)
  const openChat = (text?: string) => setChat((c) => ({ open: true, ask: text ? { text, n: (c?.ask?.n ?? 0) + 1 } : c?.ask ?? null }))
  const closeChat = useCallback(() => setChat((c) => c && { ...c, open: false }), [])
  const over = pathname === '/' && !scrolled, buying = /^\/(checkout|pedido)/.test(pathname)
  const ctx: ShopContext = { openCart: () => setCart(true), openPolicy: setPolicy, openChat }
  // Página del menú en la que está la persona, para marcarla.
  const here = pathname === '/tienda' ? ['promo', 'fav'].find((k) => new URLSearchParams(search).has(k)) ?? new URLSearchParams(search).get('cat') ?? '' : null
  const at = (id: string) => (here === id ? 'page' as const : undefined)
  const link = 'nav-link py-2 font-medium'
  const iconBtn = `icon-btn relative transition-colors hover:bg-white/10`

  return (
    <div className="mesh flex min-h-dvh flex-col">
      <a href="#contenido" className="btn neu-vino fixed top-2 left-2 z-50 -translate-y-24 focus:translate-y-0">Saltar al contenido</a>
      <header className={`sticky top-0 z-30 border-b pt-[var(--arriba)] transition-colors duration-300 ${over ? 'border-transparent text-nube' : 'frost border-white/8 bg-perla/88'}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-2 sm:px-6 lg:h-18">
          <button type="button" className="btn min-h-11 gap-2 px-2.5 lg:hidden" onClick={() => setMenu(true)}><Menu size={21} />Menú</button>
          <Link to="/" className="flex min-h-11 items-center max-lg:absolute max-lg:left-1/2 max-lg:-translate-x-1/2 lg:mr-auto" aria-label={`${s.storeName}, inicio`}>
            <img src="/marca/logo.svg" alt="" width="874" height="200" className={`h-6 w-auto transition-[filter] duration-300 sm:h-7 ${over ? 'brightness-0 invert' : ''}`} />
          </Link>
          <nav className="mx-auto hidden gap-8 lg:flex" aria-label="Categorías">
            <Link to="/tienda" className={link} aria-current={at('')}>Todo</Link>
            {categories.map((c) => <Link key={c.id} to={`/tienda?cat=${c.id}`} className={link} aria-current={at(c.id)}>{c.name}</Link>)}
          </nav>
          <div className="ml-auto flex">
            <button type="button" className={iconBtn} onClick={() => navigate('/tienda?buscar=1')} aria-label="Buscar"><Search size={21} /></button>
            <button type="button" className={iconBtn} onClick={() => setCart(true)} aria-label={`Abrir bolsa, ${count} ${count === 1 ? 'producto' : 'productos'}`}>
              <ShoppingBag size={21} />
              {count > 0 && <span key={count} className="pop absolute top-0.5 right-0.5 grid min-w-5 place-items-center rounded-full bg-vino px-1 text-xs leading-5 font-bold text-tinto tabular-nums">{count}</span>}
            </button>
          </div>
        </div>
      </header>

      <main ref={main} id="contenido" className={`flex-1 ${pathname === '/' ? '-mt-[calc(4.05rem+var(--arriba))] lg:-mt-[calc(4.55rem+var(--arriba))]' : ''}`}><Suspense fallback={<div className="min-h-dvh" />}><Outlet context={ctx} /></Suspense></main>
      <Footer openPolicy={setPolicy} />

      {/* Botones flotantes. Suben cuando aparece la barra de compra del celular. */}
      {!buying && <div className="pointer-events-none fixed inset-x-4 bottom-[calc(max(1rem,var(--abajo))+var(--barra))] z-10 flex items-end justify-between gap-3 transition-[bottom] duration-300 *:pointer-events-auto">
        {/* En el celular tapaba los textos al bajar: ahí queda al principio de la página y en el menú. */}
        {SHOP ? <span /> : <Link to="/admin" className={`btn glass frost min-h-12 px-4 text-[0.95rem] transition-[opacity,visibility] duration-300 ${scrolled ? 'max-lg:invisible max-lg:opacity-0' : ''}`}>Ver el panel</Link>}
        <button type="button" onClick={() => openChat()} aria-haspopup="dialog" aria-label="Pregúntanos, abrir el asistente" className="btn neu-vino min-h-12 px-4 shadow-lg"><MessageCircle size={21} /><span className="hidden sm:inline">Pregúntanos</span></button>
      </div>}
      {chat && <Suspense><Chat open={chat.open} onClose={closeChat} ask={chat.ask} /></Suspense>}

      <CartDrawer open={cart} onClose={() => setCart(false)} />
      <Modal open={policy !== null} onClose={() => setPolicy(null)} title={policy ? POLICY_TITLE[policy] : ''}>
        <p className="whitespace-pre-line">{policy && s.policies[policy]}</p>
      </Modal>
      <Modal open={menu} onClose={() => setMenu(false)} title="Menú" side="left">
        <nav className="flex flex-col divide-y divide-linea" aria-label="Menú principal">
          {[{ id: '', name: 'Toda la tienda' }, ...categories].map((c, i) => (
            <Link key={c.id} to={c.id ? `/tienda?cat=${c.id}` : '/tienda'} onClick={() => setMenu(false)} aria-current={at(c.id)} style={{ '--i': i } as CSSProperties} className="menu-item py-3.5 font-display text-3xl font-semibold">{c.name}</Link>
          ))}
          <Link to="/tienda?promo=1" onClick={() => setMenu(false)} aria-current={at('promo')} style={{ '--i': categories.length + 1 } as CSSProperties} className="menu-item py-3.5 font-display text-3xl font-semibold text-coral">Promociones</Link>
          <Link to="/tienda?fav=1" onClick={() => setMenu(false)} aria-current={at('fav')} style={{ '--i': categories.length + 2 } as CSSProperties} className="menu-item py-3 text-lg">Mis favoritos</Link>
          {!installed() && <Link to="/instalar" onClick={() => setMenu(false)} style={{ '--i': categories.length + 3 } as CSSProperties} className="menu-item py-3 text-lg">Instalar la app</Link>}
          {!SHOP && <Link to="/admin" onClick={() => setMenu(false)} style={{ '--i': categories.length + 4 } as CSSProperties} className="menu-item py-3 text-lg">Ver el panel</Link>}
        </nav>
      </Modal>
    </div>
  )
}

function Footer({ openPolicy }: { openPolicy: (k: PolicyKey) => void }) {
  const { settings: s } = useDB(), owner = useOwner()
  // Sin enlace, el botón solo lo ven las dueñas, como recordatorio; una clienta no debe leer avisos del panel.
  const social = (net: 'instagram' | 'tiktok', label: string, icon: React.ReactNode) => {
    const url = socialLink(net, s[net]), cls = 'icon-btn neu'
    return url
      ? <a href={url} target="_blank" rel="noopener noreferrer" className={cls} aria-label={label}>{icon}</a>
      : owner && <button type="button" className={`${cls} opacity-60`} aria-label={`${label}, enlace pendiente`} onClick={() => toast(`El enlace de ${label} se agrega en Ajustes del panel`)}>{icon}</button>
  }
  const item = 'min-h-10 text-left text-nube/80 transition-colors hover:text-vino'
  return (
    <footer className="mt-24 border-t border-white/8 bg-tinto text-nube lg:mt-36">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-14 pb-28 sm:px-6 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <img src="/marca/logo.svg" alt={s.storeName} width="874" height="200" className="h-10 w-auto" loading="lazy" />
          <p className="mt-4 max-w-sm text-nube/80">{s.tagline}. {s.announcement}.</p>
          <p className="mt-2 max-w-sm text-sm text-nube/65">Tienda de demostración. La marca y los productos son inventados, y las fotos se hicieron por computador.</p>
          <p className="mt-2 max-w-sm text-xs text-nube/65">
            Página diseñada y desarrollada por Israel Antonio Zapata Morales ·{' '}
            <a href="mailto:israel.zapata@correounivalle.edu.co" className="-my-1 inline-block py-1 underline decoration-nube/30 underline-offset-2 hover:text-nube">israel.zapata@correounivalle.edu.co</a>
          </p>
          <div className="mt-6 flex gap-3">{social('instagram', 'Instagram', <InstagramIcon />)}{social('tiktok', 'TikTok', <TikTokIcon />)}</div>
        </div>
        <div className="flex flex-col items-start">
          <h2 className="mb-2 text-xl">Ayuda</h2>
          {(Object.keys(POLICY_TITLE) as PolicyKey[]).filter((k) => s.policies[k].trim()).map((k) => <button key={k} type="button" className={item} onClick={() => openPolicy(k)}>{POLICY_TITLE[k]}</button>)}
        </div>
        <div className="flex flex-col items-start">
          <h2 className="mb-2 text-xl">Contacto</h2>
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
