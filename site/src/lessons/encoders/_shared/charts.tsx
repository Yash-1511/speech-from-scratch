import { useMemo, type ReactNode } from 'react'
import { useCssVars } from '../../../ui'
import { HEAT_VARS, makeRamp, rampCss } from '../../../ui/colors'
import './figures.css'

/**
 * Small SVG and HTML figures the encoder and training lessons share. They are
 * candidates for the kit: a cell grid, a line chart and a stacked bar.
 */

export type CellTone = 'heat' | 'pad' | 'mask' | 'accent' | 'data' | 'empty'

export interface Cell {
  /** 0 to 1 on the heat ramp, used when tone is 'heat' (the default). */
  value?: number
  tone?: CellTone
  text?: string
}

export interface CellGridProps {
  /** cells[row][col]. Rows can have different lengths. */
  cells: Cell[][]
  cellW?: number
  cellH?: number
  gap?: number
  rowLabels?: string[]
  /** Width of the row label column, in px. */
  labelWidth?: number
  /** Outline a block of cells: [row0, col0, rows, cols]. */
  outline?: [number, number, number, number][]
  label: string
}

/** A grid of small cells: frames × features, padded batches, masked frames. */
export function CellGrid({ cells, cellW = 12, cellH = 12, gap = 1, rowLabels, labelWidth = 0, outline = [], label }: CellGridProps) {
  const colors = useCssVars(HEAT_VARS)
  const lut = useMemo(() => makeRamp(HEAT_VARS.map(v => colors[v] || '#000')), [colors])
  const cols = Math.max(1, ...cells.map(r => r.length))
  const width = labelWidth + cols * (cellW + gap)
  const height = cells.length * (cellH + gap)
  const x = (c: number) => labelWidth + c * (cellW + gap)
  const y = (r: number) => r * (cellH + gap)
  return (
    <svg className="fx-grid" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} style={{ maxWidth: width }}>
      {cells.map((row, r) => (
        <g key={r}>
          {rowLabels?.[r] && (
            <text x={labelWidth - 6} y={y(r) + cellH / 2 + 3.5} textAnchor="end" className="fx-grid-label">
              {rowLabels[r]}
            </text>
          )}
          {row.map((cell, c) => {
            const tone = cell.tone ?? 'heat'
            return (
              <g key={c}>
                <rect
                  x={x(c)}
                  y={y(r)}
                  width={cellW}
                  height={cellH}
                  className={`fx-cell tone-${tone}`}
                  style={tone === 'heat' ? { fill: rampCss(lut, cell.value ?? 0) } : undefined}
                />
                {cell.text && (
                  <text x={x(c) + cellW / 2} y={y(r) + cellH / 2 + 3.5} textAnchor="middle" className="fx-cell-text">
                    {cell.text}
                  </text>
                )}
              </g>
            )
          })}
        </g>
      ))}
      {outline.map(([r0, c0, nr, nc], i) => (
        <rect key={i} x={x(c0) - 1.5} y={y(r0) - 1.5} width={nc * (cellW + gap) - gap + 3} height={nr * (cellH + gap) - gap + 3} className="fx-outline" />
      ))}
    </svg>
  )
}

export interface Series {
  id: string
  label: string
  points: [number, number][]
  tone?: 'accent' | 'data' | 'ink' | 'mute'
  dashed?: boolean
}

export interface LineChartProps {
  series: Series[]
  xLabel: string
  yLabel: string
  xDomain: [number, number]
  yDomain: [number, number]
  logX?: boolean
  logY?: boolean
  xTicks?: { at: number; label: string }[]
  yTicks?: { at: number; label: string }[]
  /** A vertical marker, e.g. the slider's current value. */
  marker?: { x: number; label?: string }
  /** A horizontal limit line, e.g. "GPU memory". */
  limit?: { y: number; label: string }
  height?: number
  label: string
}

