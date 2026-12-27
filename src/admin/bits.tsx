import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { digits } from '../lib/util.ts'

export const PageTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-4xl">{children}</h1>{action}</header>
)
export const Panel = ({ title, children, className = '', action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) => (
  <section className={`glass rounded-card p-4 sm:p-6 ${className}`}>{title && <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-2xl">{title}</h2>{action}</div>}{children}</section>
)
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block"><span className="label">{label}</span>{children}{hint && <span className="mt-1 block text-sm text-humo">{hint}</span>}</label>
)
/** Campo de pesos: muestra 45.000 mientras se escribe y entrega 45000. */
export function Money({ value, onChange, className = '', ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: number; onChange: (n: number) => void }) {
  return (
    <span className="relative block"><span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-humo" aria-hidden="true">$</span>
      <input {...rest} className={`field pl-8 tabular-nums ${className}`} inputMode="numeric" placeholder={rest.placeholder ?? '0'} value={value ? value.toLocaleString('es-CO') : ''} onChange={(e) => onChange(Math.min(digits(e.target.value), 99_999_999))} /></span>
  )
}
/** Dos toques para acciones delicadas, sin ventanas del navegador. */
export function ConfirmButton({ children, confirm, onConfirm, className = 'btn neu' }: { children: ReactNode; confirm: string; onConfirm: () => void; className?: string }) {
  const [sure, setSure] = useState(false)
  return <button type="button" className={className} onBlur={() => setSure(false)} onClick={() => { if (sure) { setSure(false); onConfirm() } else setSure(true) }}>{sure ? confirm : children}</button>
}
export const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => <button type="button" aria-pressed={on} onClick={onClick} className={`btn neu min-h-11 flex-none px-4 ${on ? 'font-semibold' : ''}`}>{children}</button>
