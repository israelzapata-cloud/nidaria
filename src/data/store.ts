import { createSeed, DEFAULT_SETTINGS } from './seed.ts'
import { localUrl, saveLocal } from './images.ts'
import type { Backup, DB, Member, NewOrder, Order, OrderStatus } from './types.ts'
import { syncStock } from '../lib/lots.ts'
import { changeStatus, placeOrder, StoreError } from '../lib/orders.ts'

/**
 * Contrato único entre las pantallas y los datos. Las dos aplicaciones (tienda y panel) solo conocen esto.
 * Con las variables de Supabase en .env.local se usa SupabaseStore; sin ellas, LocalStore guarda todo en el navegador.
 */
export interface DataStore {
  /** true = datos compartidos entre equipos (Supabase); false = solo este navegador. */
  readonly remote: boolean
  getSnapshot(): DB
  subscribe(cb: () => void): () => void
  createOrder(input: NewOrder): Promise<{ code: string; token: string | null }>
  /** Pedido visto por el cliente, que no tiene cuenta: lo identifica el código y el secreto de su enlace. */
  findOrder(code: string, token: string | null): Promise<Order | null>
  attachReceipt(code: string, token: string | null, file: File): Promise<void>
  /** Lo cancela el propio cliente, solo mientras no haya enviado comprobante. Devuelve las unidades. */
  cancelOrder(code: string, token: string | null): Promise<void>
  setOrderStatus(id: string, status: OrderStatus): Promise<void>
  /** Aplica un cambio sobre la versión más reciente de los datos. */
  update(change: (db: DB) => DB): Promise<void>
  savePhoto(file: File): Promise<string>
  photoUrl(ref: string): Promise<string | null>
  getOwner(): string | null
  /** Supabase: correo y contraseña. Local: perfil y PIN. Lanza un error legible si no coincide. */
  signIn(who: string, secret: string): Promise<void>
  signOut(): Promise<void>
  changePassword?(current: string, password: string): Promise<void>
  /** Solo quien administra el equipo. Sin `id` crea la cuenta; con `id` cambia solo los campos que se envían. */
  saveMember?(m: Partial<Member>): Promise<void>
  removeMember?(id: string): Promise<void>
  /** Copias de seguridad que el servidor guarda cada día. Sin `id`, `getBackup` trae los datos de este momento. */
  listBackups?(): Promise<Backup[]>
  getBackup?(id?: number): Promise<{ at: string; data: unknown }>
}

const KEY = 'nidaria.db.v1', SESSION = 'nidaria.session'

/** Las zonas de ejemplo de antes, si nadie las cambió, se reemplazan por las de Cali. */
const zones = (list: DB['settings']['zones']) => (list.every((z) => z.kind) ? list : list.map((z) => z.price).join() === '8000,15000,25000' ? DEFAULT_SETTINGS.zones : list.map((z) => ({ ...z, kind: z.kind ?? (z.id === 'local' ? 'local' as const : 'envio' as const) })))
/** Completa los datos guardados antes de que existieran los lotes, las formas de entrega y la ficha del producto, y descuenta lo que ya venció. */
export const upgrade = (d: DB): DB => ({
  ...d, settings: { ...DEFAULT_SETTINGS, ...d.settings, ...(d.settings.announcement === 'Envíos a toda Colombia' && { announcement: DEFAULT_SETTINGS.announcement }), payment: { ...DEFAULT_SETTINGS.payment, ...d.settings.payment }, zones: zones(d.settings.zones) },
  orders: d.orders.map((o) => ({ ...o, delivery: o.delivery ?? null })),
  products: d.products.map((p) => syncStock({ ...p, usage: p.usage ?? '', ingredients: p.ingredients ?? '', invima: p.invima ?? '', cosmetic: p.cosmetic ?? false, trackLots: p.trackLots ?? false,
    variants: p.variants.map((v) => ({ ...v, price: v.price ?? null, cost: v.cost ?? null, lots: v.lots ?? [] })) })),
})

export class LocalStore implements DataStore {
  readonly remote = false
  private db: DB
  private raw: string | null
  private subs = new Set<() => void>()

  constructor() {
    this.raw = localStorage.getItem(KEY)
    this.db = this.parse(this.raw) ?? createSeed()
    if (!this.parse(this.raw)) this.write(this.db)
    // Otra pestaña (por ejemplo el panel) guardó un cambio: se refleja aquí al instante.
    addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) this.pull() })
  }

  private parse(raw: string | null): DB | null {
    if (!raw) return null
    try { const d = JSON.parse(raw) as DB; return d.version === 1 && Array.isArray(d.products) ? upgrade(d) : null } catch { return null }
  }

  private pull() {
    const raw = localStorage.getItem(KEY)
    if (raw === this.raw) return
    const next = this.parse(raw)
    if (!next) return
    this.raw = raw; this.db = next; this.emit()
  }

  private write(db: DB) {
    const raw = JSON.stringify(db)
    try { localStorage.setItem(KEY, raw) } catch { throw new StoreError('El navegador no dejó guardar: la memoria está llena o bloqueada.') }
    this.raw = raw; this.db = db
  }

  private emit() { this.subs.forEach((f) => f()) }

  getSnapshot = () => this.db
  subscribe = (cb: () => void) => { this.subs.add(cb); return () => { this.subs.delete(cb) } }

  async update(change: (db: DB) => DB) {
    this.pull()
    this.write(change(this.db))
    this.emit()
  }

  async createOrder(input: NewOrder) {
    this.pull()
    const { db, order } = placeOrder(this.db, input)
    this.write(db); this.emit()
    return { code: order.code, token: null }
  }
  async findOrder(code: string) { return this.db.orders.find((o) => o.code === code && o.channel === 'web' && !o.demo) ?? null }
  async attachReceipt(code: string, _token: string | null, file: File) {
    const receipt = await saveLocal(file, 1600)
    await this.update((db) => ({ ...db, orders: db.orders.map((o) => (o.code === code ? { ...o, receipt } : o)) }))
  }
  async cancelOrder(code: string) {
    this.pull()
    const o = await this.findOrder(code)
    if (!o) throw new StoreError('No encontramos ese pedido.')
    if (o.status !== 'cancelado' && (o.status !== 'pendiente' || o.receipt)) throw new StoreError('Este pedido ya tiene un pago en proceso. Escríbenos por WhatsApp para cancelarlo.')
    await this.setOrderStatus(o.id, 'cancelado')
  }
  savePhoto(file: File) { return saveLocal(file, 1200) }
  photoUrl(ref: string) { return localUrl(ref) }

  // El PIN sirve para probar el flujo; NO protege datos.
  getOwner = () => sessionStorage.getItem(SESSION)
  async signIn(id: string, pin: string) {
    if (!this.db.owners.some((o) => o.id === id && o.pin === pin)) throw new StoreError('Ese PIN no es correcto. Intenta de nuevo.')
    sessionStorage.setItem(SESSION, id); this.emit()
  }
  async signOut() { sessionStorage.removeItem(SESSION); this.emit() }

  setOrderStatus(id: string, status: OrderStatus) { return this.update((db) => changeStatus(db, id, status)) }
}

/** Se asigna una sola vez, antes de pintar la primera pantalla (ver main.tsx). */
export let store: DataStore
export async function initStore() {
  const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  store = url && key ? await new (await import('./supabase.ts')).SupabaseStore(url, key).connect() : new LocalStore()
}
