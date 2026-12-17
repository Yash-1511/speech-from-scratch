import { ListChecks } from 'lucide-react'
import { Icon } from '../ui/Icon'
import { checkKey, useChecks } from './checks'
import type { Lesson } from './types'

interface CheckSummaryProps {
  lesson: Lesson
  /** Link to a step of this lesson, 0-based. */
  stepHref: (index: number) => string
}

/**
 * On the recap: how many of the lesson's checks the learner got on the first
 * try, with links back to the ones worth another look. A learning signal for
 * the learner, not a score: nothing is ranked or shared.
 */
export function CheckSummary({ lesson, stepHref }: CheckSummaryProps) {
  const records = useChecks()
  const checks = lesson.steps.flatMap((s, i) => (s.check ? [{ index: i, title: s.title, record: records[checkKey(lesson.id, s.check.id)] }] : []))
  if (checks.length === 0) return null
  const firstTry = checks.filter(c => c.record?.firstTry).length
  const missed = checks.filter(c => c.record && !c.record.firstTry)
  const open = checks.filter(c => !c.record)
  const links = (list: typeof checks) => (
    <ul className="check-summary-links">
      {list.map(c => (
        <li key={c.index}>
          <a href={stepHref(c.index)}>
            Step {c.index + 1}: {c.title}
          </a>
        </li>
      ))}
    </ul>
  )
  return (
    <section className="card check-summary">
      <p className="label card-heading">
        <Icon icon={ListChecks} size={14} />
        Your checks
      </p>
      {open.length === checks.length ? (
        <p>Not answered yet. Try {checks.length === 1 ? 'it' : 'them'} from memory:</p>
      ) : (
        <p>
          You answered {firstTry} of {checks.length} {checks.length === 1 ? 'check' : 'checks'} on the first try.
          {missed.length === 0 && open.length === 0 && ' Quick review asks them again in a later lesson, a day or more from now.'}
        </p>
      )}
      {missed.length > 0 && (
        <>
          <p className="check-summary-sub">Worth another look</p>
          {links(missed)}
        </>
      )}
      {open.length > 0 && open.length < checks.length && <p className="check-summary-sub">Not answered yet</p>}
      {open.length > 0 && links(open)}
    </section>
  )
}
