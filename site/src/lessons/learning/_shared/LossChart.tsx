import { LinePlot } from '../../../ui'

export interface Series {
  id: string
  label: string
  values: number[]
  tone?: 'accent' | 'data' | 'mute' | 'ink'
  dashed?: boolean
  /** A faint preview of the finished run, drawn under the live lines. */
  ghost?: boolean
}

export interface LossChartProps {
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
  /** viewBox width: smaller for a chart in a half column, so its text stays readable. */
  width?: number
  label: string
}

const fmt = (v: number) => (v === 0 ? '0' : v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v >= 0.01 ? v.toFixed(2) : v.toExponential(0))

/** Loss curves on the kit's LinePlot: one value per step, a dot where training has got to. */
export function LossChart({ series, xMax, xLabel = 'step', yLabel = 'loss', yRange, logY = false, marker, height = 220, width = 640, label }: LossChartProps) {
  const all = series.flatMap(s => s.values).filter(v => Number.isFinite(v))
  const floor = logY ? 1e-3 : 0
  const [lo, hi] = yRange ?? [logY ? Math.max(floor, Math.min(...all, 1)) : 0, Math.max(...all, logY ? 1 : 0.1)]
  const ticks = logY
    ? Array.from({ length: Math.floor(Math.log10(hi)) - Math.ceil(Math.log10(lo)) + 1 }, (_, k) => 10 ** (Math.ceil(Math.log10(lo)) + k))
    : [0, 0.25, 0.5, 0.75, 1].map(t => lo + t * (hi - lo))
  return (
    <LinePlot
      frame
      width={width}
      height={height}
      x={[0, Math.max(1, xMax - 1)]}
      y={[lo, hi]}
      logY={logY}
      series={series.map(s => ({
        id: s.id,
        points: s.values.map((v, i): [number, number] => [i, Number.isFinite(v) ? v : hi]),
        tone: s.ghost ? 'mute' : s.tone ?? 'accent',
        width: s.ghost ? 1.5 : 3,
        dash: s.ghost ? '2 4' : s.dashed ? '5 4' : undefined,
        endDot: !s.ghost,
      }))}
      yTicks={ticks.map(v => ({ value: v, label: fmt(v) }))}
      markers={marker ? [{ x: marker.x, label: marker.label }] : []}
      xLabel={`${xLabel} → ${xMax}`}
      yLabel={`${yLabel}${logY ? ' (log scale)' : ''}`}
      label={label}
    />
  )
}
