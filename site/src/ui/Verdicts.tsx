import type { ReactNode } from 'react'
import './figures.css'

/** A row of labelled verdicts that update as the learner changes something. */
export function Verdicts({ items }: { items: { label: string; text: ReactNode }[] }) {
  return (
    <div className="kit-verdicts" aria-live="polite">
      {items.map(it => (
        <p key={it.label}>
          <span className="label">{it.label}</span> {it.text}
        </p>
      ))}
    </div>
  )
}
