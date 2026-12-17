import { useLayoutEffect, useRef, useState } from 'react'
import { KIND_LABEL } from './StepCard'
import type { Step } from './types'

interface StepperProps {
  steps: Step[]
  current: number
  visited: number[]
  onSelect: (index: number) => void
}

/**
 * Numbered steps in the rail card under the stage, all on one line. When every
 * short label fits its column (in two lines at most, no word split) the labels
 * show; when one doesn't, the labels hide and a single caption names the
 * current step, or the one under the pointer or focus, clamped so it never
 * runs off either end.
 */
export function Stepper({ steps, current, visited, onSelect }: StepperProps) {
  const listRef = useRef<HTMLOListElement>(null)
  const captionRef = useRef<HTMLSpanElement>(null)
  const [compact, setCompact] = useState(false)
  const [hovered, setHovered] = useState<number | null>(null)
  const [width, setWidth] = useState(0)
  const shown = hovered ?? current

  // The labels keep their layout while hidden, so this measures the same thing in both modes.
  // It runs again on a step change because the current label is semibold, so wider.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const titles = [...list.querySelectorAll<HTMLElement>('.stepper-title')]
      setCompact(titles.some(t => t.scrollWidth > t.clientWidth || t.scrollHeight > t.clientHeight))
      setWidth(list.clientWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => observer.disconnect()
  }, [steps, current])

  useLayoutEffect(() => {
    const list = listRef.current
    const caption = captionRef.current
    const node = list?.children[shown]?.querySelector<HTMLElement>('.stepper-num')
    if (!list || !caption || !node) return
    const centre = node.getBoundingClientRect().left + node.offsetWidth / 2 - list.getBoundingClientRect().left
    const left = Math.min(list.clientWidth - caption.offsetWidth, Math.max(0, centre - caption.offsetWidth / 2))
    caption.style.transform = `translateX(${left}px)`
  }, [shown, compact, width])

  return (
    <nav className={`stepper${compact ? ' is-compact' : ''}`} aria-label="Steps in this lesson">
      <ol ref={listRef} className="stepper-list" onMouseLeave={() => setHovered(null)}>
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
                title={compact ? undefined : s.title}
                aria-current={i === current ? 'step' : undefined}
                aria-label={`Step ${i + 1}${kind}: ${s.title}${state === 'visited' ? ' (seen)' : ''}`}
              >
                <span className="stepper-num tabular">{i + 1}</span>
                <span className="stepper-title">{s.short ?? s.title}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {compact && (
        <span ref={captionRef} className={`stepper-caption${shown === current ? ' is-current' : ''}`} aria-hidden="true">
          {steps[shown].title}
        </span>
      )}
    </nav>
  )
}
