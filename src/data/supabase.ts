import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'
import { StoreError } from '../lib/orders.ts'
import { PANEL, SHOP } from '../lib/site.ts'
import { uid } from '../lib/util.ts'
import { shrink } from './images.ts'
import { diffOps, insidePart, PRIVATE_FILE, privatePart, publicPart, trackedOrder, type OrderRow, type PrivateRows, type PublicRows, type TrackedOrder } from './rows.ts'
import { DEFAULT_SETTINGS } from './seed.ts'
import type { DataStore } from './store.ts'
import type { Backup, DB, Member, NewOrder, OrderStatus } from './types.ts'

const EMPTY: DB = { version: 1, products: [], categories: [], orders: [], expenses: [], settings: DEFAULT_SETTINGS, owners: [], seq: 0 }

/** Última tienda vista, solo datos públicos: al volver se pinta al instante mientras llega la versión actual. */
const SAVED = 'nidaria.tienda.v1'
const readSaved = () => { try { return publicPart(JSON.parse(localStorage.getItem(SAVED) ?? '') as PublicRows, DEFAULT_SETTINGS) } catch { return null } }
const keep = (r: PublicRows) => { try { localStorage.setItem(SAVED, JSON.stringify(r)) } catch { /* sin espacio: la próxima visita solo tarda un poco más */ } }

/** Convierte un error de Supabase en una frase para la persona. Los mensajes de nuestras funciones (P0001) ya vienen listos. */
function explain(e: { message: string; code?: string }): StoreError {
  if (e.code === 'P0001') return new StoreError(e.message)
  if (e.code === '42501' || e.code === 'PGRST301' || e.code === 'PGRST303') return new StoreError('Tu sesión terminó. Sal del panel y vuelve a entrar.')
  if (e.code === '23503') return new StoreError('No se puede: hay productos que todavía lo usan.')
  if (/fetch|network|load failed/i.test(e.message)) return new StoreError('Sin conexión. Revisa tu internet e intenta de nuevo.')
  console.warn('Supabase:', e.code, e.message)
  return new StoreError('No se pudo guardar. Intenta de nuevo.')
}
/** Espera una consulta y lanza el error en palabras. */
async function ask<T>(q: PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>): Promise<T> {
  const { data, error } = await q
  if (error) throw explain(error)
  return data as T
}

export class SupabaseStore implements DataStore {
  readonly remote = true
  private db = EMPTY
  private owner: string | null = null
  /** Sesión con la que hay que cargar; `owner` solo se llena cuando el servidor confirma el acceso. */
  private user: string | null = null
  private subs = new Set<() => void>()
  private sb: SupabaseClient
  private panel: RealtimeChannel | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private writing = 0
  private version = 0
  private loadedAt = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private links = new Map<string, { url: string; until: number }>()

