import type { EditOp } from './text/edit'
import './figures.css'

export interface EditGridProps {
  refTokens: string[]
  hypTokens: string[]
  D: number[][]
  /** How many inner cells are filled, in reading order. Leave out to fill all of them. */
  filled?: number
  /** The cell being computed, as [i, j]. */
  active?: [number, number]
  /** Cells of the backtrace, with the edit that leads into each. */
  path?: EditOp[]
  label: string
}

const OP_MARK = { ok: '↖', sub: 'S', del: 'D', ins: 'I' } as const

/**
 * The edit-distance table. Rows are reference tokens, columns are hypothesis
 * tokens, and cell [i, j] holds the fewest edits that turn the first i
 * reference tokens into the first j hypothesis tokens.
 */
export function EditGrid({ refTokens, hypTokens, D, filled, active, path, label }: EditGridProps) {
  const m = hypTokens.length
  const isFilled = (i: number, j: number) => i === 0 || j === 0 || filled === undefined || (i - 1) * m + (j - 1) < filled
  const onPath = new Map((path ?? []).map(o => [`${o.cell[0]},${o.cell[1]}`, o.op]))
  const sources = active ? [[active[0] - 1, active[1] - 1], [active[0] - 1, active[1]], [active[0], active[1] - 1]] : []
  return (
    <div className="kit-editgrid-wrap">
      <table className="kit-editgrid" aria-label={label}>
        <thead>
          <tr>
            <th />
            <th className="kit-editgrid-empty">∅</th>
            {hypTokens.map((h, j) => (
              <th key={j} scope="col" className={active?.[1] === j + 1 ? 'is-on' : ''}>
                {h === ' ' ? '␣' : h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {D.map((row, i) => (
            <tr key={i}>
              <th scope="row" className={i === 0 ? 'kit-editgrid-empty' : active?.[0] === i ? 'is-on' : ''}>
                {i === 0 ? '∅' : refTokens[i - 1] === ' ' ? '␣' : refTokens[i - 1]}
              </th>
              {row.map((v, j) => {
                const key = `${i},${j}`
                const op = onPath.get(key)
                const isActive = active?.[0] === i && active?.[1] === j
                const isSource = sources.some(([a, b]) => a === i && b === j)
                const cls = [isActive ? 'is-active' : '', isSource ? 'is-source' : '', op ? `is-path op-${op}` : '', i === 0 && j === 0 && path ? 'is-path' : ''].join(' ')
                return (
                  <td key={j} className={cls}>
                    {isFilled(i, j) ? v : ''}
                    {op && op !== 'ok' && <span className="kit-editgrid-op">{OP_MARK[op]}</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
