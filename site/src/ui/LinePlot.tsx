import { Fragment, useId, useRef, type ReactNode } from 'react'
import { useFitHeight } from './fit'
import { useElementSize } from './hooks'
import { monoWidth } from './IsoParts'
import { SvgPill } from './Pill'
import { labelStride, MIN_TEXT_PX, readable, TextScale, textScaleStyle, useSvgScale } from './textScale'
import './figures.css'

export type PlotTone = 'ink' | 'soft' | 'mute' | 'accent' | 'data' | 'rule'

export interface PlotSeries {
  id?: string
  points: [number, number][]
  tone?: PlotTone
  width?: number
  /** SVG dash pattern, e.g. '4 3'. */
  dash?: string
  /** Fill the area between the curve and y = 0. */
  fill?: boolean
  /** Draw as steps (hold each value until the next point). */
  steps?: boolean
  /** A dot on the last point, e.g. where training has got to. */
  endDot?: boolean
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

export interface PlotLine {
  y: number
  tone?: PlotTone
  dash?: string
  width?: number
  /** Drawn at the right end, just above the line, e.g. "GPU memory". */
  label?: string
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
  logX?: boolean
  logY?: boolean
  series?: PlotSeries[]
  stems?: PlotStem[]
  markers?: PlotMarker[]
  hlines?: PlotLine[]
  bands?: PlotBand[]
  xTicks?: PlotTick[]
  yTicks?: PlotTick[]
  xLabel?: string
  yLabel?: string
  /**
   * Off (the default): a light plot for signals, with a baseline, solid grid
   * lines and the axis names inside the corners.
   * On: a chart with both axes, dashed grid lines, the x name under the axis
   * and the y name turned up the left side. Values outside `y` are pinned to
   * the edge, and each marker puts a ring where it crosses each series.
   */
  frame?: boolean
  /** Drawing width in px. The SVG then scales to its container. Leave out to fill the container at 1:1. */
  width?: number
  height?: number
  /** Accessible description. */
  label: string
}

const COLOR: Record<PlotTone, string> = {
  ink: 'var(--ink)',
  soft: 'var(--ink-soft)',
  mute: 'var(--ink-mute)',
  accent: 'var(--accent)',
  data: 'var(--data-2)',
  rule: 'var(--rule)',
}

/** Pastel fills under curves and in bands; the line itself keeps the ink colour. */
const FILL: Record<PlotTone, string> = {
  ink: 'var(--tone-sand-shade, var(--rule-soft))',
  soft: 'var(--tone-sand-fill, var(--rule-soft))',
  mute: 'var(--tone-sand-fill, var(--rule-soft))',
  accent: 'var(--data-1-fill, var(--accent-tint-strong))',
  data: 'var(--data-2-fill, var(--data-2-tint))',
  rule: 'var(--tone-sand-fill, var(--rule-soft))',
}

const AXIS = 'var(--stroke, var(--ink))'

const LOOK = {
  plain: { pad: { l: 44, r: 12, t: 14, b: 26 }, line: 1.6, marker: { tone: 'accent', dash: '4 3', width: 1.4 } },
  frame: { pad: { l: 64, r: 16, t: 14, b: 40 }, line: 2.2, marker: { tone: 'soft', dash: '3 3', width: 1 } },
} as const

/**
 * Curves on x and y axes: waves and sample stems, loss curves, scaling laws on
 * log axes. Everything is in data units; ticks are given, never guessed.
 */
export function LinePlot({ x, y, logX, logY, series = [], stems = [], markers = [], hlines = [], bands = [], xTicks = [], yTicks = [], xLabel, yLabel, frame = false, width: fixedWidth, height: fullHeight = 180, label }: LinePlotProps) {
  // A plot with a fixed width scales through its viewBox, so only the responsive one takes the stage's height.
  const fitted = useFitHeight(fullHeight)
  const height = fixedWidth ? fullHeight : fitted
  const ref = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const clipId = `lp-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const measured = useElementSize(ref).width
  const width = fixedWidth ?? measured
  const k = useSvgScale(svgRef, !fixedWidth)
  const fs = readable(MIN_TEXT_PX, k)
  const look = LOOK[frame ? 'frame' : 'plain']
  // The left margin widens to fit the widest y label, and the turned-up axis name beside it.
  const yLabelW = Math.max(0, ...yTicks.map(t => monoWidth(t.label, fs)))
  const PAD = { ...look.pad, l: Math.max(look.pad.l, Math.ceil(yLabelW + 10 + (frame && yLabel ? fs + 12 : 0))) }
  const w = Math.max(1, width - PAD.l - PAD.r)
  const h = Math.max(1, height - PAD.t - PAD.b)
  const fx = (v: number) => (logX ? Math.log10(v) : v)
  const fy = (v: number) => (logY ? Math.log10(v) : v)
  const px = (v: number) => PAD.l + ((fx(v) - fx(x[0])) / (fx(x[1]) - fx(x[0]) || 1)) * w
  const py = (v: number) => {
    const c = frame ? Math.max(y[0], Math.min(y[1], v)) : v
    return PAD.t + (1 - (fy(c) - fy(y[0])) / (fy(y[1]) - fy(y[0]) || 1)) * h
  }
  const zero = py(Math.min(Math.max(logY ? y[0] : 0, y[0]), y[1]))
  const bottom = PAD.t + h
  // Ticks whose labels would touch keep their marks and lose every other label (or more).
  const xEvery = labelStride(xTicks.map(t => px(t.value)), Math.max(0, ...xTicks.map(t => monoWidth(t.label, fs))) + 8)
  const yEvery = labelStride(yTicks.map(t => py(t.value)), fs * 1.3)
  // A y label on the bottom line sits beside the origin, so an x label there moves right until it clears it.
  const originY = yTicks.some((t, i) => i % yEvery === 0 && bottom - py(t.value) < fs)
  const xAt = (v: number, text: string) => (originY ? Math.max(px(v), PAD.l + monoWidth(text, fs) / 2) : px(v))
  // Marker pills start below the row of band pills.
  const bandRow = bands.some(b => b.label) ? 1 : 0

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

  const svg = (
    <TextScale.Provider value={k}>
      <svg
        ref={svgRef}
        {...(fixedWidth ? { viewBox: `0 0 ${width} ${height}`, className: 'kit-plot-fixed' } : { width, height })}
        style={textScaleStyle(k)}
        role="img"
        aria-label={label}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={PAD.l} y={0} width={w} height={height} />
          </clipPath>
        </defs>
        {bands.map((b, i) => (
          <g key={`b${i}`}>
            <rect x={px(b.from)} y={PAD.t} width={Math.max(0, px(b.to) - px(b.from))} height={h} fill={FILL[b.tone ?? 'accent']} opacity={0.6} />
            {b.label && <SvgPill x={px(b.from) + 4} y={PAD.t + 10} text={b.label} />}
          </g>
        ))}
        {yTicks.map((t, i) => (
          <g key={`y${t.value}`}>
            <line x1={PAD.l} x2={PAD.l + w} y1={py(t.value)} y2={py(t.value)} stroke="var(--rule-soft)" strokeDasharray={frame ? '2 3' : undefined} />
            {i % yEvery === 0 && (
              <text x={PAD.l - 6} y={py(t.value) + fs * 0.32} textAnchor="end" className="kit-svg-label">
                {t.label}
              </text>
            )}
          </g>
        ))}
        {xTicks.map((t, i) => (
          <g key={`x${t.value}`}>
            <line x1={px(t.value)} x2={px(t.value)} y1={bottom} y2={bottom + 4} stroke={AXIS} strokeWidth={1.2} />
            {i % xEvery === 0 && (
              <text x={xAt(t.value, t.label)} y={bottom + 5 + fs} textAnchor="middle" className="kit-svg-label">
                {t.label}
              </text>
            )}
          </g>
        ))}
        <line x1={PAD.l} x2={PAD.l + w} y1={bottom} y2={bottom} stroke={AXIS} strokeWidth={1.5} strokeLinecap="round" />
        {frame && <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={bottom} stroke={AXIS} strokeWidth={1.5} strokeLinecap="round" />}
        {xLabel &&
          (frame ? (
            <text x={PAD.l + w / 2} y={height - 6} textAnchor="middle" className="kit-svg-label kit-plot-axis">
              {xLabel}
            </text>
          ) : (
            <text x={PAD.l + w} y={bottom - 5} textAnchor="end" className="kit-svg-label">
              {xLabel}
            </text>
          ))}
        {yLabel &&
          (frame ? (
            <text x={fs + 3} y={PAD.t + h / 2} textAnchor="middle" className="kit-svg-label kit-plot-axis" transform={`rotate(-90 ${fs + 3} ${PAD.t + h / 2})`}>
              {yLabel}
            </text>
          ) : (
            <text x={PAD.l + 4} y={PAD.t + 10} className="kit-svg-label">
              {yLabel}
            </text>
          ))}
        {hlines.map((l, i) => (
          <Fragment key={`h${i}`}>
            <line x1={PAD.l} x2={PAD.l + w} y1={py(l.y)} y2={py(l.y)} stroke={COLOR[l.tone ?? 'rule']} strokeDasharray={l.dash} strokeWidth={l.width} />
            {l.label && <SvgPill x={PAD.l + w - 4} y={py(l.y) - 10} anchor="end" text={l.label} color={COLOR[l.tone ?? 'rule']} />}
          </Fragment>
        ))}
        <g clipPath={`url(#${clipId})`}>
          {series.map((s, i) =>
            s.fill ? <path key={`f${i}`} d={`${path(s)}V${zero}H${px(s.points[0]?.[0] ?? 0)}Z`} fill={FILL[s.tone ?? 'ink']} opacity={0.7} stroke="none" /> : null,
          )}
          {series.map((s, i) => (
            <path key={s.id ?? `s${i}`} d={path(s)} fill="none" stroke={COLOR[s.tone ?? 'ink']} strokeWidth={s.width ?? look.line} strokeDasharray={s.dash} strokeLinejoin="round" />
          ))}
        </g>
        {series.map((s, i) => {
          const last = s.points[s.points.length - 1]
          return s.endDot && last ? <circle key={`d${i}`} cx={px(last[0])} cy={py(last[1])} r={4.5} fill={FILL[s.tone ?? 'ink']} stroke={AXIS} strokeWidth={1.5} /> : null
        })}
        {stems.map((s, i) => (
          <g key={`st${i}`}>
            <line x1={px(s.x)} x2={px(s.x)} y1={zero} y2={py(s.y)} strokeWidth={1.2} stroke={COLOR[s.tone ?? 'accent']} />
            <circle cx={px(s.x)} cy={py(s.y)} r={3.2} fill={FILL[s.tone ?? 'accent']} stroke={AXIS} strokeWidth={1.1} />
          </g>
        ))}
        {markers.map((m, i) => {
          const tone = COLOR[m.tone ?? look.marker.tone]
          return (
            <g key={`m${i}`}>
              <line x1={px(m.x)} x2={px(m.x)} y1={PAD.t} y2={bottom} stroke={tone} strokeDasharray={m.dash ?? look.marker.dash} strokeWidth={look.marker.width} />
              {frame &&
                series.map((s, k) => {
                  const near = s.points.reduce((best, p) => (Math.abs(p[0] - m.x) < Math.abs(best[0] - m.x) ? p : best), s.points[0])
                  return near && <circle key={k} cx={px(near[0])} cy={py(near[1])} r={4} fill="var(--bg-raised)" stroke={COLOR[s.tone ?? 'ink']} strokeWidth={2} />
                })}
              {m.label &&
                (frame ? (
                  <text x={px(m.x) + 5} y={PAD.t + 10} className="kit-svg-label">
                    {m.label}
                  </text>
                ) : (
                  <SvgPill x={px(m.x) + 4} y={PAD.t + 20 + (bandRow + (i % 2)) * (fs + 10)} text={m.label} color={tone} />
                ))}
            </g>
          )
        })}
      </svg>
    </TextScale.Provider>
  )

  if (fixedWidth) return svg
  return (
    <div ref={ref} className="kit-plot" data-fit={fixedWidth ? undefined : true}>
      {width > 0 && svg}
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

export type SwatchTone = PlotTone | 'heat' | 'pad' | 'mask'

/** A colour key for a chart, a grid or a bar. `dashed` draws a dashed line instead of a block. */
export function Legend({ items }: { items: { label: ReactNode; tone: SwatchTone; dashed?: boolean }[] }) {
  return (
    <ul className="kit-legend">
      {items.map((it, i) => (
        <li key={i}>
          <span className={`kit-swatch tone-${it.tone}${it.dashed ? ' is-dashed' : ''}`} aria-hidden="true" />
          {it.label}
        </li>
      ))}
    </ul>
  )
}
