import { useEffect, useRef, useState } from 'react'
import type { MonthSummary } from '../lib/accounting.ts'
import { cop, copShort, monthLabel, monthShort } from '../lib/util.ts'

// Par validado para daltonismo y contraste sobre la superficie oscura del panel.
const IN = '#c78a1e', OUT = '#4a8fd0', H = 230, TOP = 22, BOTTOM = 30, LEFT = 50
const nice = (n: number) => { const p = 10 ** Math.floor(Math.log10(n)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((k) => k >= n) ?? n }
const bar = (x: number, y: number, w: number, h: number) => { const r = Math.min(4, h, w / 2); return `M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y + h}z` }

/** Columnas por mes: lo vendido frente a lo gastado (costo de productos + gastos). */
export function MonthsChart({ data, selected }: { data: MonthSummary[]; selected: string }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(600), [hover, setHover] = useState<number | null>(null)
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(260, e!.contentRect.width))); ro.observe(el); return () => ro.disconnect() }, [])
  const out = (m: MonthSummary) => m.cogs + m.expenses
  const max = nice(Math.max(1000, ...data.flatMap((m) => [m.revenue, out(m)]))), plot = H - TOP - BOTTOM, y = (v: number) => TOP + plot * (1 - v / max)
  const slot = (w - LEFT) / data.length, bw = Math.min(24, slot * 0.3), on = hover === null ? null : data[hover]!
  const key = (c: string, t: string) => <span className="inline-flex items-center gap-2"><span className="size-3 rounded-[3px]" style={{ background: c }} />{t}</span>
  return (
    <div>
      <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">{key(IN, 'Ventas')}{key(OUT, 'Costos y gastos')}</p>
      <div ref={box} className="relative" onPointerLeave={() => setHover(null)}>
        <svg width={w} height={H} className="block max-w-full" role="img" aria-label={`Ventas frente a costos y gastos de ${data.length} meses. Los valores están en la tabla de abajo.`}>
          {[0, 0.5, 1].map((t) => <g key={t}><line x1={LEFT} x2={w} y1={y(max * t)} y2={y(max * t)} stroke="#28413e" /><text x={LEFT - 8} y={y(max * t) + 4} textAnchor="end" fontSize="12" fill="#a9bbb5">{copShort(max * t)}</text></g>)}
          {data.map((m, i) => {
            const cx = LEFT + slot * (i + 0.5)
            return (
              <g key={m.month} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
                <rect x={cx - slot / 2} y={0} width={slot} height={H} fill={hover === i ? 'rgb(255 255 255 / .05)' : 'transparent'} />
                {m.revenue > 0 && <path d={bar(cx - bw - 1, y(m.revenue), bw, y(0) - y(m.revenue))} fill={IN} />}
                {out(m) > 0 && <path d={bar(cx + 1, y(out(m)), bw, y(0) - y(out(m)))} fill={OUT} />}
                {m.month === selected && m.revenue > 0 && hover === null && <text x={cx - 1} y={y(Math.max(m.revenue, out(m))) - 7} textAnchor="middle" fontSize="12" fontWeight="600" fill="#f2eee5">{copShort(m.revenue)}</text>}
                <text x={cx} y={H - 9} textAnchor="middle" fontSize="13" fill={m.month === selected ? '#f2eee5' : '#a9bbb5'} fontWeight={m.month === selected ? 600 : 400}>{monthShort(m.month)}</text>
              </g>
            )
          })}
        </svg>
        {on && hover !== null && (
          <div className="pointer-events-none absolute top-0 z-10 w-44 rounded-xl bg-tinto px-3 py-2 text-sm text-nube shadow-lg" style={{ left: Math.min(Math.max(0, LEFT + slot * (hover + 0.5) - 88), w - 176) }}>
            <p className="font-medium">{monthLabel(on.month)}</p>
            {[['Ventas', on.revenue], ['Costos', on.cogs], ['Gastos', on.expenses], ['Ganancia', on.profit]].map(([k, v]) => <p key={k} className="flex justify-between tabular-nums"><span>{k}</span><span>{cop(v as number)}</span></p>)}
          </div>
        )}
      </div>
      <details className="mt-3"><summary className="min-h-10 py-2 text-vino underline underline-offset-4">Ver los números</summary>
        <div className="overflow-x-auto"><table className="w-full min-w-md text-right tabular-nums"><thead><tr className="text-sm text-humo"><th className="py-1 text-left font-normal">Mes</th><th className="font-normal">Ventas</th><th className="font-normal">Costos</th><th className="font-normal">Gastos</th><th className="font-normal">Ganancia</th></tr></thead><tbody>{data.map((m) => <tr key={m.month} className="border-t border-linea"><th scope="row" className="py-2 text-left font-normal">{monthLabel(m.month)}</th><td>{cop(m.revenue)}</td><td>{cop(m.cogs)}</td><td>{cop(m.expenses)}</td><td className="font-medium">{cop(m.profit)}</td></tr>)}</tbody></table></div>
      </details>
    </div>
  )
}