/** A plain line chart in SVG with optional log axes. */
export function LineChart({ series, xLabel, yLabel, xDomain, yDomain, logX, logY, xTicks = [], yTicks = [], marker, limit, height = 220, label }: LineChartProps) {
  const W = 640
  const H = height
  const L = 64
  const R = 16
  const T = 14
  const B = 40
  const sx = (v: number) => {
    const [a, b] = logX ? [Math.log10(xDomain[0]), Math.log10(xDomain[1])] : xDomain
    const t = ((logX ? Math.log10(v) : v) - a) / (b - a)
    return L + t * (W - L - R)
  }
  const sy = (v: number) => {
    const [a, b] = logY ? [Math.log10(yDomain[0]), Math.log10(yDomain[1])] : yDomain
    const clamped = Math.max(yDomain[0], Math.min(yDomain[1], v))
    const t = ((logY ? Math.log10(clamped) : clamped) - a) / (b - a)
    return H - B - t * (H - T - B)
  }
  return (
    <svg className="fx-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line x1={L} y1={H - B} x2={W - R} y2={H - B} className="fx-axis" />
      <line x1={L} y1={T} x2={L} y2={H - B} className="fx-axis" />
      {xTicks.map(t => (
        <g key={`x${t.at}`}>
          <line x1={sx(t.at)} y1={H - B} x2={sx(t.at)} y2={H - B + 4} className="fx-axis" />
          <text x={sx(t.at)} y={H - B + 16} textAnchor="middle" className="fx-tick">{t.label}</text>
        </g>
      ))}
      {yTicks.map(t => (
        <g key={`y${t.at}`}>
          <line x1={L} y1={sy(t.at)} x2={W - R} y2={sy(t.at)} className="fx-gridline" />
          <text x={L - 6} y={sy(t.at) + 3.5} textAnchor="end" className="fx-tick">{t.label}</text>
        </g>
      ))}
      <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" className="fx-axis-label">{xLabel}</text>
      <text x={14} y={(T + H - B) / 2} textAnchor="middle" className="fx-axis-label" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>{yLabel}</text>
      {limit && (
        <g>
          <line x1={L} y1={sy(limit.y)} x2={W - R} y2={sy(limit.y)} className="fx-limit" />
          <text x={W - R - 4} y={sy(limit.y) - 5} textAnchor="end" className="fx-limit-text">{limit.label}</text>
        </g>
      )}
      {series.map(s => (
        <polyline
          key={s.id}
          points={s.points.map(([px, py]) => `${sx(px)},${sy(py)}`).join(' ')}
          className={`fx-line tone-${s.tone ?? 'accent'}${s.dashed ? ' is-dashed' : ''}`}
        />
      ))}
      {marker && (
        <g>
          <line x1={sx(marker.x)} y1={T} x2={sx(marker.x)} y2={H - B} className="fx-marker" />
          {series.map(s => {
            const near = s.points.reduce((best, p) => (Math.abs(p[0] - marker.x) < Math.abs(best[0] - marker.x) ? p : best), s.points[0])
            return near && <circle key={s.id} cx={sx(near[0])} cy={sy(near[1])} r={4} className={`fx-dot tone-${s.tone ?? 'accent'}`} />
          })}
          {marker.label && <text x={sx(marker.x) + 5} y={T + 10} className="fx-tick">{marker.label}</text>}
        </g>
      )}
    </svg>
  )
}

/** A colour key for a chart or a bar. */
export function Legend({ items }: { items: { label: ReactNode; tone: string; dashed?: boolean }[] }) {
  return (
    <ul className="fx-legend">
      {items.map((it, i) => (
        <li key={i}>
          <span className={`fx-swatch tone-${it.tone}${it.dashed ? ' is-dashed' : ''}`} aria-hidden="true" />
          {it.label}
        </li>
      ))}
    </ul>
  )
}

export interface BarPart {
  id: string
  label: string
  value: number
  tone: 'accent' | 'data' | 'ink' | 'mute' | 'heat'
}

/** A horizontal stacked bar against a capacity. Parts past the capacity are drawn as overflow. */
export function StackBar({ parts, capacity, format, capacityLabel, label }: { parts: BarPart[]; capacity: number; format: (v: number) => string; capacityLabel: string; label: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  const scale = Math.max(capacity, total)
  let at = 0
  return (
    <div className="fx-stack" role="img" aria-label={label}>
      <div className="fx-stack-track">
        {parts.map(p => {
          const left = (at / scale) * 100
          const width = (p.value / scale) * 100
          at += p.value
          return (
            <div key={p.id} className={`fx-stack-part tone-${p.tone}`} style={{ left: `${left}%`, width: `${width}%` }} title={`${p.label}: ${format(p.value)}`}>
              {width > 9 && <span>{p.label}</span>}
            </div>
          )
        })}
        <div className={`fx-stack-cap${total > capacity ? ' is-over' : ''}`} style={{ left: `${(capacity / scale) * 100}%` }}>
          <span>{capacityLabel}</span>
        </div>
      </div>
      <ul className="fx-legend">
        {parts.map(p => (
          <li key={p.id}>
            <span className={`fx-swatch tone-${p.tone}`} aria-hidden="true" />
            {p.label} <span className="tabular">{format(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A one-number verdict box, as in the spectrograms lesson. */
export function Verdicts({ items }: { items: { label: string; text: ReactNode }[] }) {
  return (
    <div className="fx-verdicts" aria-live="polite">
      {items.map(it => (
        <p key={it.label}>
          <span className="label">{it.label}</span> {it.text}
        </p>
      ))}
    </div>
  )
}
