import { useEffect, useRef, useSyncExternalStore } from 'react'

let msg: { id: number; text: string; bad: boolean } | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const subs = new Set<() => void>()
const set = (m: typeof msg) => { msg = m; subs.forEach((f) => f()) }

export function toast(text: string, bad = false) {
  set({ id: Date.now(), text, bad })
  clearTimeout(timer)
  timer = setTimeout(() => set(null), bad ? 5000 : 2800)
}
/** Ejecuta un guardado y muestra el error en palabras si falla. Devuelve true si salió bien. */
export async function attempt(fn: () => Promise<unknown>, ok?: string): Promise<boolean> {
  try { await fn(); if (ok) toast(ok); return true } catch (e) { toast(e instanceof Error ? e.message : 'Algo salió mal. Intenta de nuevo.', true); return false }
}

export function Toaster() {
  const m = useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb) } }, () => msg)
  const ref = useRef<HTMLDivElement>(null)
  // Como popover queda por encima de los <dialog> abiertos; reabrirlo lo pone de último en la capa superior.
  useEffect(() => {
    const el = ref.current
    if (!el || !m) return
    el.showPopover?.()
    return () => el.hidePopover?.()
  }, [m])
  return (
    <div ref={ref} popover="manual" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-auto bottom-[calc(6rem+var(--abajo))] m-0 h-auto w-auto justify-center overflow-visible border-0 bg-transparent px-4 open:flex">
      {m && <p key={m.id} className={`sheet-in rounded-2xl px-5 py-3 text-center font-medium shadow-2xl ${m.bad ? 'bg-[#7c231b] text-nube' : 'bg-tinta text-tinto'}`}>{m.text}</p>}
    </div>
  )
}
