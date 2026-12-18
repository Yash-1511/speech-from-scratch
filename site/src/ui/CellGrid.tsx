import { useMemo, useRef } from 'react'
import { HEAT_VARS, makeRamp, rampCss } from './colors'
import { useCssVars } from './hooks'
import { textScaleStyle, useSvgScale } from './textScale'
import './figures.css'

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
  const ref = useRef<SVGSVGElement>(null)
  const k = useSvgScale(ref)
  const colors = useCssVars(HEAT_VARS)
  const lut = useMemo(() => makeRamp(HEAT_VARS.map(v => colors[v] || '#000')), [colors])
  const cols = Math.max(1, ...cells.map(r => r.length))
  const width = labelWidth + cols * (cellW + gap)
  const height = cells.length * (cellH + gap)
  const x = (c: number) => labelWidth + c * (cellW + gap)
  const y = (r: number) => r * (cellH + gap)
  return (
    <svg ref={ref} className="kit-cellgrid" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} style={{ maxWidth: width, ...textScaleStyle(k) }}>
      {cells.map((row, r) => (
        <g key={r}>
          {rowLabels?.[r] && (
            <text x={labelWidth - 6} y={y(r) + cellH / 2 + 3.5} textAnchor="end" className="kit-svg-label">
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
                  className={`kit-cell tone-${tone}`}
                  style={tone === 'heat' ? { fill: rampCss(lut, cell.value ?? 0) } : undefined}
                />
                {cell.text && (
                  <text x={x(c) + cellW / 2} y={y(r) + cellH / 2 + 3.5} textAnchor="middle" className="kit-cell-text">
                    {cell.text}
                  </text>
                )}
              </g>
            )
          })}
        </g>
      ))}
      {outline.map(([r0, c0, nr, nc], i) => (
        <rect key={i} x={x(c0) - 1.5} y={y(r0) - 1.5} width={nc * (cellW + gap) - gap + 3} height={nr * (cellH + gap) - gap + 3} className="kit-cell-outline" />
      ))}
    </svg>
  )
}
