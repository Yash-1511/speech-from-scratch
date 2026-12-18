import { X } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { findLesson, findModule } from './engine/course'
import { CourseTree } from './engine/CourseTree'
import { Header } from './engine/Header'
import { Home } from './engine/Home'
import { LessonPage } from './engine/LessonPage'
import { NotFound } from './engine/NotFound'
import { useRoute } from './engine/router'
import { Search } from './engine/Search'
import { Icon } from './ui/Icon'

const sectionPages = {
  practice: lazy(() => import('./practice/PracticePage')),
  cheatsheets: lazy(() => import('./cheatsheets/CheatsheetsPage')),
  blueprints: lazy(() => import('./blueprints/BlueprintsPage')),
}

const KitGallery = lazy(() => import('./ui/KitGallery'))

export function App() {
  const route = useRoute()
  const [searchOpen, setSearchOpen] = useState(false)
  const [treeOpen, setTreeOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(o => !o)
      } else if (e.key === 'Escape') setTreeOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    setTreeOpen(false)
    // A module route scrolls to its own card on the home page.
    if (route.name !== 'module') window.scrollTo(0, 0)
  }, [route.name, route.name === 'lesson' ? `${route.module}/${route.lesson}` : route.name === 'section' ? `${route.section}/${route.id}` : ''])

  const lessonRef = route.name === 'lesson' ? findLesson(route.module, route.lesson) : null
  const moduleEntry = route.name === 'module' ? findModule(route.module) : null

  let page
  if (route.name === 'home') page = <Home />
  else if (route.name === 'module' && moduleEntry) page = <Home highlightModule={moduleEntry.slug} />
  else if (route.name === 'lesson' && lessonRef) page = <LessonPage lessonRef={lessonRef} step={route.step} searchOpen={searchOpen} />
  else if (route.name === 'section') {
    const SectionPage = sectionPages[route.section]
    page = (
      <Suspense fallback={<p className="loading label">Loading…</p>}>
        <SectionPage id={route.id} />
      </Suspense>
    )
  } else if (route.name === 'kit')
    page = (
      <Suspense fallback={<p className="loading label">Loading…</p>}>
        <KitGallery />
      </Suspense>
    )
  else page = <NotFound path={route.name === 'notFound' ? route.path : window.location.hash.replace(/^#\/?/, '')} />

  return (
    <div className={`app route-${route.name}`}>
      <Header onSearch={() => setSearchOpen(true)} onOpenTree={lessonRef ? () => setTreeOpen(true) : undefined} treeOpen={treeOpen} />
      {page}
      {lessonRef && (
        <div className={`drawer${treeOpen ? ' is-open' : ''}`} aria-hidden={!treeOpen} inert={!treeOpen}>
          <div className="drawer-scrim" onClick={() => setTreeOpen(false)} />
          <div className="drawer-panel" role="dialog" aria-modal="true" aria-label="Course outline">
            <button type="button" className="icon-btn drawer-close" onClick={() => setTreeOpen(false)} aria-label="Close the course outline">
              <Icon icon={X} />
            </button>
            <CourseTree currentModule={lessonRef.module.slug} currentLesson={lessonRef.lesson.slug} onNavigate={() => setTreeOpen(false)} />
          </div>
        </div>
      )}
      <Search open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
