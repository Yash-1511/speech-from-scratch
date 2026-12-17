import { useMemo, useState } from 'react'
import { HEAT_VARS, makeRamp, rampCss, textOnRamp } from './colors'
import { useCssVars } from './hooks'

export interface MatrixProps {
  /** data[row][col]. */
  data: number[][]
  rowLabels?: string[]
  colLabels?: string[]
  /** Value range for colour. Defaults to the data's min and max. */
  range?: [number, number]
  /** Outline a row, a column or single cells. */
  highlight?: { row?: number; col?: number; cells?: [number, number][] }
  /** Draw the value in each cell. */
  showValues?: boolean
  format?: (v: number) => string
  cellSize?: number
  /** Accessible description. */
  label: string
  onHover?: (cell: [number, number] | null) => void
}

/** A small heatmap grid: attention weights, alignment lattices, confusion tables. */
export function Matrix({ data, rowLabels, colLabels, range, highlight, showValues = false, format = v => v.toFixed(2), cellSize = 28, label, onHover }: MatrixProps) {
  const colors = useCssVars(HEAT_VARS)
  const lut = useMemo(() => makeRamp(HEAT_VARS.map(v => colors[v] || '#000')), [colors])
  const [hover, setHover] = useState<[number, number] | null>(null)
  const flat = data.flat()
  const [lo, hi] = range ?? [Math.min(...flat), Math.max(...flat)]
  const t = (v: number) => (hi > lo ? (v - lo) / (hi - lo) : 0)
  const cellHit = (r: number, c: number) => highlight?.cells?.some(([a, b]) => a === r && b === c)
  const set = (cell: [number, number] | null) => {
    setHover(cell)
    onHover?.(cell)
  }
  const cols = data[0]?.length ?? 0

  return (
    <div className="kit-matrix-wrap">
      <table className="kit-matrix" aria-label={label} onPointerLeave={() => set(null)}>
        {colLabels && (
          <thead>
            <tr>
              {rowLabels && <th aria-hidden="true" />}
              {colLabels.map((c, j) => (
                <th key={j} scope="col" className={highlight?.col === j || hover?.[1] === j ? 'is-on' : ''}>{c}</th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>
              {rowLabels && <th scope="row" className={highlight?.row === i || hover?.[0] === i ? 'is-on' : ''}>{rowLabels[i]}</th>}
              {row.map((v, j) => {
                const on = highlight?.row === i || highlight?.col === j || cellHit(i, j)
                return (
                  <td
                    key={j}
                    className={`${on ? 'is-hl' : ''}${hover && hover[0] === i && hover[1] === j ? ' is-hover' : ''}`}
                    style={{ width: cellSize, height: cellSize, background: rampCss(lut, t(v)), color: textOnRamp(lut, t(v)) }}
                    onPointerEnter={() => set([i, j])}
                    title={`${rowLabels?.[i] ?? i}, ${colLabels?.[j] ?? j}: ${format(v)}`}
                  >
                    {showValues ? format(v) : <span className="sr-only">{format(v)}</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {cols > 0 && hover && (
        <p className="kit-hint" aria-live="polite">
          {rowLabels?.[hover[0]] ?? `row ${hover[0]}`} → {colLabels?.[hover[1]] ?? `col ${hover[1]}`}: {format(data[hover[0]][hover[1]])}
        </p>
      )}
    </div>
  )
}
