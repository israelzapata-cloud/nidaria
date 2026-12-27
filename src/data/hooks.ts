import { useEffect, useState, useSyncExternalStore } from 'react'
import { store } from './store.ts'

export const useDB = () => useSyncExternalStore(store.subscribe, store.getSnapshot)

/** Resuelve una foto: dirección pública directa, o archivo local o privado que hay que pedir. */
export function useImage(ref: string | undefined) {
  const uploaded = !!ref && /^(img|privado):/.test(ref)
  const [found, setFound] = useState<{ ref: string; url: string | null } | null>(null)
  useEffect(() => {
    if (!ref || !uploaded) return
    let live = true
    store.photoUrl(ref).then((url) => { if (live) setFound({ ref, url }) }, () => { if (live) setFound({ ref, url: null }) })
    return () => { live = false }
  }, [ref, uploaded])
  if (!uploaded) return ref ?? null
  return found?.ref === ref ? found!.url : null
}
