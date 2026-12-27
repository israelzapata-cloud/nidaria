import { Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { install, isApple, useInstall } from '../lib/install.ts'
import { PANEL } from '../lib/site.ts'
import { attempt } from '../ui/toast.tsx'
import { useEnter } from '../ui/ui.tsx'

const Step = ({ n, icon, children }: { n: number; icon?: ReactNode; children: ReactNode }) => (
  <li className="flex items-center gap-4 py-4"><span className="neu-in grid size-11 flex-none place-items-center rounded-full font-medium text-vino tabular-nums">{n}</span><span className="flex-1">{children}</span>{icon && <span className="flex-none text-vino" aria-hidden="true">{icon}</span>}</li>
)

export function InstallPage() {
  const state = useInstall(), [phone, setPhone] = useState<'iphone' | 'android'>(isApple() ? 'iphone' : 'android'), steps = useEnter<HTMLDivElement>(phone, false)
  return (
    <div className="mx-auto max-w-xl px-4 pt-10 sm:px-5">
      <div className="flex items-center gap-5">
        <img src={PANEL ? '/marca/panel-192.png' : '/marca/icon-192.png'} alt="" width="192" height="192" className="size-20 rounded-[1.3rem] shadow-lg" />
        <div><h1 className="text-4xl sm:text-5xl">{PANEL ? 'Instala el panel en tu celular' : 'Lleva Nidaria en tu celular'}</h1></div>
      </div>
      {state === 'installed' ? (
        <div className="glass mt-8 rounded-card p-6"><h2 className="text-2xl">Ya está instalada</h2><p className="mt-2">Ábrela desde el ícono {PANEL ? 'Panel Nidaria' : 'de Nidaria'} en tu pantalla de inicio.</p><Link to={PANEL ? '/admin' : '/tienda'} className="btn neu-vino mt-5 w-full">{PANEL ? 'Entrar al panel' : 'Ver la tienda'}</Link></div>
      ) : (
        <>
          <p className="mt-5">Queda como una app, con su ícono, y se actualiza sola. Ocupa muy poco espacio.</p>
          <div className="mt-7 grid grid-cols-2 gap-4" role="group" aria-label="Tu celular">
            {([['iphone', 'iPhone'], ['android', 'Android']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={phone === k} onClick={() => setPhone(k)} className={`btn neu ${phone === k ? 'font-semibold' : ''}`}>{t}</button>)}
          </div>
          <div ref={steps} className="glass mt-6 rounded-card px-5 py-3 sm:px-6">
            {phone === 'iphone' ? (
              <ol className="divide-y divide-linea">
                <Step n={1}>Abre esta página en <b className="font-semibold">Safari</b>.</Step>
                <Step n={2} icon={<Share size={24} />}>Toca <b className="font-semibold">Compartir</b>. Si no lo ves, toca primero los tres puntos.</Step>
                <Step n={3} icon={<SquarePlus size={24} />}>Baja y elige <b className="font-semibold">Agregar a inicio</b>.</Step>
                <Step n={4}>Toca <b className="font-semibold">Agregar</b>. Si aparece la opción de abrir como app web, déjala encendida.</Step>
              </ol>
            ) : state === 'ready' ? (
              <div className="py-4"><p>Tu celular permite instalarla con un toque.</p><button type="button" className="btn neu-vino mt-4 w-full" onClick={() => void attempt(install)}><Download size={19} />{PANEL ? 'Instalar el panel' : 'Instalar Nidaria'}</button></div>
            ) : (
              <ol className="divide-y divide-linea">
                <Step n={1}>Abre esta página en <b className="font-semibold">Chrome</b>.</Step>
                <Step n={2} icon={<EllipsisVertical size={24} />}>Toca los <b className="font-semibold">tres puntos</b>, arriba a la derecha.</Step>
                <Step n={3} icon={<Download size={24} />}>Elige <b className="font-semibold">Instalar app</b> o <b className="font-semibold">Agregar a la pantalla principal</b>.</Step>
                <Step n={4}>Toca <b className="font-semibold">Instalar</b> para confirmar.</Step>
              </ol>
            )}
          </div>
          {PANEL && <><p className="mt-6">Al terminar, abre el ícono <b className="font-semibold">Panel Nidaria</b> y entra con tu correo y contraseña. Solo los pide la primera vez, mientras no toques Salir.</p><Link to="/admin" className="mt-4 block py-2 text-center text-humo hover:underline">Volver</Link></>}
        </>
      )}
    </div>
  )
}
