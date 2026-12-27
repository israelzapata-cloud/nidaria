import { useSyncExternalStore } from 'react'

/** Aviso de Chrome y otros navegadores Android que permite instalar con un botón. Safari no lo tiene: allí son pasos manuales. */
interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let event: InstallEvent | null = null, done = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
// Llega una sola vez y muy pronto, por eso se guarda desde el arranque.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); event = e as InstallEvent; emit() })
addEventListener('appinstalled', () => { event = null; done = true; emit() })

/** La persona ya la tiene abierta como app. */
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const useInstall = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb) } }, () => (done || installed() ? 'installed' : event ? 'ready' : 'manual'))
export async function install() {
  const e = event
  if (!e) return
  event = null
  await e.prompt()
  await e.userChoice
  emit()
}
/** El iPad se presenta como Mac, pero tiene pantalla táctil. */
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
