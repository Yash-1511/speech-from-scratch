import { ArrowLeft, ArrowRight, CornerDownRight, Eye, Lightbulb, Link2, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Icon } from '../ui/Icon'
import { CheckQuestion, freshAttempt, type CheckAttempt } from './Check'
import { toneStyle } from './tone'
import type { Step, StepAside, StepKind, Tone } from './types'

export const KIND_LABEL: Record<StepKind, string> = { problem: 'Problem', idea: 'Idea', predict: 'Predict', try: 'Try it', case: 'Case', myth: 'Myth', check: 'Check', recap: 'Recap' }

export const KIND_TONE: Record<StepKind, Tone> = { problem: 'red', idea: 'green', predict: 'violet', try: 'blue', case: 'teal', myth: 'orange', check: 'amber', recap: 'sand' }

const ASIDE: Record<StepAside['label'], { icon: LucideIcon; tone: Tone }> = {
  'Good to know': { icon: Lightbulb, tone: 'green' },
  'Watch out': { icon: TriangleAlert, tone: 'orange' },
  Needs: { icon: Link2, tone: 'blue' },
  So: { icon: CornerDownRight, tone: 'violet' },
}

const OP = { '+': { name: 'add', label: 'Added', tone: 'green' }, '~': { name: 'change', label: 'Changed', tone: 'amber' }, '-': { name: 'remove', label: 'Removed', tone: 'red' } } as const

interface StepCardProps {
  /** Every step of the lesson: the text area is as tall as the longest one, so Back and Next never move. */
  steps: Step[]
  index: number
  onBack: () => void
  onNext: () => void
  /** Label for the Next button, e.g. "Next: Stack" or "Next lesson: Mel scale". */
  nextLabel: string
  nextDisabled?: boolean
  /** The choice the learner tapped on this predict step. */
  guess?: string
  onGuess?: (choice: string) => void
  /** On the step after a predict step: what the learner guessed there. */
  previousGuess?: string
  /** On a check step: this visit's attempt, and where to send changes to it. */
  attempt?: CheckAttempt
  onAttempt?: (next: CheckAttempt) => void
  onFirstAnswer?: (right: boolean) => void
}

/** How a check step looks at its tallest: answered, with the explanation showing. */
const answered = (step: Step): CheckAttempt => ({ selected: step.check?.answer ?? null, wrong: [], done: true, revealed: true })

export function StepCard({ steps, index, onBack, onNext, nextLabel, nextDisabled = false, guess, onGuess, previousGuess, attempt, onAttempt, onFirstAnswer }: StepCardProps) {
  const step = steps[index]
  const predict = step.kind === 'predict'
  const pickable = (predict && step.choices) || step.check
  return (
    <section className={`card step-card is-${step.kind}`} aria-labelledby="step-title" aria-live="polite">
      <div className="step-meta">
        <span className="micro tabular">
          Step {index + 1} / {steps.length}
        </span>
        <span className="kind-tag" style={toneStyle(KIND_TONE[step.kind])}>
          {KIND_LABEL[step.kind]}
        </span>
      </div>
      {/* Every step, at its tallest, is laid out invisibly in the same grid cell as the current one, so the cell takes the longest step's height.
          The recap skips this: it is the last step, and the cards under it need the room. */}
      <div className="step-stack">
        {step.kind !== 'recap' && steps.map((s, i) => (
          <div key={i} className="step-ghost" aria-hidden="true" inert>
            <StepContent step={s} echo={i > 0 && steps[i - 1].kind === 'predict' ? '…' : undefined} attempt={s.check ? answered(s) : undefined} />
          </div>
        ))}
        <StepContent key={index} step={step} titleId="step-title" echo={previousGuess} guess={guess} onGuess={onGuess} attempt={attempt} onAttempt={onAttempt} onFirstAnswer={onFirstAnswer} />
      </div>
      <div className="step-nav">
        <button type="button" className="btn" onClick={onBack} disabled={index === 0}>
          <Icon icon={ArrowLeft} /> Back
        </button>
        <button type="button" className="btn btn-primary" onClick={onNext} disabled={nextDisabled}>
          <span className="btn-text">{nextLabel}</span> <Icon icon={predict ? Eye : ArrowRight} />
        </button>
      </div>
      <p className="key-hint">
        {pickable && (
          <>
            <kbd>1</kbd>–<kbd>{Math.min(9, (step.check?.choices ?? step.choices ?? []).length)}</kbd> choose · <kbd>Enter</kbd> {step.check && !attempt?.done ? 'check' : 'next'} ·{' '}
          </>
        )}
        <kbd>←</kbd> <kbd>→</kbd> step{!pickable && <> · <kbd>R</kbd> replay · <kbd>Space</kbd> pause</>}
      </p>
    </section>
  )
}

interface StepContentProps {
  step: Step
  titleId?: string
  /** "You guessed: …" on the step after a predict step. */
  echo?: string
  guess?: string
  onGuess?: (choice: string) => void
  attempt?: CheckAttempt
  onAttempt?: (next: CheckAttempt) => void
  onFirstAnswer?: (right: boolean) => void
}

function StepContent({ step, titleId, echo, guess, onGuess, attempt, onAttempt, onFirstAnswer }: StepContentProps) {
  return (
    <div className={`step-content is-${step.kind}`}>
      <h2 id={titleId} className="step-title">
        {step.title}
      </h2>
      {echo && <p className="step-guess-echo">You guessed: {echo}</p>}
      {step.body && <div className="step-body">{step.body}</div>}
      {step.kind === 'predict' && step.choices && (
        <div className="step-choices" role="group" aria-label="Your guess">
          {step.choices.map((c, i) => (
            <button key={c} type="button" className="btn btn-small" aria-pressed={guess === c} aria-keyshortcuts={i < 9 ? String(i + 1) : undefined} onClick={() => onGuess?.(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
      {step.check && <CheckQuestion check={step.check} attempt={attempt ?? freshAttempt} onChange={a => onAttempt?.(a)} onFirstAnswer={r => onFirstAnswer?.(r)} />}
      {step.aside && (
        <aside className="step-aside" style={toneStyle(ASIDE[step.aside.label].tone)}>
          <p className="step-aside-label">
            <span className="step-aside-icon" aria-hidden="true">
              <Icon icon={ASIDE[step.aside.label].icon} size={14} />
            </span>
            {step.aside.label}
          </p>
          <div className="step-aside-body">{step.aside.body}</div>
        </aside>
      )}
      {step.changed && step.changed.length > 0 && (
        <div className="step-changed">
          <p className="micro">What changed</p>
          <ul>
            {step.changed.map((c, i) => (
              <li key={i}>
                <span className={`step-op op-${OP[c.op].name}`} style={toneStyle(OP[c.op].tone)} aria-label={OP[c.op].label}>
                  {c.op === '-' ? '−' : c.op}
                </span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
