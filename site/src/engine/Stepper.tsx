import { useEffect, useRef } from 'react'
import type { Step } from './types'

interface StepperProps {
  steps: Step[]
  current: number
  visited: number[]
  onSelect: (index: number) => void
}

/**
 * Numbered steps along the bottom of the stage. Centres the current one when
 * the list scrolls, but never past either end, so the first and last labels
 * stay whole.
 */
export function Stepper({ steps, current, visited, onSelect }: StepperProps) {
  const listRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const el = listRef.current?.children[current] as HTMLElement | undefined
    const list = listRef.current
    if (!el || !list) return
    // offsetLeft counts from the nearest positioned ancestor, not the list, so measure against the list itself.
    const offset = el.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft
    const max = list.scrollWidth - list.clientWidth
    const left = Math.min(max, Math.max(0, offset - (list.clientWidth - el.offsetWidth) / 2))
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
