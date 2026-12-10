import { Callout } from '../ui/Callout'
import type { Step } from './types'

const KIND_LABEL = { concept: 'Concept', problem: 'Problem', try: 'Try it', case: 'Case', recap: 'Recap' }

interface StepCardProps {
  step: Step
  index: number
  total: number
  onBack: () => void
  onNext: () => void
  /** Label for the Next button on the last step, e.g. "Next lesson: Mel scale". */
  nextLabel: string
  nextDisabled?: boolean
}

export function StepCard({ step, index, total, onBack, onNext, nextLabel, nextDisabled = false }: StepCardProps) {
  return (
    <section className="card step-card" aria-labelledby="step-title" aria-live="polite">
      <div className="step-meta">
        <span className="label tabular">
          Step {index + 1} / {total}
        </span>
        <span className={`kind-tag kind-${step.kind}`}>{KIND_LABEL[step.kind]}</span>
      </div>
      <h2 id="step-title" className="step-title" key={index}>
        {step.title}
      </h2>
      <div className="step-body">{step.body}</div>
      {step.keyIdea && <Callout tone="key">{step.keyIdea}</Callout>}
      <div className="step-nav">
        <button type="button" className="btn" onClick={onBack} disabled={index === 0}>
          <span aria-hidden="true">←</span> Back
        </button>
        <button type="button" className="btn btn-primary" onClick={onNext} disabled={nextDisabled}>
          <span className="btn-text">{nextLabel}</span> <span aria-hidden="true">→</span>
        </button>
      </div>
      <p className="key-hint">
        <kbd>←</kbd> <kbd>→</kbd> step · <kbd>R</kbd> replay · <kbd>Space</kbd> pause
      </p>
    </section>
  )
}
