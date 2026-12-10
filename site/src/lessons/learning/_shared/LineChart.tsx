export interface Series {
  id: string
  label: string
  values: number[]
  tone?: 'accent' | 'data' | 'muted' | 'ink'
  dashed?: boolean
}

export interface LineChartProps {
  series: Series[]
  /** Number of x positions the axis spans, so a curve can grow into an empty chart. */
  xMax: number
  xLabel?: string
  yLabel?: string
  /** Fixed y range. Defaults to 0 and the largest value. */
  yRange?: [number, number]
  logY?: boolean
  /** A dashed vertical line, e.g. the step where validation loss was lowest. */
  marker?: { x: number; label: string }
  height?: number
  label: string
}

const W = 640
const PAD = { l: 48, r: 14, t: 12, b: 30 }
const TONE = { accent: 'var(--accent)', data: 'var(--data-2)', muted: 'var(--ink-mute)', ink: 'var(--ink)' }

/** A plain SVG line chart for loss curves. */
export function LineChart({ series, xMax, xLabel = 'step', yLabel = 'loss', yRange, logY = false, marker, height = 220, label }: LineChartProps) {
  const all = series.flatMap(s => s.values).filter(v => Number.isFinite(v))
  const floor = logY ? 1e-3 : 0
  const [lo, hi] = yRange ?? [logY ? Math.max(floor, Math.min(...all, 1)) : 0, Math.max(...all, logY ? 1 : 0.1)]
  const f = (v: number) => (logY ? Math.log10(Math.max(v, floor)) : v)
  const y0 = f(lo)
  const y1 = f(hi) === y0 ? y0 + 1 : f(hi)
  const px = (i: number) => PAD.l + (i / Math.max(1, xMax - 1)) * (W - PAD.l - PAD.r)
  const py = (v: number) => {
    const t = (f(Math.min(Math.max(v, lo), hi)) - y0) / (y1 - y0)
    return height - PAD.b - t * (height - PAD.t - PAD.b)
  }
  const ticks = logY
    ? Array.from({ length: Math.floor(y1) - Math.ceil(y0) + 1 }, (_, k) => 10 ** (Math.ceil(y0) + k))
    : [0, 0.25, 0.5, 0.75, 1].map(t => lo + t * (hi - lo))
  const fmt = (v: number) => (v === 0 ? '0' : v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v >= 0.01 ? v.toFixed(2) : v.toExponential(0))

  return (
    <svg className="ln-chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      {ticks.map(t => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={py(t)} y2={py(t)} className="ln-grid" />
          <text x={PAD.l - 6} y={py(t) + 3} className="ln-tick" textAnchor="end">
            {fmt(t)}
          </text>
        </g>
      ))}
      <line x1={PAD.l} x2={W - PAD.r} y1={height - PAD.b} y2={height - PAD.b} className="ln-axis" />
      <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={height - PAD.b} className="ln-axis" />
      <text x={W - PAD.r} y={height - 8} className="ln-tick" textAnchor="end">
        {xLabel} → {xMax}
      </text>
      <text x={PAD.l + 4} y={PAD.t + 10} className="ln-tick">
        {yLabel}
        {logY ? ' (log scale)' : ''}
      </text>
      {marker && (
        <g>
          <line x1={px(marker.x)} x2={px(marker.x)} y1={PAD.t} y2={height - PAD.b} className="ln-marker" />
          <text x={px(marker.x) + 4} y={height - PAD.b - 6} className="ln-tick ln-marker-text">
            {marker.label}
          </text>
        </g>
      )}
      {series.map(s => {
        const pts = s.values.map((v, i) => `${px(i).toFixed(1)},${py(Number.isFinite(v) ? v : hi).toFixed(1)}`)
        if (pts.length === 0) return null
        const last = s.values.length - 1
        return (
          <g key={s.id}>
            <polyline points={pts.join(' ')} fill="none" stroke={TONE[s.tone ?? 'accent']} strokeWidth={2} strokeDasharray={s.dashed ? '5 4' : undefined} />
            <circle cx={px(last)} cy={py(Number.isFinite(s.values[last]) ? s.values[last] : hi)} r={3.5} fill={TONE[s.tone ?? 'accent']} />
          </g>
        )
      })}
    </svg>
  )
}

export function Legend({ series }: { series: Pick<Series, 'id' | 'label' | 'tone' | 'dashed'>[] }) {
  return (
    <ul className="ln-legend">
      {series.map(s => (
        <li key={s.id}>
          <span className={`ln-swatch${s.dashed ? ' is-dashed' : ''}`} style={{ borderColor: TONE[s.tone ?? 'accent'] }} aria-hidden="true" />
          {s.label}
        </li>
      ))}
    </ul>
  )
}
