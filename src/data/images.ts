/** Preparación de fotos, y su almacenamiento local (IndexedDB) cuando no hay Supabase configurado. */
const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('nidaria-img', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('img')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
const run = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
  const db = await open()
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction('img', mode), q = fn(tx.objectStore('img'))
      tx.oncomplete = () => ok(q.result); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error)
    })
  } finally { db.close() }
}

const cache = new Map<string, string>()
export async function localUrl(ref: string): Promise<string | null> {
  const hit = cache.get(ref)
  if (hit) return hit
  const blob = await run<Blob | undefined>('readonly', (s) => s.get(ref))
  if (!blob) return null
  const url = URL.createObjectURL(blob)
  cache.set(ref, url)
  return url
}

/** createImageBitmap es lo más rápido; <img> es el respaldo para formatos que solo abre así, como HEIC en iPhone. */
async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { /* se intenta con <img> */ }
  const url = URL.createObjectURL(file), img = new Image()
  img.src = url
  try { await img.decode(); return img } catch { throw new Error('No pudimos leer esa imagen. Prueba con JPG o PNG.') } finally { URL.revokeObjectURL(url) }
}
const encode = (c: HTMLCanvasElement, type: string) => new Promise<Blob | null>((ok) => c.toBlob(ok, type, 0.84))

/** Reduce la foto del celular antes de guardarla: WebP, o JPG en Safari, que no sabe crear WebP y devolvería un PNG muy pesado. */
export async function shrink(file: File, max: number): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Elige una imagen (JPG, PNG o WebP).')
  const bmp = await decode(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  g.drawImage(bmp, 0, 0, c.width, c.height)
  if ('close' in bmp) bmp.close()
  let blob = await encode(c, 'image/webp')
  if (blob?.type !== 'image/webp') blob = await encode(c, 'image/jpeg')
  if (!blob) throw new Error('No pudimos preparar esa imagen.')
  return blob
}
export async function saveLocal(file: File, max: number): Promise<string> {
  const blob = await shrink(file, max)
  const ref = `img:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  await run('readwrite', (s) => s.put(blob, ref))
  return ref
}
