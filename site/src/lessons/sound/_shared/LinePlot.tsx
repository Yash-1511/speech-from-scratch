import { useId, useRef } from 'react'
import { useElementSize } from '../../../ui'

/**
 * A small SVG plot for curves the kit has no component for: a few sine waves,
 * sample stems, a mapping curve or filter triangles. Lives in the sound module
 * until the kit has one of its own.
 */

export type PlotTone = 'ink' | 'soft' | 'accent' | 'data' | 'rule'

export interface PlotSeries {
  points: [number, number][]
  tone?: PlotTone
  width?: number
  dash?: string
  /** Fill the area between the curve and y = 0. */
  fill?: boolean
  /** Draw as steps (hold each value until the next point). */
  steps?: boolean
}

export interface PlotStem {
  x: number
  y: number
  tone?: PlotTone
}

export interface PlotMarker {
  x: number
  label?: string
  tone?: PlotTone
  dash?: string
}

export interface PlotBand {
  from: number
  to: number
  tone?: PlotTone
  label?: string
}

export interface PlotTick {
  value: number
  label: string
}

export interface LinePlotProps {
  x: [number, number]
  y: [number, number]
  series?: PlotSeries[]
  stems?: PlotStem[]
  markers?: PlotMarker[]
  hlines?: { y: number; tone?: PlotTone; dash?: string }[]
  bands?: PlotBand[]
  xTicks?: PlotTick[]
  yTicks?: PlotTick[]
  xLabel?: string
  yLabel?: string
  height?: number
  /** Accessible description. */
  label: string
}

const COLOR: Record<PlotTone, string> = {
  ink: 'var(--ink)',
  soft: 'var(--ink-soft)',
  accent: 'var(--accent)',
  data: 'var(--data-2)',
  rule: 'var(--rule)',
}

const PAD = { l: 44, r: 12, t: 14, b: 26 }

export function LinePlot({ x, y, series = [], stems = [], markers = [], hlines = [], bands = [], xTicks = [], yTicks = [], xLabel, yLabel, height = 180, label }: LinePlotProps) {
  const ref = useRef<HTMLDivElement>(null)
  const clipId = `lp-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const { width } = useElementSize(ref)
  const w = Math.max(1, width - PAD.l - PAD.r)
  const h = Math.max(1, height - PAD.t - PAD.b)
  const px = (v: number) => PAD.l + ((v - x[0]) / (x[1] - x[0] || 1)) * w
  const py = (v: number) => PAD.t + (1 - (v - y[0]) / (y[1] - y[0] || 1)) * h
  const zero = py(Math.min(Math.max(0, y[0]), y[1]))

  const path = (s: PlotSeries) => {
    let d = ''
    s.points.forEach(([a, b], i) => {
      const X = px(a).toFixed(1)
      const Y = py(b).toFixed(1)
      if (i === 0) d += `M${X},${Y}`
      else if (s.steps) d += `H${X}V${Y}`
      else d += `L${X},${Y}`
    })
    return d
  }

  return (
    <div ref={ref} className="snd-plot">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label}>
          <defs>
            <clipPath id={clipId}>
              <rect x={PAD.l} y={0} width={w} height={height} />
            </clipPath>
          </defs>
          {bands.map((b, i) => (
            <g key={`b${i}`}>
              <rect x={px(b.from)} y={PAD.t} width={Math.max(0, px(b.to) - px(b.from))} height={h} fill={COLOR[b.tone ?? 'accent']} opacity={0.12} />
              {b.label && (
                <text x={px(b.from) + 4} y={PAD.t + 11} className="kit-svg-label">
                  {b.label}
                </text>
              )}
            </g>
          ))}
          {yTicks.map(t => (
            <g key={`y${t.value}`}>
              <line x1={PAD.l} x2={PAD.l + w} y1={py(t.value)} y2={py(t.value)} stroke="var(--rule-soft)" />
              <text x={PAD.l - 6} y={py(t.value) + 3} textAnchor="end" className="kit-svg-label">
                {t.label}
              </text>
            </g>
          ))}
          {xTicks.map(t => (
            <g key={`x${t.value}`}>
              <line x1={px(t.value)} x2={px(t.value)} y1={PAD.t + h} y2={PAD.t + h + 4} stroke="var(--rule)" />
              <text x={px(t.value)} y={PAD.t + h + 16} textAnchor="middle" className="kit-svg-label">
                {t.label}
              </text>
            </g>
          ))}
          <line x1={PAD.l} x2={PAD.l + w} y1={PAD.t + h} y2={PAD.t + h} stroke="var(--rule)" />
          {xLabel && (
            <text x={PAD.l + w} y={PAD.t + h - 5} textAnchor="end" className="kit-svg-label">
              {xLabel}
            </text>
          )}
          {yLabel && (
            <text x={PAD.l + 4} y={PAD.t + 10} className="kit-svg-label">
              {yLabel}
            </text>
          )}
          {hlines.map((l, i) => (
            <line key={`h${i}`} x1={PAD.l} x2={PAD.l + w} y1={py(l.y)} y2={py(l.y)} stroke={COLOR[l.tone ?? 'rule']} strokeDasharray={l.dash} />
          ))}
          <g clipPath={`url(#${clipId})`}>
          {series.map((s, i) =>
            s.fill ? (
              <path key={`f${i}`} d={`${path(s)}V${zero}H${px(s.points[0]?.[0] ?? 0)}Z`} fill={COLOR[s.tone ?? 'ink']} opacity={0.14} stroke="none" />
            ) : null,
          )}
          {series.map((s, i) => (
            <path key={`s${i}`} d={path(s)} fill="none" stroke={COLOR[s.tone ?? 'ink']} strokeWidth={s.width ?? 1.6} strokeDasharray={s.dash} strokeLinejoin="round" />
          ))}
          </g>
          {stems.map((s, i) => (
            <g key={`st${i}`} stroke={COLOR[s.tone ?? 'accent']} fill={COLOR[s.tone ?? 'accent']}>
              <line x1={px(s.x)} x2={px(s.x)} y1={zero} y2={py(s.y)} strokeWidth={1.2} />
              <circle cx={px(s.x)} cy={py(s.y)} r={3} />
            </g>
          ))}
          {markers.map((m, i) => (
            <g key={`m${i}`}>
              <line x1={px(m.x)} x2={px(m.x)} y1={PAD.t} y2={PAD.t + h} stroke={COLOR[m.tone ?? 'accent']} strokeDasharray={m.dash ?? '4 3'} strokeWidth={1.4} />
              {m.label && (
                <text x={px(m.x) + 4} y={PAD.t + 22 + (i % 2) * 12} className="kit-svg-label kit-svg-accent" style={{ fill: COLOR[m.tone ?? 'accent'] }}>
                  {m.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}

/** Sample f(t) at n evenly spaced points from a to b, for a smooth curve. */
export function curve(f: (t: number) => number, a: number, b: number, n = 400): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / n
    return [t, f(t)]
  })
}
