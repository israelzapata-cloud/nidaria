import { beforeEach, expect, it, vi } from 'vitest'

/** Supabase simulado: responde el catálogo y los datos privados hasta que se «corta» internet. */
const net = { down: false }, calls: { signIn: object[]; update: object[]; removed: string[] } = { signIn: [], update: [], removed: [] }
const product = (id: string, active: boolean) => ({ id, ref: id, name: id, category_id: 'c', description: '', images: [], variant_kind: null, variants: [{ id: `${id}-0`, name: '', stock: 1, position: 0 }], price: 100, promo_active: false, promo_type: 'percent', promo_value: 0, is_new: false, active, created_at: '2026-01-01', cost_pending: false, stock_pending: false })
const TABLES: Record<string, unknown> = {
  products: [product('visible', true), product('oculto', false)], categories: [], shipping_zones: [{ id: 'z', name: 'Z', detail: '', price: 1, position: 1, active: false }], settings: { free_shipping_from: 0, data: {} },
  product_costs: [{ product_id: 'visible', cost: 55 }], expenses: [], owners: [{ user_id: 'u1', name: 'Titular', email: 'n@prueba.test', admin: true, active: true }],
  variant_costs: [{ variant_id: 'visible-0', cost: 44 }], lots: [{ id: 'l', variant_id: 'visible-0', code: 'SECRETO', expires: null, qty: 1, created_at: '2026-01-01' }],
  orders: [{ id: 'o1', code: 'EN1', created_at: '2026-01-01', channel: 'web', status: 'pendiente', customer_name: 'Clienta', phone: '3000000000', city: 'Cali', address: 'Calle 1', notes: '', subtotal: 1, shipping: 0, total: 1, zone_name: 'Z', payment_method: 'nequi', payment_via: 'transferencia', receipt_path: null, order_items: [] }],
}
const query = (table: string) => { const q = { select: () => q, order: () => q, range: () => q, single: () => q, then: (ok: (v: object) => unknown) => Promise.resolve(net.down ? { data: null, error: { message: 'Failed to fetch' } } : { data: TABLES[table], error: null }).then(ok) }; return q }
const channel = { on: () => channel, subscribe: () => channel }
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({
  from: query, channel: () => channel, removeChannel: async () => {},
  rpc: async (f: string) => ({ data: f === 'stale_receipts' ? ['viejo'] : null, error: null }),
  storage: { from: () => ({ remove: async (n: string[]) => { calls.removed.push(...n) } }) },
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'n@prueba.test' } } } }), onAuthStateChange: () => {}, signOut: async () => ({ error: null }),
    signInWithPassword: async (x: { password: string }) => { calls.signIn.push(x); return x.password === 'actual123' ? { data: {}, error: null } : { data: {}, error: { code: 'invalid_credentials', message: '' } } },
    updateUser: async (x: object) => { calls.update.push(x); return { error: null } },
  },
}) }))

const saved = new Map<string, string>()
beforeEach(() => {
  net.down = false; saved.clear(); calls.signIn = []; calls.update = []; calls.removed = []
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v), removeItem: (k: string) => saved.delete(k) })
  vi.stubGlobal('location', { pathname: '/admin' }); vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' }); vi.stubGlobal('addEventListener', () => {})
})
const panel = async () => { const { SupabaseStore } = await import('./supabase.ts'); return new SupabaseStore('https://x.test', 'k').connect() }

it('salir borra de la pantalla los datos privados aunque no haya internet', async () => {
  const s = await panel()
  expect(s.getOwner()).toBe('u1'); expect(s.getSnapshot().orders).toHaveLength(1); expect(calls.removed).toEqual(['viejo'])
  expect(s.getSnapshot().products.find((p) => p.id === 'visible')!.variants[0]).toMatchObject({ cost: 44, lots: [{ code: 'SECRETO' }] })
  expect([...saved.values()].join()).not.toMatch(/SECRETO|"cost"/)
  net.down = true
  await s.signOut()
  expect(s.getOwner()).toBeNull()
  expect(s.getSnapshot()).toMatchObject({ orders: [], expenses: [], owners: [], products: [{ id: 'visible', cost: 0, variants: [{ cost: null, lots: [] }] }] })
  expect(saved.size).toBe(0)
})
it('la copia guardada en el navegador no incluye productos ni zonas ocultas', async () => {
  await panel()
  expect([...saved.values()].join()).toContain('visible'); expect([...saved.values()].join()).not.toContain('oculto')
  expect(JSON.parse([...saved.values()][0]!).zones).toEqual([])
})
it('cambiar la contraseña exige la actual', async () => {
  const s = await panel()
  await expect(s.changePassword('otra', 'nueva12345')).rejects.toThrow(/actual no es correcta/)
  expect(calls.update).toEqual([])
  await s.changePassword('actual123', 'nueva12345')
  expect(calls.update).toEqual([{ password: 'nueva12345', current_password: 'actual123' }])
})
