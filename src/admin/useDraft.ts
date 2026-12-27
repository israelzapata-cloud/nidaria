import { useEffect, useRef, useState } from 'react'
import { merge3 } from '../lib/merge.ts'

/**
 * Borrador de un formulario que sigue recibiendo los cambios de la otra dueña en los campos que no se han tocado.
 * `resolve` aplica el borrador sobre la versión más reciente al momento de guardar.
 */
export function useDraft<T>(now: T, merge: (now: T, base: T, mine: T) => T = merge3) {
  const [s, setS] = useState({ base: now, mine: now }), latest = useRef(now)
  // Al llegar una versión nueva, el borrador se rebasa sobre ella: lo ya guardado deja de contar como editado.
  useEffect(() => {
    latest.current = now
    setS((p) => (p.base === now ? p : { base: now, mine: merge(now, p.base, p.mine) }))
  }, [now, merge])
  const set = (fn: (v: T) => T) => setS((p) => ({ base: latest.current, mine: fn(merge(latest.current, p.base, p.mine)) }))
  return { value: merge(now, s.base, s.mine), set, resolve: (current: T) => merge(current, s.base, s.mine) }
}
