import type { ReactNode } from 'react'

export interface CalloutProps {
  /** key: the one thing to remember. note: an aside. warn: a trap to avoid. */
  tone?: 'key' | 'note' | 'warn'
  title?: string
  children: ReactNode
}

const TITLES = { key: 'Key idea', note: 'Note', warn: 'Watch out' }
const ICONS = { key: '◆', note: 'i', warn: '!' }

export function Callout({ tone = 'note', title, children }: CalloutProps) {
  return (
    <aside className={`kit-callout kit-callout-${tone}`}>
      <span className="kit-callout-icon" aria-hidden="true">{ICONS[tone]}</span>
      <div>
        <p className="kit-callout-title">{title ?? TITLES[tone]}</p>
        <div className="kit-callout-body">{children}</div>
      </div>
    </aside>
  )
}
