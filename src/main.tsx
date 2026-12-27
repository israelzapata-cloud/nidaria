import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { initStore } from './data/store.ts'
import './lib/install.ts'
import './styles.css'

const root = createRoot(document.getElementById('root')!)
const Splash = ({ failed = false }: { failed?: boolean }) => (
  <div className="mesh-hondo sobre-hondo grid min-h-dvh place-items-center px-6 text-center text-nube">
    <div role="status">
      <img src="/marca/logo.svg" alt="Nidaria" width="874" height="200" className="mx-auto h-auto w-44" />
      {failed && <><p className="mt-8">No pudimos cargar la tienda. Revisa tu conexión.</p><button type="button" className="btn neu mt-5" onClick={() => void start()}>Intentar de nuevo</button></>}
    </div>
  </div>
)
// Si se publicó una versión nueva mientras la app estaba abierta, un archivo viejo ya no existe: se recarga (máximo una vez por minuto).
addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('nidaria.recarga')) || 0
  if (Date.now() - last < 60_000) return
  e.preventDefault(); sessionStorage.setItem('nidaria.recarga', String(Date.now())); location.reload()
})
async function start() {
  root.render(<Splash />)
  try { await initStore(); root.render(<StrictMode><App /></StrictMode>) } catch (e) { console.warn(e); root.render(<Splash failed />) }
}
void start()
