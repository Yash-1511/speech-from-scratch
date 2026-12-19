import { ArrowRight, BrainCircuit, ChartNoAxesColumn, Clock, Footprints, NotebookPen, Pause, Play, RotateCcw, Star } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useReducedMotion } from '../ui/hooks'
import { FigureScale } from '../ui/fit'
import { NO_STAGE_BOX, StageBoxContext, type StageBox } from '../ui/stageBox'
import { Icon } from '../ui/Icon'
import { READOUT_TONES, Readouts } from '../ui/Readouts'
import { freshAttempt, pickChoice, submitChoice, type CheckAttempt } from './Check'
import { CheckSummary } from './CheckSummary'
import { checkKey, recordCheck } from './checks'
import { colabHref, lessonHref, loadLesson, neighbours, repoUrl, type LessonRef } from './course'
import { CourseTree } from './CourseTree'
import { FigureBoundary } from './FigureBoundary'
import { QuickReview } from './QuickReview'
import { Inline } from './inline'
import { isTypingTarget, useWindowKeys } from './keys'
import { Legend } from './Legend'
import { LessonTabs } from './LessonTabs'
import { learnedCount, markVisited, useProgress } from './progress'
import { ReadoutsContext } from './readouts'
import { navigate } from './router'
import { StepCard } from './StepCard'
import { Stepper } from './Stepper'
import { Journey, Mystery, NextChapter } from './Story'
import { toneStyle } from './tone'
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
  // The values the learner saw on the step before, so the tiles that differ on this step can be marked.
  const [readoutStep, setReadoutStep] = useState(index)
  const [seen, setSeen] = useState<Readout[] | null>(null)
  if (readoutStep !== index) {
    setReadoutStep(index)
    setSeen(readouts)
    setReadoutValues(lesson.readouts ?? [])
  }
  // Tones follow the lesson's list, not what is shown, so a chip keeps its colour when another hides.
  const shownReadouts = readouts.map((r, i) => ({ ...r, tone: r.tone ?? READOUT_TONES[i % READOUT_TONES.length] })).filter(r => r.value !== '' && r.value !== '—')
  const changedReadouts = seen ? shownReadouts.filter(r => seen.find(s => s.id === r.id)?.value !== r.value).map(r => r.id) : []
  const [guesses, setGuesses] = useState<Record<number, string>>({})
  // Check answers last for this visit only; the stored history keeps first tries for review and the recap.
  const [attempts, setAttempts] = useState<Record<number, CheckAttempt>>({})
  const attempt = attempts[index] ?? freshAttempt
  const setAttempt = (next: CheckAttempt) => setAttempts(a => ({ ...a, [index]: next }))
  const onFirstAnswer = (right: boolean) => current.check && recordCheck(checkKey(lesson.id, current.check.id), right)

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
    // Quick review handles its own keys while focus is inside it.
    if (e.target instanceof Element && e.target.closest('.quick-review')) return
    // Enter on a focused answer confirms it rather than pressing the answer again.
    const onControl = (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) && !e.target.closest('.check-choices, .step-choices')
    const choices = current.check?.choices ?? (current.kind === 'predict' ? current.choices : undefined)
    if (choices && /^[1-9]$/.test(e.key) && Number(e.key) <= choices.length) {
      e.preventDefault()
      const i = Number(e.key) - 1
      if (current.check) setAttempt(pickChoice(current.check, attempt, i))
      else setGuesses(g => ({ ...g, [index]: choices[i] }))
    } else if (e.key === 'Enter' && !onControl && choices) {
      e.preventDefault()
      if (current.check && !attempt.done) {
        const { next, first } = submitChoice(current.check, attempt)
        if (first !== null) onFirstAnswer(first)
        setAttempt(next)
      } else if (current.check || guesses[index]) goNext()
    } else if (e.key === 'ArrowRight') {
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
  const upcoming = lesson.steps[index + 1]
  const nextLabel =
    current.kind === 'predict' && upcoming ? 'Reveal the answer' : current.kind === 'myth' && upcoming ? 'See if it holds' : upcoming ? `Next: ${upcoming.short ?? upcoming.title}` : nextLesson ? `Next ${lesson.cliffhanger ? 'chapter' : 'lesson'}: ${nextLesson.lesson.title}` : 'Finished'
  const isRecap = current.kind === 'recap' || index === total - 1
  // Code panels keep the height of the longest snippet in the lesson, so Back and Next stay put between code steps.
  const codeLines = Math.max(0, ...lesson.steps.map(s => (s.code ? s.code.source.replace(/\n$/, '').split('\n').length : 0)))
  const Stage = lesson.Stage
  // A check is answered from memory: the figure stays mounted (so its state survives) but covered until the answer is in.
  const covered = !!current.check && !current.check.figure && !attempt.done
  const paneRef = useRef<HTMLElement>(null)
  const figRef = useRef<HTMLDivElement>(null)
  const figureScale = useFitFigure(paneRef, figRef, `${index}-${replay}`)
  const legend = current.legend ?? lesson.legend ?? []
  const cardRef = useRef<HTMLElement>(null)
  const stageBox = useStageMeasure(cardRef, figRef, `${index}-${replay}-${legend.length}-${covered}-${shownReadouts.length}`)

  return (
    <>
      <main ref={paneRef} id="main" tabIndex={-1} className="pane pane-stage">
        <header className="lesson-head">
          <div className="lesson-title-row">
            <p className="crumb label">
              <a href={`#/${module.slug}`}>
                {String(module.number).padStart(2, '0')} {module.title}
              </a>
              <span aria-hidden="true"> · </span>
              {module.lessons.indexOf(entry) + 1}/{module.lessons.length}
            </p>
            <h1>{lesson.title}</h1>
            <div className="lesson-tools">
              <ul className="chips" aria-label="About this lesson">
                <li className="chip" style={toneStyle('amber')}>
                  <Icon icon={Clock} size={14} />
                  {lesson.minutes} min
                </li>
                <li className="chip" style={toneStyle('green')}>
                  <Icon icon={ChartNoAxesColumn} size={14} />
                  {lesson.level}
                </li>
                <li className="chip" style={toneStyle('blue')}>
                  <Icon icon={Footprints} size={14} />
                  {total} steps
                </li>
              </ul>
              <QuickReview lessonId={lesson.id} />
            </div>
          </div>
          <div className="lesson-blurb-row">
            <div className="lesson-blurb">
              {lesson.mystery ? <Mystery text={lesson.mystery} first={index === 0} answered={isRecap} /> : <p className="lesson-summary" tabIndex={0}>{lesson.summary}</p>}
            </div>
            <Journey moduleSlug={module.slug} lessonId={lesson.id} />
          </div>
        </header>

        <section ref={cardRef} className="card stage-card" aria-label="Interactive figure">
          <div className="stage-hud">
            {/* Readouts can give a check's answer away, so they hide with the figure. */}
            {shownReadouts.length > 0 && !covered ? <Readouts items={shownReadouts} highlight={changedReadouts} /> : <span />}
            <div className="stage-buttons">
              <button type="button" className="btn btn-small btn-pop" onClick={doReplay} aria-label="Replay" title="Replay (R)">
                <Icon icon={RotateCcw} /> <span className="btn-label">Replay</span>
              </button>
              <button
                type="button"
                className="btn btn-small btn-pop"
                onClick={() => setPaused(p => !p)}
                aria-pressed={paused}
                disabled={reduced}
                aria-label={reduced ? 'Animation disabled because reduced motion is enabled' : paused ? 'Play explanatory animation' : 'Pause explanatory animation'}
              >
                {reduced ? (
                  'Motion reduced'
                ) : paused ? (
                  <>
                    <Icon icon={Play} /> <span className="btn-label">Play</span>
                  </>
                ) : (
                  <>
                    <Icon icon={Pause} /> <span className="btn-label">Pause</span>
                  </>
                )}
              </button>
            </div>
          </div>
          <div className={`stage${covered ? ' is-covered' : ''}`}>
            <div ref={figRef} className="stage-figure" inert={covered} aria-hidden={covered || undefined}>
              <ReadoutsContext.Provider value={setReadouts}>
                <FigureScale.Provider value={figureScale}>
                  <StageBoxContext.Provider value={stageBox}>
                    <FigureBoundary resetKey={`${index}/${replay}`}>
                      <Stage key={replay} step={current} stepIndex={index} playing={playing} />
                    </FigureBoundary>
                  </StageBoxContext.Provider>
                </FigureScale.Provider>
              </ReadoutsContext.Provider>
            </div>
            {covered && (
              <div className="stage-cover">
                <Icon icon={BrainCircuit} size={16} />
                <p>Answer from memory. The figure comes back once you have answered.</p>
              </div>
            )}
          </div>
          {legend.length > 0 && !covered && <Legend items={legend} />}
        </section>

        <div className="card rail-card">
          <Stepper steps={lesson.steps} current={index} visited={progress?.visited ?? []} onSelect={go} />
        </div>
      </main>

      <aside className="pane pane-side" aria-label="Step details">
        <StepCard
          steps={lesson.steps}
          index={index}
          onBack={() => go(index - 1)}
          onNext={goNext}
          nextLabel={nextLabel}
          nextDisabled={index === total - 1 && !nextLesson}
          guess={guesses[index]}
          onGuess={choice => setGuesses(g => ({ ...g, [index]: choice }))}
          previousGuess={index > 0 && lesson.steps[index - 1].kind === 'predict' ? guesses[index - 1] : undefined}
          attempt={attempt}
          onAttempt={setAttempt}
          onFirstAnswer={onFirstAnswer}
        />

        {isRecap && lesson.cliffhanger && <NextChapter cliffhanger={lesson.cliffhanger} next={nextLesson} />}

        {isRecap && <CheckSummary lesson={lesson} stepHref={i => lessonHref(module.slug, entry.slug, i + 1)} />}

        {!isRecap && <LessonTabs key={index} youWillLearn={lesson.youWillLearn} learned={learned} code={current.code} codeLines={codeLines} />}

        {isRecap && (
          <section className="card build-card" aria-label="Build it">
            <p>
              <Icon icon={NotebookPen} size={14} /> <b>Build it</b> in code:{' '}
              {repoUrl ? (
                <a href={`${repoUrl}/blob/main/${lesson.notebook}`} target="_blank" rel="noreferrer">
                  <code>{lesson.notebook}</code>
                </a>
              ) : (
                <code>{lesson.notebook}</code>
              )}
              .{' '}
              <a href={colabHref(lesson.notebook)} target="_blank" rel="noreferrer">
                Run it in Colab
              </a>
            </p>
            <p>
              <Icon icon={Star} size={14} /> Did this lesson help?{' '}
              <a href={repoUrl} target="_blank" rel="noreferrer">
                Star the course on GitHub
              </a>
            </p>
          </section>
        )}
      </aside>
    </>
  )
}

