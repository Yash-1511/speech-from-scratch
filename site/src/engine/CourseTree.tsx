import { useState } from 'react'
import { isAvailable, lessonHref, modules } from './course'
import { useProgress } from './progress'

interface CourseTreeProps {
  currentModule?: string
  currentLesson?: string
  /** Called after the learner picks a lesson, so a drawer can close. */
  onNavigate?: () => void
}

/** Modules and lessons in order, with progress counts. The current module starts open. */
export function CourseTree({ currentModule, currentLesson, onNavigate }: CourseTreeProps) {
  const progress = useProgress()
  const [open, setOpen] = useState<Set<string>>(() => new Set(currentModule ? [currentModule] : [modules[0].slug]))
  const toggle = (slug: string) =>
    setOpen(prev => {
      const next = new Set(prev)
      if (next.has(slug)) next.delete(slug)
      else next.add(slug)
      return next
    })

  const totalLessons = modules.reduce((n, m) => n + m.lessons.length, 0)
  const doneLessons = modules.reduce((n, m) => n + m.lessons.filter(l => progress[l.id]?.completed).length, 0)

  return (
    <nav className="tree" aria-label="Course">
      <div className="tree-head">
        <span className="label">Course</span>
        <span className="label tabular">{totalLessons} lessons</span>
      </div>
      <ul className="tree-modules">
        {modules.map(m => {
          const isOpen = open.has(m.slug)
          const done = m.lessons.filter(l => progress[l.id]?.completed).length
          const panelId = `tree-${m.slug}`
          return (
            <li key={m.slug}>
              <button type="button" className={`tree-module${m.slug === currentModule ? ' is-current' : ''}`} aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(m.slug)}>
                <span className="tree-chevron" aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                <span className="tree-num">{String(m.number).padStart(2, '0')}</span>
                <span className="tree-title">{m.title}</span>
                <span className="tree-count tabular" aria-label={`${done} of ${m.lessons.length} lessons complete`}>
                  {done}/{m.lessons.length}
                </span>
              </button>
              {isOpen && (
                <ul id={panelId} className="tree-lessons">
                  {m.lessons.map(l => {
                    const available = isAvailable(m.slug, l.slug)
                    const p = progress[l.id]
                    const current = m.slug === currentModule && l.slug === currentLesson
                    const state = p?.completed ? 'complete' : p ? 'started' : 'new'
                    return (
                      <li key={l.slug}>
                        <a
                          href={lessonHref(m.slug, l.slug, Math.min((p?.furthest ?? 0) + 1, p?.total ?? 1))}
                          className={`tree-lesson${current ? ' is-current' : ''}${available ? '' : ' is-soon'}`}
                          aria-current={current ? 'page' : undefined}
                          onClick={onNavigate}
                        >
                          <span className={`tree-dot state-${state}`} aria-hidden="true">
                            {state === 'complete' ? '✓' : ''}
                          </span>
                          <span className="tree-lesson-title">{l.title}</span>
                          {!available && <span className="tree-soon">soon</span>}
                          {state === 'complete' && <span className="sr-only">(complete)</span>}
                        </a>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
      <div className="tree-foot">
        <span className="label">Progress</span>
        <span className="tree-bar" aria-hidden="true">
          <span style={{ width: `${(doneLessons / totalLessons) * 100}%` }} />
        </span>
        <span className="label tabular">
          {doneLessons}/{totalLessons}
        </span>
      </div>
    </nav>
  )
}
