import { RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from '../ui/Icon'
import { CheckQuestion, freshAttempt, pickChoice, submitChoice, type CheckAttempt } from './Check'
import { checkKey, pickReview, recordCheck, useChecks } from './checks'
import { availableLessons, lessonHref, loadLesson, type LessonRef } from './course'
import { useProgress } from './progress'
import type { StepCheck } from './types'

interface ReviewItem {
  key: string
  ref: LessonRef
  /** 0-based step of the check in its lesson. */
  index: number
  check: StepCheck
}

/** Lessons where the learner closed or finished the review in this visit, so it does not come back on every step. */
const closed = new Set<string>()

/**
 * An optional "Quick review": a small button in the lesson's title row that
 * opens one or two checks from lessons the learner has finished, missed ones
 * first, recent ones skipped (see `pickReview`). The questions open over the
 * stage, so the lesson never moves, and the button closes with one click.
 */
export function QuickReview({ lessonId }: { lessonId: string }) {
  const progress = useProgress()
  const records = useChecks()
  const [items, setItems] = useState<ReviewItem[]>([])
  const [phase, setPhase] = useState<'offer' | 'asking' | 'done'>('offer')
  const [hidden, setHidden] = useState(() => closed.has(lessonId))
  const [at, setAt] = useState(0)
  const [attempt, setAttempt] = useState<CheckAttempt>(freshAttempt)
  const [missed, setMissed] = useState<ReviewItem[]>([])
  const box = useRef<HTMLElement>(null)

  // Pick once, from the history as it was when the lesson opened; answering here must not reshuffle the questions.
  const snapshot = useRef({ progress, records })
  useEffect(() => {
    if (closed.has(lessonId)) return
    let live = true
    const { progress: done, records: history } = snapshot.current
    const refs = availableLessons().filter(r => r.lesson.id !== lessonId && done[r.lesson.id]?.completed)
    Promise.all(refs.map(r => loadLesson(r.module.slug, r.lesson.slug)!.then(l => ({ r, l })))).then(loaded => {
      if (!live) return
      const all: ReviewItem[] = loaded.flatMap(({ r, l }) => l.steps.flatMap((s, i) => (s.check ? [{ key: checkKey(l.id, s.check.id), ref: r, index: i, check: s.check }] : [])))
      const keys = pickReview(
        all.map(c => c.key),
        history,
        Date.now(),
      )
      setItems(keys.map(k => all.find(c => c.key === k)!))
    }, () => {})
    return () => {
      live = false
    }
  }, [lessonId])

  // Keep focus on an answer: a wrong one is disabled, which would drop focus out of the review.
  useEffect(() => {
    if (phase === 'asking') box.current?.querySelector<HTMLElement>('.check-choice:not(:disabled)')?.focus()
  }, [phase, at, attempt.wrong.length])

  if (hidden || items.length === 0) return null
  const item = items[at]

  const close = () => {
    closed.add(lessonId)
    setHidden(true)
  }
  const onFirstAnswer = (right: boolean) => {
    recordCheck(item.key, right)
    if (!right) setMissed(m => [...m, item])
  }
  const advance = () => {
    if (at < items.length - 1) {
      setAt(at + 1)
      setAttempt(freshAttempt)
    } else {
      closed.add(lessonId)
      setPhase('done')
    }
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (phase === 'asking' && /^[1-9]$/.test(e.key)) {
      e.preventDefault()
      setAttempt(pickChoice(item.check, attempt, Number(e.key) - 1))
    } else if (phase === 'asking' && e.key === 'Enter') {
      // Buttons other than the answers keep their own Enter.
      const t = e.target as Element
      if ((t instanceof HTMLButtonElement || t instanceof HTMLAnchorElement) && !t.closest('.check-choices')) return
      e.preventDefault()
      if (attempt.done) advance()
      else {
        const { next, first } = submitChoice(item.check, attempt)
        if (first !== null) onFirstAnswer(first)
        setAttempt(next)
      }
    }
  }

  const count = `${items.length} ${items.length === 1 ? 'question' : 'questions'}`
  return (
    <div className="qr-wrap">
      <span className="tool-chip qr-chip">
        <button type="button" className="qr-open" onClick={() => setPhase(p => (p === 'offer' ? 'asking' : p))} aria-expanded={phase !== 'offer'} title={`${count} from lessons you finished`}>
          <Icon icon={RotateCcw} size={14} />
          Quick review
          <span className="tabular tool-chip-count">{items.length}</span>
        </button>
        <button type="button" className="qr-close" onClick={close} aria-label={phase === 'offer' ? 'Not now' : 'Close quick review'} title={phase === 'offer' ? 'Not now' : 'Close'}>
          <Icon icon={X} size={14} />
        </button>
      </span>
      {phase !== 'offer' && (
        <section ref={box} className={`popover quick-review is-${phase}`} aria-label="Quick review" onKeyDown={onKeyDown}>
          <div className="qr-head">
            {phase === 'asking' ? (
              <p>
                <strong>Quick review</strong>{' '}
                <span className="qr-sub">
                  · {at + 1} of {items.length} · from <a href={lessonHref(item.ref.module.slug, item.ref.lesson.slug)}>{item.ref.lesson.title}</a>
                </span>
              </p>
            ) : (
              <p>
                <strong>Review done.</strong> <span className="qr-sub">{missed.length ? 'Worth another look:' : 'Back to the lesson.'}</span>
              </p>
            )}
            <button type="button" className="qr-close" onClick={close} aria-label="Close quick review" title="Close">
              <Icon icon={X} size={14} />
            </button>
          </div>
          {phase === 'asking' && (
            <div className="qr-body">
              <CheckQuestion key={item.key} check={item.check} attempt={attempt} onChange={setAttempt} onFirstAnswer={onFirstAnswer} />
              {attempt.done && (
                <button type="button" className="btn btn-small qr-next" onClick={advance}>
                  {at < items.length - 1 ? 'Next question' : 'Finish'}
                </button>
              )}
            </div>
          )}
          {phase === 'done' && missed.length > 0 && (
            <ul className="qr-links">
              {missed.map(m => (
                <li key={m.key}>
                  <a href={lessonHref(m.ref.module.slug, m.ref.lesson.slug, m.index + 1)}>
                    {m.ref.lesson.title}, step {m.index + 1}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