/**
 * The figure slot's size and what the overlays take of it, for the figure
 * (through `StageBoxContext`) and for the slot's own padding (CSS variables on
 * the card). Where the overlays are back in normal flow, the insets are 0.
 */
function useStageMeasure(cardRef: RefObject<HTMLElement | null>, figRef: RefObject<HTMLElement | null>, key: unknown) {
  const [box, setBox] = useState<StageBox>(NO_STAGE_BOX)
  useLayoutEffect(() => {
    const card = cardRef.current
    const fig = figRef.current
    if (!card || !fig) return
    const hud = card.querySelector<HTMLElement>('.stage-hud')
    const legend = card.querySelector<HTMLElement>('.stage-legend')
    const measure = () => {
      const top = fig.getBoundingClientRect().top
      const bottom = fig.getBoundingClientRect().bottom
      const over = (el: HTMLElement | null) => !!el && getComputedStyle(el).position === 'absolute'
      const insetTop = over(hud) ? Math.ceil(Math.max(0, hud!.getBoundingClientRect().bottom - top)) + 4 : 0
      const insetBottom = over(legend) ? Math.ceil(Math.max(0, bottom - legend!.getBoundingClientRect().top)) : 0
      card.style.setProperty('--stage-inset-top', `${insetTop}px`)
      card.style.setProperty('--stage-inset-bottom', `${insetBottom}px`)
      const next = { width: fig.clientWidth, height: fig.clientHeight, insetTop, insetBottom }
      setBox(prev => (prev.width === next.width && prev.height === next.height && prev.insetTop === next.insetTop && prev.insetBottom === next.insetBottom ? prev : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(fig)
    if (hud) ro.observe(hud)
    if (legend) ro.observe(legend)
    return () => ro.disconnect()
  }, [cardRef, figRef, key])
  return box
}

const fitQuery = '(min-width: 861px) and (min-height: 640px)'

/** The smallest a figure is scaled to make the lesson fit; below this the panel scrolls instead. */
const MIN_FIGURE_SCALE = 0.6

/**
 * Where the stage panel fills the window, shrink a figure that is too tall for
 * it, so the header, figure and step rail are all in view. Figures the kit
 * draws at a fixed height (marked `data-fit`) shrink first, through the
 * `FigureScale` they read. What is left over is taken by narrowing the figure:
 * SVGs that keep their aspect ratio get shorter with it. A figure that still
 * does not fit makes the panel scroll, never the page.
 */
function useFitFigure(paneRef: RefObject<HTMLElement | null>, figRef: RefObject<HTMLElement | null>, key: unknown) {
  const [scale, setScale] = useState(1)
  const scaleRef = useRef(scale)
  scaleRef.current = scale
  const [fitFor, setFitFor] = useState(key)
  if (fitFor !== key) {
    setFitFor(key)
    setScale(1)
  }

  useLayoutEffect(() => {
    const pane = paneRef.current
    const fig = figRef.current
    if (!pane || !fig) return
    const media = matchMedia(fitQuery)
    let raf = 0
    let tries = 0
    let lastHeight = Infinity
    const reset = () => {
      fig.style.maxWidth = ''
      pane.style.overflowY = ''
      tries = 0
      lastHeight = Infinity
      setScale(1)
    }
    const fit = () => {
      if (!media.matches) return
      const over = pane.scrollHeight - pane.clientHeight
      // A few px over is rounding: hide it rather than show a scrollbar for it.
      pane.style.overflowY = over > 0 && over < 4 ? 'hidden' : ''
      if (over <= 0 || tries >= 8) return
      tries++
      const scaled = [...fig.querySelectorAll<HTMLElement>('[data-fit]')].reduce((h, el) => h + el.offsetHeight, 0)
      const s = scaleRef.current
      if (scaled > 0 && s > MIN_FIGURE_SCALE + 0.01) {
        setScale(Math.max(MIN_FIGURE_SCALE, (s * (scaled - over - 1)) / scaled))
        return
      }
      // Only a figure drawn in a scalable SVG gets shorter when narrowed; text and grids would only get taller.
      if (!fig.querySelector('svg[viewBox]')) return
      const height = fig.offsetHeight
      // Narrowing did not make it shorter: go back to full width and let the panel scroll.
      if (height > lastHeight - 2) {
        fig.style.maxWidth = ''
        tries = 8
        return
      }
      const width = fig.getBoundingClientRect().width
      fig.style.maxWidth = `${Math.max(pane.clientWidth * 0.55, (width * (height - over)) / height)}px`
      lastHeight = height
    }
    const schedule = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(fit)
    }
    const restart = () => {
      reset()
      schedule()
    }
    fig.style.maxWidth = ''
    const ro = new ResizeObserver(schedule)
    ro.observe(fig)
    // The head and rail settle after the first fit on a fresh load (fonts, saved progress), taking room from the figure.
    for (const child of pane.children) ro.observe(child)
    let live = true
    document.fonts.ready.then(() => live && restart())
    window.addEventListener('resize', restart)
    schedule()
    return () => {
      live = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('resize', restart)
      pane.style.overflowY = ''
    }
  }, [paneRef, figRef, key])

  return scale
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
            Next: {next.lesson.title} <Icon icon={ArrowRight} />
          </a>
        )}
      </section>
    </main>
  )
}
