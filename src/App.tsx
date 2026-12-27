import { lazy, Suspense, useEffect, useRef } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { ShopLayout } from './shop/ShopLayout.tsx'
import { Home } from './shop/Home.tsx'
import { Catalog } from './shop/Catalog.tsx'
import { ProductPage } from './shop/ProductPage.tsx'
import { PANEL } from './lib/site.ts'
import { Toaster } from './ui/toast.tsx'

// Lo que no se necesita al llegar se descarga cuando se abre.
const Checkout = lazy(() => import('./shop/Checkout.tsx').then((m) => ({ default: m.Checkout })))
const OrderPage = lazy(() => import('./shop/OrderPage.tsx').then((m) => ({ default: m.OrderPage })))
const InstallPage = lazy(() => import('./shop/InstallPage.tsx').then((m) => ({ default: m.InstallPage })))
// La tienda publicada no incluye el panel: ese código solo está en el sitio del equipo.
const Admin = import.meta.env.VITE_SITIO === 'tienda' ? null : lazy(() => import('./admin/Admin.tsx'))

const positions = new Map<string, number>()
/** Página nueva: arriba. Botón Atrás: al punto donde iba la persona. */
function ScrollManager() {
  const { pathname, key } = useLocation(), type = useNavigationType(), last = useRef('')
  useEffect(() => {
    const y = positions.get(key), moved = last.current !== pathname
    last.current = pathname
    // Los filtros reemplazan la dirección en la misma página: esos no mueven la pantalla.
    if (type === 'POP') { if (y !== undefined) scrollTo(0, y) } else if (moved || type === 'PUSH') scrollTo(0, 0)
  }, [pathname, key, type])
  useEffect(() => {
    const save = () => positions.set(key, scrollY)
    addEventListener('scroll', save, { passive: true })
    return () => removeEventListener('scroll', save)
  }, [key])
  return null
}

export function App() {
  return (
    <BrowserRouter useTransitions={false}>
      <ScrollManager />
      <Routes>
        {Admin && <Route path="/admin/*" element={<Suspense fallback={<div className="mesh min-h-dvh grid place-items-center text-humo">Abriendo el panel…</div>}><Admin /></Suspense>} />}
        {PANEL ? <><Route path="/instalar" element={<div className="mesh min-h-dvh pb-12"><Suspense><InstallPage /></Suspense></div>} /><Route path="*" element={<Navigate to="/admin" replace />} /></> : <Route element={<ShopLayout />}>
          <Route index element={<Home />} />
          <Route path="tienda" element={<Catalog />} />
          <Route path="producto/:id" element={<ProductPage />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="pedido/:code" element={<OrderPage />} />
          <Route path="instalar" element={<InstallPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>}
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-5 py-32 text-center">
      <h1 className="text-4xl">No encontramos esta página</h1>
      <Link to="/tienda" className="btn neu-vino mt-8">Ir a la tienda</Link>
    </div>
  )
}
