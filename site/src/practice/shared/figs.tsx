import type { KeyboardEvent, ReactNode } from 'react'
import { IsoBlock, type IsoBlockProps } from '../../ui'

/**
 * An IsoBlock the learner can click, for "spot the weak point". It must sit
 * inside an IsoStage. `right` colours the block once it is picked.
 */
export function HotBlock({ id, choice, right, onChoose, ...block }: IsoBlockProps & { id: string; choice: string | null; right: boolean; onChoose: (id: string) => void }) {
  const picked = choice === id
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onChoose(id)
    }
  }
  return (
    <g className={`pr-hot${picked ? (right ? ' is-picked-good' : ' is-picked-bad') : ''}`} role="button" tabIndex={0} aria-label={`${block.label ?? id}${block.sublabel ? `, ${block.sublabel}` : ''}`} aria-pressed={picked} onClick={() => onChoose(id)} onKeyDown={onKey}>
      <IsoBlock {...block} active={block.active || picked} tone={picked && right ? 'green' : block.tone} state={picked && !right ? 'fail' : block.state} />
    </g>
  )
}

/** One line under a figure saying what the result is. */
export function Result({ good, children }: { good?: boolean; children: ReactNode }) {
  return <p className={`pr-verdict-line${good === undefined ? '' : good ? ' is-good' : ' is-bad'}`}>{children}</p>
}

/** Thousands with a non-breaking space, as the course writes them. */
export const num = (v: number, digits = 0) => v.toLocaleString('en-US', { maximumFractionDigits: digits }).replace(/,/g, ' ')
