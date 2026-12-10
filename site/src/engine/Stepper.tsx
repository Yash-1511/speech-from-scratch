import { useEffect, useRef } from 'react'
import type { Step } from './types'

interface StepperProps {
  steps: Step[]
  current: number
  visited: number[]
  onSelect: (index: number) => void
}

/** Numbered steps along the bottom of the stage. Scrolls the current one into view. */
export function Stepper({ steps, current, visited, onSelect }: StepperProps) {
  const listRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const el = listRef.current?.children[current] as HTMLElement | undefined
    const list = listRef.current
    if (!el || !list) return
    const left = el.offsetLeft - list.clientWidth / 2 + el.clientWidth / 2
    list.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [current])

  return (
    <nav className="stepper" aria-label="Steps in this lesson">
      <div className="stepper-head">
        <span className="label">In this lesson</span>
        <span className="label tabular">
          Step {current + 1} of {steps.length}
        </span>
      </div>
      <ol ref={listRef} className="stepper-list">
        {steps.map((s, i) => {
          const state = i === current ? 'current' : visited.includes(i) ? 'visited' : 'new'
          return (
            <li key={i} className={`stepper-item state-${state}`}>
              <button type="button" onClick={() => onSelect(i)} aria-current={i === current ? 'step' : undefined} aria-label={`Step ${i + 1}: ${s.title}${state === 'visited' ? ' (seen)' : ''}`}>
                <span className="stepper-num tabular">{i + 1}</span>
                <span className="stepper-title">{s.title}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
