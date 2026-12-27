export type VariantKind = 'Talla' | 'Color' | 'Aroma' | 'Presentación'
/** Mercancía recibida de una sola vez. `expires` (AAAA-MM-DD) es `null` si el envase no trae fecha. */
export interface Lot { id: string; code: string; expires: string | null; qty: number }
/** `price` y `cost` en `null` = los del producto. `lots` solo se usa si el producto lleva lotes, y nunca llega a los clientes. */
export interface Variant { id: string; name: string; stock: number; price: number | null; cost: number | null; lots: Lot[] }
export interface Promo { active: boolean; type: 'percent' | 'price'; value: number }

export interface Product {
  id: string
  ref: string
  name: string
  category: string
  description: string
  /** Modo de uso, ingredientes y notificación sanitaria del INVIMA. Vacíos = falta el dato, y la tienda no los muestra. */
  usage: string
  ingredients: string
  invima: string
  /** `false` en accesorios: no llevan ingredientes ni INVIMA. */
  cosmetic: boolean
  /** 1 a 3 fotos. Rutas públicas (/productos/x.webp) o `img:<id>` para las subidas desde el panel. */
  images: string[]
  /** `null` = producto sin variantes (guarda una sola variante interna llamada "Única"). */
  variantKind: VariantKind | null
  variants: Variant[]
  price: number
  cost: number
  /** Lleva lotes y vencimientos: las unidades de cada opción son la suma de sus lotes vigentes. */
  trackLots: boolean
  promo: Promo
  isNew: boolean
  active: boolean
  createdAt: number
  /** Datos de ejemplo que las dueñas aún deben confirmar. Se apagan al guardar el dato real. */
  pending: { cost: boolean; stock: boolean }
}

export interface Category { id: string; name: string; adult: boolean }

/** `local` = domicilio en la ciudad del negocio; `recoger` = en el local; `envio` = otros municipios, por transportadora. */
export type DeliveryKind = 'local' | 'recoger' | 'envio'
export type OrderStatus = 'pendiente' | 'pagado' | 'enviado' | 'entregado' | 'cancelado'
export type PaymentMethod = 'nequi' | 'bancolombia' | 'pse' | 'efectivo'
export interface OrderLine { productId: string; variantId: string; name: string; variant: string; qty: number; price: number; cost: number; /** De qué lotes salió. */ lots?: Lot[] }
export interface Customer { name: string; phone: string; city: string; address: string; notes: string }

export interface Order {
  id: string
  code: string
  createdAt: number
  channel: 'web' | 'manual'
  status: OrderStatus
  customer: Customer
  lines: OrderLine[]
  subtotal: number
  zoneName: string
  /** `null` en ventas de mostrador. */
  delivery: DeliveryKind | null
  shipping: number
  total: number
  payment: { method: PaymentMethod; via: 'transferencia' | 'pasarela' }
  receipt: string | null
  demo?: boolean
}

export interface Expense {
  id: string
  concept: string
  category: string
  amount: number
  /** AAAA-MM-DD. En gastos fijos es el mes desde el que se repite. */
  date: string
  recurring: boolean
  /** Último mes (AAAA-MM) en que cuenta un gasto fijo; `null` = sigue vigente. */
  until: string | null
  demo?: boolean
}

export interface ShippingZone { id: string; kind: DeliveryKind; name: string; detail: string; price: number; active: boolean }
export type PaymentMode = 'transfer' | 'gateway' | 'both'
/** Persona con acceso al panel. `pin` solo existe en modo local; correo y permisos, solo con Supabase. */
export interface Owner { id: string; name: string; pin: string; email?: string; admin?: boolean; active?: boolean }
export interface Member { id?: string; name: string; email: string; admin: boolean; active: boolean; password?: string }

export interface Settings {
  storeName: string
  tagline: string
  announcement: string
  whatsapp: string
  whatsapp2: string
  instagram: string
  tiktok: string
  /** Ciudad del negocio: es la de los domicilios. Dirección y horario, para quien recoge. */
  city: string
  address: string
  hours: string
  zones: ShippingZone[]
  /** Subtotal desde el que el envío es gratis. 0 = sin envío gratis. */
  freeShippingFrom: number
  /** `cash`: pagar al recibir, en domicilios locales y al recoger. */
  payment: { cash: boolean; mode: PaymentMode; provider: 'wompi' | 'epayco'; nequi: string; bancolombia: string; holder: string }
  policies: { exchanges: string; warranty: string; shipping: string; privacy: string }
  lowStock: number
  /** Días antes del vencimiento en que el panel empieza a avisar. */
  expiryDays: number
  hideSoldOut: boolean
}

export interface DB {
  version: 1
  products: Product[]
  categories: Category[]
  orders: Order[]
  expenses: Expense[]
  settings: Settings
  owners: Owner[]
  seq: number
}

export interface Backup { id: number; at: string; kind: string }

export interface NewOrder {
  channel: Order['channel']
  customer: Customer
  lines: { productId: string; variantId: string; qty: number; price?: number }[]
  zoneId: string | null
  payment: Order['payment']
  /** El cliente autorizó el uso de sus datos. Obligatorio en pedidos de la tienda. */
  consent?: boolean
  createdAt?: number
  /** Solo en pedidos que anota el equipo. Sin él, la venta ya se pagó y se entregó. */
  status?: 'pendiente' | 'pagado' | 'entregado'
}
