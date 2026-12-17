import { Info, Lightbulb, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'

export interface CalloutProps {
  /** key: the one thing to remember. note: an aside. warn: a trap to avoid. */
  tone?: 'key' | 'note' | 'warn'
  title?: string
  children: ReactNode
}

const TITLES = { key: 'Key idea', note: 'Note', warn: 'Watch out' }
const ICONS = { key: Lightbulb, note: Info, warn: TriangleAlert }

export function Callout({ tone = 'note', title, children }: CalloutProps) {
  return (
    <aside className={`kit-callout kit-callout-${tone}`}>
      <span className="kit-callout-icon" aria-hidden="true">
        <Icon icon={ICONS[tone]} size={14} />
      </span>
      <div>
        <p className="kit-callout-title">{title ?? TITLES[tone]}</p>
        <div className="kit-callout-body">{children}</div>
      </div>
    </aside>
  )
}