  constructor(url: string, key: string) {
    // La tienda publicada no maneja cuentas: tampoco usa una sesión que haya quedado de cuando el panel estaba en la misma dirección.
    if (SHOP) for (const k of Object.keys(localStorage)) if (/^sb-.+-auth-token/.test(k)) localStorage.removeItem(k)
    this.sb = createClient(url, key, SHOP ? { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } } : undefined)
  }

  async connect() {
    const start = async () => { const { data } = await this.sb.auth.getSession(); await this.load(data.session?.user.id ?? null) }
    const again = () => { start().catch(() => { setTimeout(again, 5000) }) }
    // El panel siempre espera los datos actuales; la tienda puede abrir con los últimos que vio.
    const saved = PANEL || location.pathname.startsWith('/admin') ? null : readSaved()
    if (saved) { this.set({ ...EMPTY, ...saved }); again() } else await start()
    this.sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT' && this.user) setTimeout(() => this.leave(), 0) })
    let first = true
    this.sb.channel('tienda')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pulse' }, () => this.refresh())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'variants' }, ({ new: v }) => this.setStock(v['id'] as string, v['stock'] as number))
      // Al reconectar se recarga, por si se perdió algún aviso mientras no había señal.
      .subscribe((s) => { if (s === 'SUBSCRIBED') { if (!first) this.refresh(); first = false } })
    const wake = () => { if (document.visibilityState === 'visible' && Date.now() - this.loadedAt > 20_000) this.refresh() }
    document.addEventListener('visibilitychange', wake)
    addEventListener('online', () => this.refresh())
    return this
  }

  private set(db: DB) { this.db = db; this.subs.forEach((f) => f()) }
  private refresh() { clearTimeout(this.timer); this.timer = setTimeout(() => void this.load(this.user).catch(() => {}), 250) }
  private setStock(id: string, stock: number) {
    const p = this.db.products.find((x) => x.variants.some((v) => v.id === id && v.stock !== stock))
    if (p) this.set({ ...this.db, products: this.db.products.map((x) => (x === p ? { ...p, variants: p.variants.map((v) => (v.id === id ? { ...v, stock } : v)) } : x)) })
  }

  private async everyOrder() {
    const all: OrderRow[] = []
    for (;;) {
      const page = await ask<OrderRow[]>(this.sb.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).order('id').range(all.length, all.length + 499))
      all.push(...page)
      if (page.length < 500) return all
    }
  }
  /** Trae todo de nuevo. Si mientras tanto se guardó algo, descarta la respuesta: al terminar de guardar se vuelve a pedir. */
  private async load(user: string | null) {
    const v = ++this.version, { sb } = this
    this.user = user
    const [products, categories, zones, settings, priv] = await Promise.all([
      ask<PublicRows['products']>(sb.from('products').select('*, variants(id, name, stock, price, position)')), ask<PublicRows['categories']>(sb.from('categories').select('*')),
      ask<PublicRows['zones']>(sb.from('shipping_zones').select('*')), ask<PublicRows['settings']>(sb.from('settings').select('*').single()),
      user ? Promise.all([ask<PrivateRows['costs']>(sb.from('product_costs').select('*')), this.everyOrder(), ask<PrivateRows['expenses']>(sb.from('expenses').select('*').order('created_at', { ascending: false })), ask<PrivateRows['owners']>(sb.from('owners').select('*')),
        ask<PrivateRows['variantCosts']>(sb.from('variant_costs').select('*')), ask<PrivateRows['lots']>(sb.from('lots').select('*'))]) : null,
    ])
    if (v !== this.version) return
    this.loadedAt = Date.now()
    const [costs, orders, expenses, owners, variantCosts, lots] = priv ?? [[], [], [], [], [], []], inside = { costs, variantCosts, lots }
    // Tener una cuenta no basta: solo entra quien está en la lista de dueñas.
    this.owner = this.user = owners.some((o) => o.user_id === user) ? user : null
    keep({ products: products.filter((p) => p.active), categories, zones: zones.filter((z) => z.active), settings })
    this.listen()
    this.set({ ...EMPTY, ...publicPart({ products, categories, zones, settings }, DEFAULT_SETTINGS, insidePart(inside)), ...privatePart({ ...inside, orders, expenses, owners }) })
  }
  /** Cierra el panel en el acto, sin esperar a internet: primero borra de la pantalla todo lo privado y después recarga la tienda. */
  private leave() {
    this.version++
    this.owner = this.user = null
    this.links.clear(); this.listen()
    try { localStorage.removeItem(SAVED) } catch { /* sin acceso al almacenamiento no hay nada guardado */ }
    const { products, categories, settings } = this.db
    this.set({ ...EMPTY, categories, products: products.filter((p) => p.active).map((p) => ({ ...p, cost: 0, variants: p.variants.map((v) => ({ ...v, cost: null, lots: [] })) })), settings: { ...settings, zones: settings.zones.filter((z) => z.active) } })
    this.loadedAt = 0
    this.refresh()
  }
  /** Borra los comprobantes que ya no sirven (lo decide el servidor). Si falla, se intenta la próxima vez que se entre al panel. */
  private async tidy() {
    const { data } = await this.sb.rpc('stale_receipts')
    if (Array.isArray(data) && data.length) await this.sb.storage.from('comprobantes').remove(data as string[])
  }
  private listen() {
    if (this.owner && !this.panel) {
      this.panel = this.sb.channel('panel')
      for (const table of ['orders', 'expenses', 'product_costs', 'variant_costs', 'lots']) this.panel.on('postgres_changes', { event: '*', schema: 'public', table }, () => this.refresh())
      this.panel.subscribe()
      void this.tidy().catch(() => {})
    } else if (!this.owner && this.panel) { void this.sb.removeChannel(this.panel); this.panel = null }
  }

  getSnapshot = () => this.db
  subscribe = (cb: () => void) => { this.subs.add(cb); return () => { this.subs.delete(cb) } }
  getOwner = () => this.owner

  async signIn(email: string, password: string) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error.code === 'invalid_credentials' ? new StoreError('Correo o contraseña incorrectos.') : error.status === 429 ? new StoreError('Demasiados intentos. Espera unos minutos.') : explain(error)
    await this.load(data.user.id)
    if (!this.owner) { await this.sb.auth.signOut(); throw new StoreError('Esta cuenta no tiene acceso al panel.') }
    // Pide al celular que no borre la sesión guardada cuando le falte espacio.
    navigator.storage?.persist?.().catch(() => {})
  }
  async signOut() { this.leave(); await this.sb.auth.signOut({ scope: 'local' }); this.refresh() }
  /** Pide la contraseña actual: un celular desbloqueado no basta para quedarse con la cuenta. */
  async changePassword(current: string, password: string) {
    const { data } = await this.sb.auth.getSession(), email = data.session?.user.email
    if (!email) throw new StoreError('Tu sesión terminó. Sal del panel y vuelve a entrar.')
    const check = await this.sb.auth.signInWithPassword({ email, password: current })
    if (check.error) throw check.error.code === 'invalid_credentials' ? new StoreError('La contraseña actual no es correcta.') : check.error.status === 429 ? new StoreError('Demasiados intentos. Espera unos minutos.') : explain(check.error)
    const { error } = await this.sb.auth.updateUser({ password, current_password: current })
    if (error) throw error.code === 'same_password' ? new StoreError('Escribe una contraseña distinta a la actual.') : error.code === 'weak_password' ? new StoreError('Usa una contraseña más larga y difícil de adivinar.') : explain(error)
  }

  /** Las cuentas se gestionan en el servidor (supabase/functions/equipo): ahí se comprueba que quien pide sea administrador. */
  private async team(body: object) {
    const { error } = await this.sb.functions.invoke('equipo', { body })
    if (error) {
      const said = error.context instanceof Response ? ((await error.context.json().catch(() => null)) as { error?: string } | null)?.error : null
      throw said ? new StoreError(said) : explain({ message: 'fetch' })
    }
    await this.load(this.owner)
  }
  saveMember = (m: Partial<Member>) => this.team({ action: m.id ? 'update' : 'create', ...m })
  removeMember = (id: string) => this.team({ action: 'delete', id })
  listBackups = () => ask<Backup[]>(this.sb.rpc('list_backups'))
  getBackup = (id?: number) => ask<{ at: string; data: unknown }>(this.sb.rpc('get_backup', { p_id: id ?? null }))

  /** Muestra el cambio de inmediato y lo guarda en orden. Si falla, vuelve a lo que diga el servidor. */
  async update(change: (db: DB) => DB) {
    const before = this.db, after = change(before), ops = diffOps(before, after)
    if (!ops.length) return
    this.version++; this.writing++
    this.set(after)
    const job = this.queue.then(() => ask(this.sb.rpc('save_changes', { p_ops: ops })))
    this.queue = job.catch(() => {})
    try { await job } finally {
      this.version++
      if (!--this.writing) this.refresh()
    }
  }
  async setOrderStatus(id: string, status: OrderStatus) { await ask(this.sb.rpc('set_order_status', { p_id: id, p_status: status })); await this.load(this.owner) }

  async createOrder(o: NewOrder) {
    if (o.channel === 'manual') {
      const code = await ask<string>(this.sb.rpc('register_order', { p_customer: o.customer, p_items: o.lines.map((l) => ({ variant: l.variantId, qty: l.qty, price: l.price ?? null })), p_zone: o.zoneId, p_method: o.payment.method, p_status: o.status ?? 'entregado', p_at: new Date(o.createdAt ?? Date.now()).toISOString() }))
      await this.load(this.owner)
      return { code, token: null }
    }
    const r = await ask<{ code: string; token: string }>(this.sb.rpc('create_order', { p_customer: { ...o.customer, consent: o.consent === true }, p_items: o.lines.map((l) => ({ variant: l.variantId, qty: l.qty })), p_zone: o.zoneId, p_method: o.payment.method, p_via: o.payment.via }))
    this.refresh()
    return r
  }
  async findOrder(code: string, token: string | null) {
    if (!token || !/^[0-9a-f-]{36}$/i.test(token)) return null
    const o = await ask<TrackedOrder | null>(this.sb.rpc('get_order', { p_code: code, p_token: token }))
    return o && trackedOrder(o)
  }
  async attachReceipt(code: string, token: string | null, file: File) {
    const blob = await shrink(file, 1600)
    const { error } = await this.sb.storage.from('comprobantes').upload(`${code}/${token}/comprobante`, blob, { contentType: blob.type })
    // Si la imagen ya había llegado en un intento anterior, solo falta anotarla en el pedido.
    if (error && !/exists|duplicate/i.test(error.message)) throw /fetch|network|load failed/i.test(error.message) ? explain(error) : new StoreError('No pudimos subir el comprobante. Envíalo por WhatsApp.')
    await ask(this.sb.rpc('attach_receipt', { p_code: code, p_token: token }))
  }
  async cancelOrder(code: string, token: string | null) { await ask(this.sb.rpc('cancel_order', { p_code: code, p_token: token })); this.refresh() }
  async savePhoto(file: File) {
    const blob = await shrink(file, 1200), path = `${uid()}.${blob.type.split('/')[1]}`, bucket = this.sb.storage.from('productos')
    const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
    if (error) throw explain(error)
    return bucket.getPublicUrl(path).data.publicUrl
  }
  async photoUrl(ref: string) {
    const hit = this.links.get(ref)
    if (hit && hit.until > Date.now()) return hit.url
    const { data } = await this.sb.storage.from('comprobantes').createSignedUrl(ref.slice(PRIVATE_FILE.length), 3600)
    if (!data) return null
    this.links.set(ref, { url: data.signedUrl, until: Date.now() + 3_000_000 })
    return data.signedUrl
  }
}
