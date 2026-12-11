import { BRAND, SEQ, dec1, num } from "./theme"
import { formatDay } from "../charts/chartTheme"

/** Gráficas SVG de servidor (sin JS en el navegador). Cada una con su propia escala y un resumen para lectores de pantalla. */

export function Spark({ values, color = BRAND.wine }: { values: number[]; color?: string }) {
  const w = 110, h = 32
  const max = Math.max(...values, 1), min = Math.min(...values)
  const rg = max - min || 1
  const pts = values.map((v, i) => [(i * (w - 6)) / Math.max(values.length - 1, 1) + 3, h - 4 - ((v - min) / rg) * (h - 8)] as const)
  return (
    <svg aria-hidden width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0">
      <path d={"M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {pts.length > 0 && <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={3} fill={color} />}
    </svg>
  )
}

interface SeriesProps { days: string[]; values: number[]; label: string; height?: number }

function frame(values: number[], height: number) {
  const W = 640, pl = 38, pr = 8, pt = 10, pb = 24
  const mx = Math.max(...values, 1) * 1.15
  const cw = W - pl - pr, ch = height - pt - pb
  const y = (v: number) => pt + ch - (v / mx) * ch
  return { W, pl, pr, pt, pb, mx, cw, ch, y }
}
const Grid = ({ f, W }: { f: ReturnType<typeof frame>; W: number }) => (
  <>
    {[1, 2, 3].map((k) => (
      <g key={k}>
        <line x1={f.pl} x2={W - f.pr} y1={f.y((f.mx * k) / 3)} y2={f.y((f.mx * k) / 3)} stroke={BRAND.grid} />
        <text x={f.pl - 8} y={f.y((f.mx * k) / 3) + 4} textAnchor="end" fontSize={11} fill={BRAND.muted}>{num((f.mx * k) / 3)}</text>
      </g>
    ))}
    <text x={f.pl - 8} y={f.y(0) + 4} textAnchor="end" fontSize={11} fill={BRAND.muted}>0</text>
  </>
)

export function AreaSeries({ days, values, label, height = 150 }: SeriesProps) {
  const f = frame(values, height)
  const x = (i: number) => f.pl + (i * f.cw) / Math.max(values.length - 1, 1)
  const line = "M" + values.map((v, i) => `${x(i).toFixed(1)} ${f.y(v).toFixed(1)}`).join(" L")
  const total = values.reduce((s, v) => s + v, 0)
  const ticks = [0, 7, 14, 21, values.length - 1].filter((i, k, a) => i < values.length && a.indexOf(i) === k)
  return (
    <svg role="img" aria-label={`${label}: ${num(total)} en ${values.length} días`} viewBox={`0 0 ${f.W} ${height}`} className="h-auto w-full">
      <Grid f={f} W={f.W} />
      <path d={`${line} L${x(values.length - 1).toFixed(1)} ${f.y(0)} L${x(0).toFixed(1)} ${f.y(0)} Z`} fill={BRAND.wine} opacity={0.12} />
      <path d={line} fill="none" stroke={BRAND.wine} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {values.map((v, i) => (
        <circle key={days[i]} cx={x(i)} cy={f.y(v)} r={6} fill="transparent"><title>{`${formatDay(days[i])}: ${num(v)}`}</title></circle>
      ))}
      {ticks.map((i) => (
        <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === values.length - 1 ? "end" : "middle"} fontSize={11} fill={BRAND.muted}>{i === values.length - 1 ? "Hoy" : formatDay(days[i])}</text>
      ))}
    </svg>
  )
}

export function BarSeries({ days, values, label, height = 110 }: SeriesProps) {
  const f = frame(values, height)
  const slot = f.cw / values.length
  const bw = slot * 0.62
  const total = values.reduce((s, v) => s + v, 0)
  return (
    <svg role="img" aria-label={`${label}: ${num(total)} en ${values.length} días`} viewBox={`0 0 ${f.W} ${height}`} className="h-auto w-full">
      <Grid f={f} W={f.W} />
      {values.map((v, i) => {
        const bh = Math.max((v / f.mx) * f.ch, v > 0 ? 2 : 0)
        return (
          <rect key={days[i]} x={f.pl + i * slot + (slot - bw) / 2} y={f.pt + f.ch - bh} width={bw} height={bh} rx={3} fill={BRAND.wine}>
            <title>{`${formatDay(days[i])}: ${num(v)}`}</title>
          </rect>
        )
      })}
    </svg>
  )
}

