import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { allLessons, availableLessons, lessonHref, loadLesson } from './course'
import { plain } from './inline'
import { navigate } from './router'
import type { Lesson } from './types'

interface Hit {
  href: string
  title: string
  context: string
  kind: 'lesson' | 'step'
  score: number
}

/** Load every written lesson so step titles are searchable. Lesson chunks are small and cached. */
function useLoadedLessons(open: boolean) {
  const [loaded, setLoaded] = useState<Record<string, Lesson>>({})
  useEffect(() => {
    if (!open) return
    let live = true
    Promise.all(availableLessons().map(r => loadLesson(r.module.slug, r.lesson.slug)!.then(l => [r.lesson.id, l] as const))).then(
      pairs => live && setLoaded(Object.fromEntries(pairs)),
      () => {},
    )
    return () => {
      live = false
    }
  }, [open])
  return loaded
}

function search(query: string, loaded: Record<string, Lesson>): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return allLessons.slice(0, 8).map(r => ({ href: lessonHref(r.module.slug, r.lesson.slug), title: r.lesson.title, context: `${r.module.title} · ${plain(r.lesson.idea)}`, kind: 'lesson', score: 0 }))
  const hits: Hit[] = []
  const match = (title: string, rest: string) => {
    const t = title.toLowerCase()
    const all = `${t} ${rest.toLowerCase()}`
    if (!words.every(w => all.includes(w))) return -1
    return words.reduce((s, w) => s + (t.includes(w) ? 3 : 1) + (t.startsWith(w) ? 2 : 0), 0)
  }
  for (const r of allLessons) {
    const lesson = loaded[r.lesson.id]
    const s = match(r.lesson.title, `${r.lesson.idea} ${r.module.title} ${lesson?.summary ?? ''}`)
    if (s >= 0) hits.push({ href: lessonHref(r.module.slug, r.lesson.slug), title: r.lesson.title, context: `${r.module.title} · ${plain(r.lesson.idea)}`, kind: 'lesson', score: s + 1 })
    lesson?.steps.forEach((step, i) => {
      const ss = match(step.title, '')
      if (ss >= 0) hits.push({ href: lessonHref(r.module.slug, r.lesson.slug, i + 1), title: step.title, context: `${r.lesson.title} · step ${i + 1}`, kind: 'step', score: ss })
    })
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 12)
}

/** The ⌘K palette: search lesson titles, one-line ideas and step titles. */
export function Search({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const returnFocus = useRef<Element | null>(null)
  const loaded = useLoadedLessons(open)
  const hits = useMemo(() => search(query, loaded), [query, loaded])

  useEffect(() => {
    if (open) {
      returnFocus.current = document.activeElement
      setQuery('')
      setActive(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    } else if (returnFocus.current instanceof HTMLElement) {
      returnFocus.current.focus()
    }
  }, [open])

  useEffect(() => setActive(0), [query])

  if (!open) return null

  const go = (hit: Hit | undefined) => {
    if (!hit) return
    onClose()
    navigate(hit.href)
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive(a => Math.min(hits.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(a => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(hits[active])
    } else if (e.key === 'Tab') {
      e.preventDefault()
      inputRef.current?.focus()
    }
  }

  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="search" role="dialog" aria-modal="true" aria-label="Search the course" onKeyDown={onKey}>
        <div className="search-input-row">
          <span aria-hidden="true">⌕</span>
          <input
            ref={inputRef}
            type="search"
            placeholder="Search lessons and steps"
            value={query}
            onChange={e => setQuery(e.target.value)}
            role="combobox"
            aria-expanded="true"
            aria-controls="search-results"
            aria-activedescendant={hits[active] ? `hit-${active}` : undefined}
            aria-autocomplete="list"
          />
          <kbd>Esc</kbd>
        </div>
        <ul id="search-results" role="listbox" className="search-results" aria-label="Results">
          {hits.length === 0 && <li className="search-empty">No lesson or step matches “{query}”.</li>}
          {hits.map((h, i) => (
            <li key={h.href + h.kind} id={`hit-${i}`} role="option" aria-selected={i === active} className={i === active ? 'is-active' : ''} onMouseEnter={() => setActive(i)} onClick={() => go(h)}>
              <span className="search-kind">{h.kind === 'lesson' ? 'Lesson' : 'Step'}</span>
              <span className="search-title">{h.title}</span>
              <span className="search-context">{h.context}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
