import type { ReactNode } from 'react'
import './shared.css'

/**
 * Small chart pieces shared by the data (m06) and case-study (m08) lessons.
 * They are plain HTML, so text stays selectable and both themes work from CSS tokens.
 */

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

export const fmt = (v: number, digits = 0) => v.toLocaleString('en-US', { maximumFractionDigits: digits }).replace(/,/g, ' ')

export function Bars({ items, scale = 'linear', max, min = 1, format = v => fmt(v), labelWidth = 150, label, onSelect, selected }: BarsProps) {
  const top = max ?? Math.max(...items.map(i => i.value ?? 0), 1)
  const width = (v: number) => {
    if (scale === 'log') {
      if (v <= min) return 0.5
      return Math.max(0.5, (Math.log10(v / min) / Math.log10(top / min)) * 100)
    }
    return Math.max(0.5, (v / top) * 100)
  }
  return (
    <ul className="dm-bars" aria-label={label} style={{ ['--dm-label-w' as string]: `${labelWidth}px` }}>
      {items.map((it, i) => {
        const key = it.key ?? String(i)
        const body = (
          <>
            <span className="dm-bar-label">
              {it.label}
              {it.note && <span className="dm-bar-note">{it.note}</span>}
            </span>
            <span className="dm-bar-track">
              {it.value !== null && <span className={`dm-bar-fill tone-${it.tone ?? 'ink'}`} style={{ width: `${width(it.value)}%` }} />}
            </span>
            <span className="dm-bar-value tabular">{it.text ?? (it.value === null ? '—' : format(it.value))}</span>
          </>
        )
        return (
          <li key={key} className={selected === key ? 'is-selected' : undefined}>
            {onSelect ? (
              <button type="button" className="dm-bar-row" aria-pressed={selected === key} onClick={() => onSelect(key)}>
                {body}
              </button>
            ) : (
              <div className="dm-bar-row">{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export interface StatProps {
  value: ReactNode
  label: ReactNode
  tone?: 'ink' | 'accent' | 'data'
}

export function Stat({ value, label, tone = 'ink' }: StatProps) {
  return (
    <div className={`dm-stat tone-${tone}`}>
      <span className="dm-stat-value tabular">{value}</span>
      <span className="dm-stat-label">{label}</span>
    </div>
  )
}

export function StatRow({ children }: { children: ReactNode }) {
  return <div className="dm-stats">{children}</div>
}

/** The research file a figure's numbers come from. */
export function Source({ children }: { children: ReactNode }) {
  return <p className="dm-source">Source: {children}</p>
}

export function Scene({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`dm-scene${className ? ` ${className}` : ''}`}>{children}</div>
}

export function Chips({ items, label }: { items: { text: string; tone?: 'default' | 'accent' | 'data' | 'mute' | 'error' }[]; label: string }) {
  return (
    <ul className="dm-chips" aria-label={label}>
      {items.map(c => (
        <li key={c.text} className={`dm-chip tone-${c.tone ?? 'default'}`}>
          {c.text}
        </li>
      ))}
    </ul>
  )
}