export function HealthRing({ score, size = 128 }: { score: number; size?: number }) {
  const r = size / 2 - 11, c = 2 * Math.PI * r
  const col = score >= 70 ? BRAND.good : BRAND.warn
  return (
    <svg role="img" aria-label={`Salud ${score} de 100`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={BRAND.track} strokeWidth={12} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={12} strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="52%" textAnchor="middle" fontFamily="Outfit, sans-serif" fontWeight={800} fontSize={size * 0.3} fill={BRAND.ink}>{score}</text>
      <text x="50%" y="68%" textAnchor="middle" fontSize={11} fill={BRAND.muted}>de 100</text>
    </svg>
  )
}

export function HBars({ rows }: { rows: { label: string; value: number; display?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[7.5rem_1fr_4rem] items-center gap-3 text-sm">
          <span className="font-medium text-zinc-800">{r.label}</span>
          <span className="block h-3 rounded-full" style={{ background: BRAND.track }}>
            <span className="block h-3 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: BRAND.wine }} />
          </span>
          <span className="text-right font-semibold text-zinc-900">{r.display ?? num(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}

export function FillBar({ pct }: { pct: number }) {
  return (
    <span role="img" aria-label={`Cupo lleno al ${dec1(pct)} %`} className="block h-2 w-full rounded-full" style={{ background: BRAND.track }}>
      <span className="block h-2 rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: BRAND.wine }} />
    </span>
  )
}

export function FunnelBars({ stages }: { stages: { key: string; label: string; count: number; toNextPct: number | null }[] }) {
  const top = Math.max(stages[0]?.count ?? 0, 1)
  return (
    <ol className="space-y-1.5">
      {stages.map((s, i) => (
        <li key={s.key}>
          <div className="grid grid-cols-[6.25rem_1fr_3.75rem] items-center gap-2 sm:grid-cols-[9.5rem_1fr_5rem] sm:gap-3">
            <span className="text-sm font-semibold text-zinc-800">{s.label}</span>
            <span className="block h-9 rounded-[10px]" style={{ background: BRAND.track }}>
              <span className="block h-9 rounded-[10px]" style={{ width: `${Math.max((s.count / top) * 100, s.count > 0 ? 6 : 0)}%`, background: SEQ[Math.min(i, SEQ.length - 1)] }} />
            </span>
            <span className="text-right font-heading text-xl font-extrabold text-zinc-900">{num(s.count)}</span>
          </div>
          {s.toNextPct !== null && (
            <p className="py-1 pl-[6.75rem] text-xs sm:pl-[10.5rem] text-zinc-600"><b className="text-zinc-900">{dec1(s.toNextPct)} %</b> pasa al siguiente paso</p>
          )}
        </li>
      ))}
    </ol>
  )
}

/** Barras con etiqueta propia (horas, rangos). El valor más alto va en vinotinto y el resto en rosado, como en el diseño. */
export function LabeledBars({ points, label, height = 150 }: { points: { label: string; value: number }[]; label: string; height?: number }) {
  const W = 420, pl = 30, pr = 6, pt = 8, pb = 22
  const mx = Math.max(...points.map((p) => p.value), 1) * 1.15
  const cw = W - pl - pr, ch = height - pt - pb
  const slot = cw / points.length, bw = slot * 0.62
  const top = Math.max(...points.map((p) => p.value))
  const every = points.length > 12 ? Math.ceil(points.length / 8) : 1
  return (
    <svg role="img" aria-label={`${label}: ${points.map((p) => `${p.label} ${p.value}`).join(", ")}`} viewBox={`0 0 ${W} ${height}`} className="h-auto w-full">
      {[1, 2, 3].map((k) => (
        <g key={k}>
          <line x1={pl} x2={W - pr} y1={pt + ch - (ch * k) / 3} y2={pt + ch - (ch * k) / 3} stroke={BRAND.grid} />
          <text x={pl - 6} y={pt + ch - (ch * k) / 3 + 4} textAnchor="end" fontSize={10} fill={BRAND.muted}>{num((mx * k) / 3)}</text>
        </g>
      ))}
      {points.map((p, i) => {
        const bh = Math.max((p.value / mx) * ch, p.value > 0 ? 2 : 0)
        const x = pl + i * slot + (slot - bw) / 2
        return (
          <g key={`${p.label}-${i}`}>
            <rect x={x} y={pt + ch - bh} width={bw} height={bh} rx={3} fill={p.value === top && top > 0 ? BRAND.wine : "#E8B4BC"}><title>{`${p.label}: ${num(p.value)}`}</title></rect>
            {i % every === 0 && <text x={x + bw / 2} y={height - 6} textAnchor="middle" fontSize={10} fill={BRAND.muted}>{p.label}</text>}
          </g>
        )
      })}
    </svg>
  )
}
