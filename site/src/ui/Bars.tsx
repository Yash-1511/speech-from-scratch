import type { ReactNode } from 'react'
import { formatNumber } from './Readouts'
import './figures.css'

export type BarTone = 'ink' | 'accent' | 'data' | 'mute' | 'error'

export interface BarItem {
  key?: string
  label: ReactNode
  /** null draws no bar and shows `text` alone, for "not published". */
  value: number | null
  tone?: BarTone
  /** Text after the bar. Defaults to the formatted value. */
  text?: ReactNode
  /** Second line under the label. */
  note?: ReactNode
}

export interface BarsProps {
  items: BarItem[]
  scale?: 'linear' | 'log'
  /** Right end of the axis. Defaults to the largest value. */
  max?: number
  /** Left end of a log axis. */
  min?: number
  format?: (v: number) => string
  /** Wider label column for long names. */
  labelWidth?: number
  label: string
  onSelect?: (key: string) => void
  selected?: string
}

/** Horizontal bars in plain HTML, so the text stays selectable. With `onSelect`, each row is a button. */
export function Bars({ items, scale = 'linear', max, min = 1, format = v => formatNumber(v), labelWidth = 150, label, onSelect, selected }: BarsProps) {
  const top = max ?? Math.max(...items.map(i => i.value ?? 0), 1)
  const width = (v: number) => {
    if (scale === 'log') {
      if (v <= min) return 0.5
      return Math.max(0.5, (Math.log10(v / min) / Math.log10(top / min)) * 100)
    }
    return Math.max(0.5, (v / top) * 100)
  }
  return (
    <ul className="kit-bars" aria-label={label} style={{ ['--kit-bar-label-w' as string]: `${labelWidth}px` }}>
      {items.map((it, i) => {
        const key = it.key ?? String(i)
        const body = (
          <>
            <span className="kit-bar-label">
              {it.label}
              {it.note && <span className="kit-bar-note">{it.note}</span>}
            </span>
            <span className="kit-bar-track">
              {it.value !== null && <span className={`kit-bar-fill tone-${it.tone ?? 'ink'}`} style={{ width: `${width(it.value)}%` }} />}
            </span>
            <span className="kit-bar-value tabular">{it.text ?? (it.value === null ? '—' : format(it.value))}</span>
          </>
        )
        return (
          <li key={key} className={selected === key ? 'is-selected' : undefined}>
            {onSelect ? (
              <button type="button" className="kit-bar-row" aria-pressed={selected === key} onClick={() => onSelect(key)}>
                {body}
              </button>
            ) : (
              <div className="kit-bar-row">{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
