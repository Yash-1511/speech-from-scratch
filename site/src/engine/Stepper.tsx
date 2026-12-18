import { useState } from 'react'
import { KIND_LABEL } from './StepCard'
import type { Step } from './types'

interface StepperProps {
  steps: Step[]
  current: number
  visited: number[]
  onSelect: (index: number) => void
}

/**
 * The rail card under the stage: one row. At the left, "In this lesson" over
 * the title of the current step (or of the one under the pointer or focus); to
 * its right, one numbered dot per step. Labels never take a row of their own.
 */
export function Stepper({ steps, current, visited, onSelect }: StepperProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const shown = hovered ?? current

  return (
    <nav className="stepper" aria-label="Steps in this lesson">
      <div className="stepper-label" aria-hidden="true">
        <span className="micro">
          In this lesson · <span className="tabular">{shown + 1}/{steps.length}</span>
        </span>
        <span className={`stepper-caption${shown === current ? ' is-current' : ''}`}>{steps[shown].title}</span>
      </div>
      <ol className="stepper-list" onMouseLeave={() => setHovered(null)}>
        {steps.map((s, i) => {
          const state = i === current ? 'current' : visited.includes(i) ? 'visited' : 'new'
          const marked = s.kind === 'check' || s.kind === 'myth' || s.kind === 'predict'
          const kind = marked && !s.title.startsWith(KIND_LABEL[s.kind]) ? `, ${KIND_LABEL[s.kind]}` : ''
          // The thick line joins two steps the learner has both reached.
          const joined = i > 0 && state !== 'new' && (i - 1 === current || visited.includes(i - 1))
          return (
            <li key={i} className={`stepper-item state-${state}${joined ? ' is-joined' : ''}${marked ? ` mark-${s.kind}` : ''}`}>
              <button
                type="button"
                onClick={() => onSelect(i)}
                onMouseEnter={() => setHovered(i)}
                onFocus={e => e.currentTarget.matches(':focus-visible') && setHovered(i)}
                onBlur={() => setHovered(null)}
                title={s.title}
                aria-current={i === current ? 'step' : undefined}
                aria-label={`Step ${i + 1}${kind}: ${s.title}${state === 'visited' ? ' (seen)' : ''}`}
              >
                <span className="stepper-num tabular">{i + 1}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
