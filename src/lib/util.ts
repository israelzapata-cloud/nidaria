/** Identificador corto. No usa crypto.randomUUID porque falla al abrir el prototipo por IP desde el celular (http). */
export const uid = () => {
  const b = crypto.getRandomValues(new Uint8Array(9))
  return Array.from(b, (n) => n.toString(36).padStart(2, '0')).join('').slice(0, 14)
}
const copFmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })
export const cop = (n: number) => `${n < 0 ? '-' : ''}$${copFmt.format(Math.abs(Math.round(n)))}`
export const copShort = (n: number) => {
  const a = Math.abs(n), s = n < 0 ? '-' : ''
  if (a >= 1e6) return `${s}$${(a / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })}M`
  if (a >= 1e3) return `${s}$${Math.round(a / 1e3)}k`
  return `${s}$${a}`
}
export const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
/** Deja solo dígitos y quita el indicativo 57 de un celular colombiano. */
export const phone10 = (s: string) => s.replace(/\D/g, '').replace(/^57(?=\d{10}$)/, '')
export const digits = (s: string) => Number(s.replace(/\D/g, '')) || 0

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (t: number | Date) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const monthKey = (t: number | Date) => dayKey(t).slice(0, 7)
export const addMonths = (ym: string, n: number) => { const [y, m] = ym.split('-').map(Number) as [number, number]; return monthKey(new Date(y, m - 1 + n, 1)) }
const monthDate = (ym: string) => { const [y, m] = ym.split('-').map(Number) as [number, number]; return new Date(y, m - 1, 1) }
export const monthLabel = (ym: string) => { const s = monthDate(ym).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }); return s[0]!.toUpperCase() + s.slice(1) }
export const monthShort = (ym: string) => monthDate(ym).toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')
/** 2027-03-31 → 31 mar 2027 */
export const dayLabel = (day: string) => { const [y, m, d] = day.split('-').map(Number) as [number, number, number]; return new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) }
export const dateTime = (t: number) => new Date(t).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export const waLink = (number: string, text: string) => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
/** Acepta @usuario, usuario o enlace completo; solo devuelve enlaces https de la red indicada. */
export const socialLink = (net: 'instagram' | 'tiktok', v: string) => {
  const s = v.trim()
  if (!s) return null
  const user = s.replace(/^(https?:\/\/)?(www\.)?(instagram|tiktok)\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0]!
  if (!/^[\w.]+$/.test(user)) return null
  return net === 'instagram' ? `https://www.instagram.com/${user}` : `https://www.tiktok.com/@${user}`
}
