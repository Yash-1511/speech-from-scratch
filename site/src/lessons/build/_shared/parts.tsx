import type { ReactNode } from 'react'
import './build.css'

export { Bars, Chips, Scene, Source, Stat, StatRow, fmt, type BarItem } from '../../data/_shared/charts'

export interface Column<T> {
  key: string
  label: ReactNode
  cell: (row: T) => ReactNode
  align?: 'left' | 'right'
}

/** A plain table for prices, budgets and milestones. `active` marks one row in the accent colour. */
export function Table<T>({ rows, columns, active, label, onSelect, rowKey }: { rows: T[]; columns: Column<T>[]; active?: number; label: string; onSelect?: (i: number) => void; rowKey: (row: T) => string }) {
  return (
    <div className="bd-table-wrap">
      <table className="bd-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map(c => (
              <th key={c.key} className={c.align === 'right' ? 'is-num' : undefined} scope="col">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r)} className={i === active ? 'is-active' : undefined} onClick={onSelect ? () => onSelect(i) : undefined}>
              {columns.map(c => (
                <td key={c.key} className={c.align === 'right' ? 'is-num' : undefined}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Monospace lines, like a terminal or a file. */
export function Mono({ lines, label, title }: { lines: { text: string; tone?: 'mute' | 'accent' | 'data' }[]; label: string; title?: string }) {
  return (
    <figure className="bd-mono" aria-label={label}>
      {title && <figcaption className="label">{title}</figcaption>}
      <pre>
        {lines.map((l, i) => (
          <span key={i} className={l.tone ? `tone-${l.tone}` : undefined}>
            {l.text}
            {'\n'}
          </span>
        ))}
      </pre>
    </figure>
  )
}

/** A badge that marks a number as an estimate, not a measurement. */
export function Estimate({ children = 'estimate' }: { children?: ReactNode }) {
  return <span className="bd-est">{children}</span>
}
