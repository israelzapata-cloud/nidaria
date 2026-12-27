import { useEffect, useRef } from 'react'

/**
 * Parallax con variables CSS: --sy (scroll) y --px/--py (cursor o inclinación del celular, de -1 a 1).
 * Un solo requestAnimationFrame que se detiene cuando no hay movimiento o la portada no está visible.
 */
export function useParallax<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0, seen = true, height = el.offsetHeight
    const tick = () => {
      raf = 0
      x += (tx - x) * 0.09; y += (ty - y) * 0.09
      el.style.setProperty('--px', x.toFixed(4)); el.style.setProperty('--py', y.toFixed(4)); el.style.setProperty('--sy', String(Math.min(scrollY, height)))
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.002) queue()
    }
    const queue = () => { if (!raf && seen) raf = requestAnimationFrame(tick) }
    const clamp = (n: number) => Math.max(-1, Math.min(1, n))
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; tx = clamp((e.clientX / innerWidth) * 2 - 1); ty = clamp((e.clientY / innerHeight) * 2 - 1); queue() }
    const tilt = (e: DeviceOrientationEvent) => { if (e.gamma === null || e.beta === null) return; const nx = clamp(e.gamma / 28), ny = clamp((e.beta - 45) / 32); if (Math.abs(nx - tx) + Math.abs(ny - ty) < 0.06) return; tx = nx; ty = ny; queue() }
    const io = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; queue() })
    io.observe(el)
    // El alto se mide solo cuando cambia: medirlo en cada cuadro frena el desplazamiento.
    const ro = new ResizeObserver(() => { height = el.offsetHeight })
    ro.observe(el)
    addEventListener('scroll', queue, { passive: true })
    addEventListener('pointermove', move, { passive: true })
    // En iPhone el sensor exige un permiso explícito; allí queda solo el parallax de scroll, sin mostrar avisos.
    const needsPermission = 'DeviceOrientationEvent' in window && 'requestPermission' in DeviceOrientationEvent
    if (!needsPermission) addEventListener('deviceorientation', tilt)
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); removeEventListener('scroll', queue); removeEventListener('pointermove', move); removeEventListener('deviceorientation', tilt) }
  }, [])
  return ref
}
