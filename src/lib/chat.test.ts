import { describe, expect, it } from 'vitest'
import { instructions } from '../../server/chat.ts'
import { createSeed } from '../data/seed.ts'
import { chatFacts, guided } from './chat.ts'

const db = createSeed(new Date(2026, 11, 20, 12).getTime()), facts = chatFacts(db)
const ask = (q: string, last?: string[]) => guided(q, facts, last)
const product = (id: string) => facts.products.find((p) => p.id === id)!

describe('asistente sin IA', () => {
  it('contesta envíos con los precios de Ajustes', () => {
    const { text } = ask('¿Cuánto cuesta el envío?')
    expect(text).toContain('$8.000'); expect(text).toContain('$15.000'); expect(text).toContain('$200.000')
  })
  it('contesta pagos, cambios y garantía', () => {
    expect(ask('¿puedo pagar contra entrega?').text).toContain('pagar al recibir')
    expect(ask('¿Hacen cambios?').text).toContain('5 días')
    expect(ask('me llegó rota la taza')).toMatchObject({ person: true })
  })
  it('muestra solo promociones reales con unidades', () => {
    const { products } = ask('¿Qué promociones hay?')
    expect(products.length).toBeGreaterThan(0)
    for (const id of products) expect(product(id).price).toBeLessThan(product(id).before)
  })
  it('respeta el presupuesto, escrito de varias formas', () => {
    for (const q of ['un regalo de menos de 50.000', 'tengo 50 mil para un regalo', 'algo hasta 50k', 'menos de $50000']) {
      const { products } = ask(q)
      expect(products.length, q).toBeGreaterThan(0)
      for (const id of products) expect(product(id).price, q).toBeLessThanOrEqual(50000)
    }
  })
  it('encuentra cada producto por su nombre', () => {
    for (const p of facts.products) expect(ask(`¿Tienen ${p.name}?`).products, p.name).toContain(p.id)
  })
  it('avisa si un producto se agotó', () => { expect(ask(`¿Tienen ${product('060').name}?`).text).toContain('agotó') })
  it('entiende una pregunta que sigue a la anterior', () => { expect(ask('¿y cuánto vale?', ['058']).products).toEqual(['058']) })
  it('pasa a una persona cuando no sabe o se lo piden', () => {
    for (const q of ['quiero hablar con una persona', '¿cuál es la capital de Francia?', '¿dónde va mi pedido?']) expect(ask(q).person, q).toBe(true)
  })
  it('no confunde la tarjeta de pago con la de cumpleaños', () => { expect(ask('¿Se puede pagar con tarjeta?')).toMatchObject({ products: [], text: expect.stringContaining('no tenemos pago con tarjeta') }) })
  it('ordena lo más barato primero', () => {
    const prices = ask('algo barato').products.map((id) => product(id).price)
    expect(prices).toEqual([...prices].sort((a, b) => a - b)); expect(prices[0]).toBe(22000)
  })
  it('saluda sin inventar', () => { expect(ask('hola buenas tardes')).toMatchObject({ products: [], person: false }) })
})
describe('datos para la IA', () => {
  it('reflejan los cambios del panel y ocultan lo inactivo', () => {
    const edited = { ...db, products: db.products.map((p) => (p.id === '058' ? { ...p, active: false } : p.id === '061' ? { ...p, price: 77000, promo: { ...p.promo, active: false } } : p)) }
    const f = chatFacts(edited)
    expect(f.products.some((p) => p.id === '058')).toBe(false)
    expect(guided(`precio de ${product('061').name}`, f).text).toContain('$77.000')
  })
  it('nunca incluyen costos, pedidos ni claves', () => {
    const sent = JSON.stringify(facts) + instructions(facts)
    for (const w of ['"cost"', '"pin"', '1234', '"orders"', '"lots"', 'EJEMPLO-']) expect(sent, w).not.toContain(w)
  })
})
