import { BookOpen } from 'lucide-react'
import { Icon } from '../ui/Icon'
import { lessonHref, type LessonRef } from './course'
import { JOURNEY, STAGE_LABEL, journeyPlace } from './journey'
import './story.css'

// The storytelling layer from docs/STORY.md: where the learner's recording is,
// the lesson's opening question, and the question that leads into the next lesson.

export function Journey({ moduleSlug, lessonId }: { moduleSlug: string; lessonId: string }) {
  const place = journeyPlace(moduleSlug, lessonId)
  if (!place) return null
  const at = JOURNEY.indexOf(place.stage)
  return (
    <div className="journey">
      <ol aria-label="Where your recording is, from air to text">
        {JOURNEY.map((stage, i) => (
          <li key={stage} className={i < at ? 'is-past' : i === at ? 'is-here' : undefined} aria-current={i === at ? 'step' : undefined} title={STAGE_LABEL[stage]}>
            <span className="journey-dot" aria-hidden="true" />
            <span className="journey-label">{STAGE_LABEL[stage]}</span>
          </li>
        ))}
      </ol>
      <p className="journey-note">Your hello {place.note}</p>
    </div>
  )
}

/** Set off on the first step, where it opens the lesson; a quieter line after that. */
export function Mystery({ text, first, answered }: { text: string; first: boolean; answered: boolean }) {
  return (
    <p className={`mystery${first ? ' is-open' : ' is-quiet'}`} title={first ? undefined : text}>
      <span className="mystery-label">{answered ? 'The question you answered' : 'The question'}</span> <span className="mystery-text">{text}</span>
    </p>
  )
}

/**
 * On the recap: the question this lesson leaves open, and the lesson that
 * answers it. The step card's Next button already reads "Next chapter: …", so
 * this card stays small and names the lesson as a link.
 */
export function NextChapter({ cliffhanger, next }: { cliffhanger: string; next: LessonRef | null }) {
  return (
    <section className="card next-chapter" aria-labelledby="next-chapter-heading">
      <p id="next-chapter-heading" className="label card-heading">
        <Icon icon={BookOpen} size={14} />
        {next ? (
          <>
            Next chapter ·{' '}
            <a href={lessonHref(next.module.slug, next.lesson.slug)}>{next.lesson.title}</a>
          </>
        ) : (
          'Where you go from here'
        )}
      </p>
      <p className="next-chapter-question">{cliffhanger}</p>
    </section>
  )
}
