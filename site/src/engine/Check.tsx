import { Check as CheckIcon, Eye } from 'lucide-react'
import { Icon } from '../ui/Icon'
import type { StepCheck } from './types'

/** One go at a check: what is selected, which answers were wrong, and whether it is settled. */
export interface CheckAttempt {
  selected: number | null
  wrong: number[]
  /** Answered right, or the learner asked to see the answer. */
  done: boolean
  revealed: boolean
}

export const freshAttempt: CheckAttempt = { selected: null, wrong: [], done: false, revealed: false }

/** Select a choice. Wrong answers already tried, and settled checks, ignore it. */
export function pickChoice(check: StepCheck, a: CheckAttempt, i: number): CheckAttempt {
  if (a.done || i < 0 || i >= check.choices.length || a.wrong.includes(i)) return a
  return { ...a, selected: i }
}

/**
 * Confirm the selected choice. `first` is whether it was right when this is the
 * attempt's first answer, and null otherwise, so callers record only first tries.
 */
export function submitChoice(check: StepCheck, a: CheckAttempt): { next: CheckAttempt; first: boolean | null } {
  if (a.done || a.selected === null) return { next: a, first: null }
  const right = a.selected === check.answer
  const first = a.wrong.length === 0 ? right : null
  return { next: right ? { ...a, done: true } : { ...a, wrong: [...a.wrong, a.selected], selected: null }, first }
}

interface CheckQuestionProps {
  check: StepCheck
  attempt: CheckAttempt
  onChange: (next: CheckAttempt) => void
  /** Called once per attempt, with whether the first answer was right. */
  onFirstAnswer: (right: boolean) => void
  /** Id for the question, so the surrounding card can point its label at it. */
  questionId?: string
}

/**
 * A question answered from memory. Wrong answers turn amber and stay
 * disabled, so a retry is always a new choice; a right answer or "Show the
 * answer" settles it and shows the one-line explanation. No points, no streaks.
 */
export function CheckQuestion({ check, attempt, onChange, onFirstAnswer, questionId }: CheckQuestionProps) {
  const submit = () => {
    const { next, first } = submitChoice(check, attempt)
    if (first !== null) onFirstAnswer(first)
    onChange(next)
  }
  const reveal = () => {
    // Showing the answer before any try counts as a miss for review.
    if (attempt.wrong.length === 0) onFirstAnswer(false)
    onChange({ ...attempt, selected: check.answer, done: true, revealed: true })
  }
  const lastWrong = attempt.wrong.length > 0 && !attempt.done
  return (
    <div className={`check${attempt.done ? ' is-done' : ''}`}>
      <div className="check-question" id={questionId}>
        {check.question}
      </div>
      <div className="check-choices" role="group" aria-label="Answers">
        {check.choices.map((c, i) => {
          const wrong = attempt.wrong.includes(i)
          const right = attempt.done && i === check.answer
          const state = right ? 'right' : wrong ? 'wrong' : attempt.selected === i ? 'selected' : 'idle'
          return (
            <button
              key={c}
              type="button"
              className={`check-choice is-${state}`}
              aria-pressed={attempt.selected === i}
              disabled={wrong || (attempt.done && !right)}
              onClick={() => onChange(pickChoice(check, attempt, i))}
            >
              <span className="check-key tabular" aria-hidden="true">
                {right ? <Icon icon={CheckIcon} size={14} /> : i + 1}
              </span>
              <span className="check-choice-text">{c}</span>
              {wrong && <span className="check-choice-note">Not quite</span>}
              {right && <span className="sr-only">(right answer)</span>}
            </button>
          )
        })}
      </div>
      <div className="check-feedback" aria-live="polite">
        {attempt.done ? (
          <div className={`check-explain${attempt.revealed ? ' is-revealed' : ''}`}>
            <p className="check-verdict">{attempt.revealed ? `The answer: ${check.choices[check.answer]}.` : attempt.wrong.length ? 'Right, on a retry.' : 'Right.'}</p>
            <div>{check.explain}</div>
          </div>
        ) : (
          <div className="check-actions">
            <button type="button" className="btn btn-small" onClick={submit} disabled={attempt.selected === null}>
              Check answer
            </button>
            {lastWrong && (
              <>
                <span className="check-hint">Try another answer.</span>
                <button type="button" className="check-reveal" onClick={reveal}>
                  <Icon icon={Eye} size={14} /> Show the answer
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
