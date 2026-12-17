import { ChevronDown, ChevronRight, CircleCheck, File, FileText, Folder, FolderOpen } from 'lucide-react'
import { useState } from 'react'
import { Icon } from '../ui/Icon'
import { isAvailable, lessonHref, modules } from './course'
import { useProgress } from './progress'
import { toneStyle } from './tone'

interface CourseTreeProps {
  currentModule?: string
  currentLesson?: string
  /** Called after the learner picks a lesson, so a drawer can close. */
  onNavigate?: () => void
}

/** Modules and lessons in order, with progress counts. Only the current module starts open. Progress sits at the foot. */
export function CourseTree({ currentModule, currentLesson, onNavigate }: CourseTreeProps) {
  const progress = useProgress()
  const [open, setOpen] = useState<Set<string>>(() => new Set(currentModule ? [currentModule] : [modules[0].slug]))
  // Moving to a lesson in another module collapses the rest again.
  const [openFor, setOpenFor] = useState(currentModule)
  if (openFor !== currentModule) {
    setOpenFor(currentModule)
    if (currentModule) setOpen(new Set([currentModule]))
  }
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
        <span className="micro">Course</span>
        <span className="micro tabular">{totalLessons} lessons</span>
      </div>
      <ul className="tree-modules">
        {modules.map(m => {
          const isOpen = open.has(m.slug)
          const done = m.lessons.filter(l => progress[l.id]?.completed).length
          const panelId = `tree-${m.slug}`
          return (
            <li key={m.slug} style={toneStyle(m.tone)}>
              <button type="button" className={`tree-module${m.slug === currentModule ? ' is-current' : ''}`} aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(m.slug)}>
                <Icon icon={isOpen ? ChevronDown : ChevronRight} size={14} className="tree-chevron" />
                <Icon icon={isOpen ? FolderOpen : Folder} size={16} className="tree-folder" />
                <span className="tree-num">{String(m.number).padStart(2, '0')}.</span>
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
                          <Icon icon={current || state === 'complete' ? CircleCheck : state === 'started' ? FileText : File} size={14} className={`tree-icon state-${state}`} />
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
        <span className="micro">Progress</span>
        <span className="tree-bar" aria-hidden="true">
          <span style={{ width: `${(doneLessons / totalLessons) * 100}%` }} />
        </span>
        <span className="tree-foot-count tabular">
          {doneLessons} / {totalLessons}
        </span>
      </div>
    </nav>
  )
}
