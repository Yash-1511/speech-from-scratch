import { ArrowRight } from 'lucide-react'
import { findLesson, lessonHref } from '../../engine/course'
import { Icon } from '../../ui/Icon'

/**
 * A link back to the lesson step that shows an idea in motion. Practice,
 * cheatsheets and blueprints all use it. `title` is the step's title, so
 * see.test.ts can catch a link that drifted after a lesson changed.
 */
export interface StepRef {
  /** `<module-slug>/<lesson-slug>` */
  lesson: string
  /** 1-based, as in the URL. */
  step: number
  title: string
}

/** Every ref made with `see`, for the link check in see.test.ts. */
export const ALL_REFS: StepRef[] = []

export function see(lesson: string, step: number, title: string): StepRef {
  const ref = { lesson, step, title }
  ALL_REFS.push(ref)
  return ref
}

export function refHref(ref: StepRef) {
  const [m, l] = ref.lesson.split('/')
  return lessonHref(m, l, ref.step)
}

export function SeeLink({ r, short = false }: { r: StepRef; short?: boolean }) {
  const [m, l] = r.lesson.split('/')
  const entry = findLesson(m, l)
  return (
    <a className="sx-see" href={refHref(r)}>
      {!short && entry && <span className="sx-see-lesson">{entry.lesson.title}</span>}
      <span className="sx-see-step">
        Step {r.step}: {r.title}
        <Icon icon={ArrowRight} size={14} />
      </span>
    </a>
  )
}

export function SeeLinks({ refs, label = 'See it in the lesson' }: { refs: StepRef[]; label?: string }) {
  if (!refs.length) return null
  return (
    <div className="sx-see-list">
      <span className="label">{label}</span>
      <ul>
        {refs.map(r => (
          <li key={`${r.lesson}/${r.step}`}>
            <SeeLink r={r} />
          </li>
        ))}
      </ul>
    </div>
  )
}
