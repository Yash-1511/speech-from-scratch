import { useCallback, useEffect, useMemo, useState } from 'react'
import { CodePanel } from '../ui/CodePanel'
import { useReducedMotion } from '../ui/hooks'
import { Readouts } from '../ui/Readouts'
import { lessonHref, loadLesson, neighbours, repoUrl, type LessonRef } from './course'
import { CourseTree } from './CourseTree'
import { Inline } from './inline'
import { isTypingTarget, useWindowKeys } from './keys'
import { learnedCount, markVisited, useProgress } from './progress'
import { ReadoutsContext } from './readouts'
import { navigate } from './router'
import { StepCard } from './StepCard'
import { Stepper } from './Stepper'
import type { Lesson, Readout } from './types'

interface LessonPageProps {
  lessonRef: LessonRef
  step: number
  searchOpen: boolean
}

export function LessonPage({ lessonRef, step, searchOpen }: LessonPageProps) {
  const { module, lesson: entry } = lessonRef
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [failed, setFailed] = useState(false)
  const pending = useMemo(() => loadLesson(module.slug, entry.slug), [module.slug, entry.slug])

  useEffect(() => {
    let live = true
    setLesson(null)
    setFailed(false)
    pending?.then(
      l => live && setLesson(l),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [pending])

  useEffect(() => {
    document.title = `${entry.title} · Speech From Scratch`
  }, [entry.title])

  return (
    <div className="lesson-layout">
      <aside className="pane pane-tree" aria-label="Course outline">
        <CourseTree currentModule={module.slug} currentLesson={entry.slug} />
      </aside>
      {!pending ? (
        <ComingSoon lessonRef={lessonRef} />
      ) : failed ? (
        <main id="main" tabIndex={-1} className="pane pane-stage">
          <p className="card">This lesson failed to load. Reload the page to try again.</p>
        </main>
      ) : !lesson ? (
        <main id="main" tabIndex={-1} className="pane pane-stage" aria-busy="true">
          <p className="loading label">Loading lesson…</p>
        </main>
      ) : (
        <LessonBody key={lesson.id} lesson={lesson} lessonRef={lessonRef} step={step} searchOpen={searchOpen} />
      )}
    </div>
  )
}

function LessonBody({ lesson, lessonRef, step, searchOpen }: { lesson: Lesson; lessonRef: LessonRef; step: number; searchOpen: boolean }) {
  const { module, lesson: entry } = lessonRef
  const total = lesson.steps.length
  const index = Math.min(Math.max(step, 1), total) - 1
  const current = lesson.steps[index]
  const progress = useProgress()[lesson.id]
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const [replay, setReplay] = useState(0)
  const [readouts, setReadoutValues] = useState<Readout[]>(lesson.readouts ?? [])
  const { next: nextLesson } = neighbours(lessonRef)
  const playing = !paused && !reduced

  useEffect(() => {
    if (step !== index + 1) navigate(lessonHref(module.slug, entry.slug, index + 1), { replace: true })
  }, [step, index, module.slug, entry.slug])

  useEffect(() => {
    markVisited(lesson.id, index, total)
  }, [lesson.id, index, total])

  // Readouts start from the lesson defaults on every step, so a Stage only sets
  // the ones that apply. The setter changes identity with the step, which re-runs
  // every Stage effect that lists it as a dependency after the reset.
  const [readoutStep, setReadoutStep] = useState(index)
  if (readoutStep !== index) {
    setReadoutStep(index)
    setReadoutValues(lesson.readouts ?? [])
  }

  const setReadouts = useCallback((values: Record<string, string | number>) => {
    setReadoutValues(prev => {
      let changed = false
      const next = prev.map(r => {
        if (!(r.id in values) || values[r.id] === r.value) return r
        changed = true
        return { ...r, value: values[r.id] }
      })
      return changed ? next : prev
    })
  }, [index])

  const go = (i: number) => {
    if (i >= 0 && i < total) navigate(lessonHref(module.slug, entry.slug, i + 1), { replace: true })
  }
  const goNext = () => {
    if (index < total - 1) go(index + 1)
    else if (nextLesson) navigate(lessonHref(nextLesson.module.slug, nextLesson.lesson.slug))
  }
  const doReplay = () => {
    setReplay(r => r + 1)
    setReadoutValues(lesson.readouts ?? [])
    setPaused(false)
  }

  useWindowKeys(e => {
    if (searchOpen || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(index + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(index - 1)
    } else if (e.key === 'r' || e.key === 'R') {
      doReplay()
    } else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) {
      e.preventDefault()
      setPaused(p => !p)
    }
  })

  const learned = learnedCount(lesson.youWillLearn.length, progress)
  const nextLabel = index < total - 1 ? `Next: ${lesson.steps[index + 1].title}` : nextLesson ? `Next lesson: ${nextLesson.lesson.title}` : 'Finished'
  const Stage = lesson.Stage

  return (
    <>
      <main id="main" tabIndex={-1} className="pane pane-stage">
        <header className="lesson-head">
          <p className="crumb label">
            <a href={`#/${module.slug}`}>
              {String(module.number).padStart(2, '0')} {module.title}
            </a>
            <span aria-hidden="true"> / </span>
            Lesson {module.lessons.indexOf(entry) + 1} of {module.lessons.length}
          </p>
          <div className="lesson-title-row">
            <h1>{lesson.title}</h1>
            <ul className="chips" aria-label="About this lesson">
              <li className="chip">{lesson.minutes} min</li>
              <li className="chip">{lesson.level}</li>
              <li className="chip">{total} steps</li>
            </ul>
          </div>
          <p className="lesson-summary">{lesson.summary}</p>
        </header>

        <section className="card stage-card" aria-label="Interactive figure">
          <div className="stage-top">
            {readouts.length > 0 ? <Readouts items={readouts} /> : <span />}
            <div className="stage-buttons">
              <button type="button" className="btn btn-small" onClick={doReplay}>
                <span aria-hidden="true">↺</span> Replay
              </button>
              <button
                type="button"
                className="btn btn-small"
                onClick={() => setPaused(p => !p)}
                aria-pressed={paused}
                disabled={reduced}
                aria-label={reduced ? 'Animation disabled because reduced motion is enabled' : paused ? 'Play explanatory animation' : 'Pause explanatory animation'}
              >
                {reduced ? 'Motion reduced' : paused ? '▶ Play' : '❚❚ Pause'}
              </button>
            </div>
          </div>
          <div className="stage">
            <ReadoutsContext.Provider value={setReadouts}>
              <Stage key={replay} step={current} stepIndex={index} playing={playing} />
            </ReadoutsContext.Provider>
          </div>
          <Stepper steps={lesson.steps} current={index} visited={progress?.visited ?? []} onSelect={go} />
        </section>
      </main>

      <aside className="pane pane-side" aria-label="Step details">
        <StepCard step={current} index={index} total={total} onBack={() => go(index - 1)} onNext={goNext} nextLabel={nextLabel} nextDisabled={index === total - 1 && !nextLesson} />

        {current.code && <CodePanel source={current.code.source} language={current.code.language} highlight={current.code.highlight} title={current.code.title} />}

        <section className="card learn-card" aria-labelledby="learn-title">
          <h2 id="learn-title" className="label">
            You will learn
          </h2>
          <ul className="checklist">
            {lesson.youWillLearn.map((item, i) => (
              <li key={i} className={i < learned ? 'is-done' : ''}>
                <span className="check" aria-hidden="true">
                  {i < learned ? '✓' : ''}
                </span>
                <span>{item}</span>
                {i < learned && <span className="sr-only">(covered)</span>}
              </li>
            ))}
          </ul>
        </section>

        <section className="card build-card">
          <p className="label">Build it</p>
          <p>
            Do the same thing in code in{' '}
            {repoUrl ? (
              <a href={`${repoUrl}/blob/main/${lesson.notebook}`} target="_blank" rel="noreferrer">
                <code>{lesson.notebook}</code>
              </a>
            ) : (
              <code>{lesson.notebook}</code>
            )}
            .
          </p>
        </section>
      </aside>
    </>
  )
}

function ComingSoon({ lessonRef }: { lessonRef: LessonRef }) {
  const { module, lesson } = lessonRef
  const { next } = neighbours(lessonRef)
  return (
    <main id="main" tabIndex={-1} className="pane pane-stage">
      <header className="lesson-head">
        <p className="crumb label">
          {String(module.number).padStart(2, '0')} {module.title} / {lesson.id}
        </p>
        <h1>{lesson.title}</h1>
      </header>
      <section className="card soon-card">
        <span className="kind-tag">Coming soon</span>
        <p className="soon-idea">
          <Inline text={lesson.idea} />
        </p>
        <p>This lesson is not written yet. The idea above is what it will teach.</p>
        {next && (
          <a className="btn" href={lessonHref(next.module.slug, next.lesson.slug)}>
            Next: {next.lesson.title} <span aria-hidden="true">→</span>
          </a>
        )}
      </section>
    </main>
  )
}
