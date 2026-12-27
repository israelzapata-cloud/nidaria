import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'

const KEY = 'nidaria.mayor'
/** Pide confirmar la mayoría de edad una vez por visita en las categorías marcadas como 18+. */
export function AdultGate({ needed, children }: { needed: boolean; children: ReactNode }) {
  const [ok, setOk] = useState(() => sessionStorage.getItem(KEY) === '1')
  if (!needed || ok) return children
  return (
    <div className="mx-auto max-w-md px-5 py-24 text-center">
      <div className="glass rounded-card p-8">
        <h1 className="text-3xl">Solo para mayores de 18 años</h1>
        <p className="mt-3 text-humo">Esta categoría tiene productos para adultos.</p>
        <button type="button" className="btn neu-vino mt-7 w-full" onClick={() => { sessionStorage.setItem(KEY, '1'); setOk(true) }}>Soy mayor de 18 años</button>
        <Link to="/tienda" className="btn neu mt-4 w-full">Volver a la tienda</Link>
      </div>
    </div>
  )
}
