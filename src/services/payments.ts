import type { DeliveryKind, PaymentMethod, Settings } from '../data/types.ts'

export interface PayOption { method: PaymentMethod; via: 'transferencia' | 'pasarela'; title: string; detail: string }

/** Opciones de pago según la modalidad elegida en Ajustes. PSE solo existe con pasarela, y esta solo si está conectada (`online`). */
export function payOptions(s: Settings['payment'], online: boolean, delivery?: DeliveryKind): PayOption[] {
  const brand = s.provider === 'wompi' ? 'Wompi' : 'ePayco'
  // Quien compra de otro municipio paga antes: no hay quién le cobre al entregar.
  const cash: PayOption[] = s.cash && delivery !== 'envio' ? [{ method: 'efectivo', via: 'transferencia', title: 'Pagar al recibir', detail: delivery === 'recoger' ? 'En efectivo, en el local' : 'En efectivo, cuando te lo entreguemos' }] : []
  // Solo se ofrecen las cuentas que el negocio escribió. Si aún no hay ninguna, salen las dos y los datos se dan por WhatsApp.
  const accounts: PayOption[] = [
    { method: 'nequi', via: 'transferencia', title: 'Nequi', detail: 'Transfieres y nos envías el comprobante por WhatsApp' },
    { method: 'bancolombia', via: 'transferencia', title: 'Bancolombia', detail: 'Transfieres y nos envías el comprobante por WhatsApp' },
  ]
  const ready = accounts.filter((o) => (o.method === 'nequi' ? s.nequi : s.bancolombia).trim()), transfer = ready.length ? ready : accounts
  const gateway: PayOption[] = [
    { method: 'pse', via: 'pasarela', title: 'PSE', detail: `Pago en línea desde tu banco, con ${brand}` },
    { method: 'nequi', via: 'pasarela', title: 'Nequi en línea', detail: `Apruebas el pago en tu app, con ${brand}` },
    { method: 'bancolombia', via: 'pasarela', title: 'Botón Bancolombia', detail: `Pago en línea, con ${brand}` },
  ]
  return [...cash, ...(s.mode === 'transfer' || !online ? transfer : s.mode === 'gateway' ? gateway : [...transfer, gateway[0]!])]
}
export const METHOD_LABEL: Record<PaymentMethod, string> = { nequi: 'Nequi', bancolombia: 'Bancolombia', pse: 'PSE', efectivo: 'Efectivo' }

/**
 * Con pasarela real, el pago se confirma por webhook en el servidor (nunca desde el navegador) y la firma
 * de integridad se genera allí. En el prototipo la página del pedido ofrece una simulación rotulada.
 */
export const gatewayReady = () => Boolean(import.meta.env.VITE_WOMPI_PUBLIC_KEY || import.meta.env.VITE_EPAYCO_PUBLIC_KEY)
