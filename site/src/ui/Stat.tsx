import type { ReactNode } from 'react'
import './figures.css'

export interface StatProps {
  value: ReactNode
  label: ReactNode
  tone?: 'ink' | 'accent' | 'data'
}

/** One big number with a line under it. Put several in a StatRow. */
export function Stat({ value, label, tone = 'ink' }: StatProps) {
  return (
    <div className={`kit-stat tone-${tone}`}>
      <span className="kit-stat-value tabular">{value}</span>
      <span className="kit-stat-label">{label}</span>
    </div>
  )
}

export function StatRow({ children }: { children: ReactNode }) {
  return <div className="kit-stats">{children}</div>
}

/** A badge that marks a number as an estimate, not a measurement. */
export function Estimate({ children = 'estimate' }: { children?: ReactNode }) {
  return <span className="kit-est">{children}</span>
}
