import type { ReactNode } from 'react'
import './figures.css'

export interface TableColumn<T> {
  key: string
  label: ReactNode
  cell: (row: T) => ReactNode
  align?: 'left' | 'right'
}

export interface TableProps<T> {
  rows: T[]
  columns: TableColumn<T>[]
  /** Marks one row in the accent colour. */
  active?: number
  label: string
  onSelect?: (i: number) => void
  rowKey: (row: T) => string
}

/** A plain table for prices, budgets and milestones. Right-aligned columns use tabular figures. */
export function Table<T>({ rows, columns, active, label, onSelect, rowKey }: TableProps<T>) {
  return (
    <div className="kit-table-wrap">
      <table className="kit-table" aria-label={label}>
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
