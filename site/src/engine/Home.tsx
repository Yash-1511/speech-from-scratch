import { ArrowRight, ChevronDown, CircleCheck } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Icon } from '../ui/Icon'
import { GitHubMark, maintainerHandle, maintainerUrl } from '../ui/GitHubMark'
import { availableLessons, isAvailable, lessonHref, modules, releases, type Release } from './course'
import { Inline } from './inline'
import { useProgress, type ProgressMap } from './progress'
import { chirp, concat, mix, notes, vowel } from '../ui/audio/synth'
import { logMel } from '../ui/audio/dsp'
import { PlayButton } from '../ui/audio/PlayButton'
import { Spectrogram } from '../ui/Spectrogram'
import '../styles/home.css'

const SR = 16000

/** A short sound for the masthead: two notes, a vowel and a rising chirp. */
function useHeroSound() {
  return useMemo(() => {
    const samples = concat([
      notes([{ freq: 330, duration: 0.35 }, { freq: 494, duration: 0.35 }], SR, 0.5),
      vowel({ vowel: 'a', f0: 140, duration: 0.5 }),
      mix(chirp({ f0: 200, f1: 3500, duration: 0.7, method: 'exponential', amp: 0.5 }), vowel({ vowel: 'i', f0: 180, duration: 0.7, amp: 0.3 })),
    ])
    return { samples, spec: logMel(samples, SR, { nMels: 64, fMax: 6000 }) }
  }, [])
}

/** The spectrogram you can play: a playhead runs across the picture while the sound plays. */
function HeroSound() {
  const { samples, spec } = useHeroSound()
  const [position, setPosition] = useState<number | null>(null)
  const frame = position === null ? undefined : Math.min(spec.nFrames - 1, Math.floor((position * spec.sampleRate) / spec.hop))
  return (
    <figure className="hp-figure">
      <Spectrogram
        spec={spec}
        rows="mel"
        melRange={[0, 6000]}
        height={280}
        highlightFrame={frame}
        label="A log-mel spectrogram of two notes, a vowel and a rising chirp. Time runs left to right, pitch runs up. This is the kind of picture a speech model reads."
      />
      <div className="hp-figure-controls">
        <PlayButton samples={samples} sampleRate={SR} label="Play the sound" onPosition={setPosition} />
        <span className="hp-figure-hint">Hover the picture to read time and pitch</span>
      </div>
    </figure>
  )
}

/** The lesson to send a returning learner to: the one in progress, else the next one not finished. */
function nextLesson(progress: ProgressMap) {
  const lessons = availableLessons()
  if (!lessons.some(r => progress[r.lesson.id])) return null
  const next = lessons.find(r => progress[r.lesson.id] && !progress[r.lesson.id].completed) ?? lessons.find(r => !progress[r.lesson.id]?.completed)
  if (!next) return null
  const p = progress[next.lesson.id]
  return { ...next, step: p && !p.completed ? Math.min(p.furthest + 1, p.total) : 1 }
}

/** The lesson a release is built in, read from its "Module 09, lessons 1–2" line. */
function releaseHref(r: Release) {
  const mod = modules.find(m => m.number === Number(/Module (\d+)/.exec(r.where)?.[1]))
  const lesson = mod?.lessons[Number(/lessons? (\d+)/.exec(r.where)?.[1]) - 1]
  return mod && lesson ? lessonHref(mod.slug, lesson.slug) : null
}

const lessonCount = modules.reduce((n, m) => n + m.lessons.length, 0)

export function Home({ highlightModule }: { highlightModule?: string }) {
  const progress = useProgress()
  const first = availableLessons()[0]
  const resume = nextLesson(progress)
  const doneTotal = modules.reduce((n, m) => n + m.lessons.filter(l => progress[l.id]?.completed).length, 0)

  useEffect(() => {
    document.title = 'Speech From Scratch'
    if (highlightModule) document.getElementById(`module-${highlightModule}`)?.scrollIntoView({ block: 'start' })
  }, [highlightModule])

  return (
    <main id="main" tabIndex={-1} className="hp">
      <section className="hp-hero" aria-labelledby="hp-title">
        <div className="hp-hero-text">
          <p className="hp-kicker">A free, open-source course for anyone curious about speech recognition</p>
          <h1 id="hp-title">
            From a sound wave to a speech model <em>you trained</em>.
          </h1>
          <p className="hp-lede">
            Start with air pressure and a list of numbers. End with a multilingual speech-to-text model that you trained and can explain line by line.
          </p>
          <p className="hp-fact">
            <span className="tabular">{lessonCount}</span> lessons in <span className="tabular">{modules.length}</span> modules. Each lesson is a picture you step through here
            and a notebook that builds the same thing in code.
          </p>
          <div className="hp-actions">
            {resume ? (
              <a className="btn btn-primary" href={lessonHref(resume.module.slug, resume.lesson.slug, resume.step)}>
                Continue: {resume.lesson.title} <Icon icon={ArrowRight} />
              </a>
            ) : (
              first && (
                <a className="btn btn-primary" href={lessonHref(first.module.slug, first.lesson.slug)}>
                  Start the first lesson <Icon icon={ArrowRight} />
                </a>
              )
            )}
            <a className="hp-link" href="#modules">
              See all {modules.length} modules
            </a>
          </div>
        </div>
        <HeroSound />
      </section>

      <section className="hp-section" aria-labelledby="hp-releases-title">
        <div className="hp-section-head">
          <h2 id="hp-releases-title">Three models you will build</h2>
          <p>All three are built in module 9, on top of everything the earlier modules teach.</p>
        </div>
        <ol className="hp-releases">
          {releases.map(r => {
            const href = releaseHref(r)
            const body = (
              <>
                <code className="hp-release-name">{r.name}</code>
                <p>
                  <Inline text={r.what} />
                </p>
                <p className="hp-meta">
                  {r.where}
                  {href && <Icon icon={ArrowRight} size={14} className="hp-release-arrow" />}
                </p>
              </>
            )
            return (
              <li key={r.name}>
                {href ? (
                  <a className="hp-release" href={href}>
                    {body}
                  </a>
                ) : (
                  <div className="hp-release">{body}</div>
                )}
              </li>
            )
          })}
        </ol>
      </section>

      <section id="modules" className="hp-section" aria-labelledby="hp-modules-title">
        <div className="hp-section-head">
          <h2 id="hp-modules-title">Modules</h2>
          <p>Open a module to see its lessons and the one idea each lesson teaches.</p>
          {doneTotal > 0 && (
            <p className="hp-meta tabular">
              {doneTotal} of {lessonCount} lessons done
            </p>
          )}
        </div>
        <ol className="hp-modules">
          {modules.map(m => {
            const done = m.lessons.filter(l => progress[l.id]?.completed).length
            return (
              <li key={m.slug}>
                <details id={`module-${m.slug}`} className="hp-module" open={highlightModule === m.slug}>
                  <summary>
                    <span className="hp-module-num tabular">{String(m.number).padStart(2, '0')}</span>
                    <span className="hp-module-title">{m.title}</span>
                    <span className="hp-module-peek">{m.lessons.map(l => l.title).join(' · ')}</span>
                    <span className="hp-meta tabular">
                      {done > 0 && <span className="hp-meter" style={{ '--p': done / m.lessons.length } as CSSProperties} aria-hidden="true" />}
                      {done > 0 ? `${done} of ${m.lessons.length} done` : `${m.lessons.length} lessons`}
                    </span>
                    <Icon icon={ChevronDown} className="hp-module-chevron" />
                  </summary>
                  <ol className="hp-lessons">
                    {m.lessons.map(l => {
                      const available = isAvailable(m.slug, l.slug)
                      const complete = progress[l.id]?.completed
                      return (
                        <li key={l.slug}>
                          <a href={lessonHref(m.slug, l.slug)} className={available ? '' : 'is-soon'}>
                            {complete && (
                              <>
                                <Icon icon={CircleCheck} size={14} className="hp-lesson-done" />
                                <span className="sr-only">(complete)</span>
                              </>
                            )}
                            {l.title}
                            {!available && <span className="hp-soon">Soon</span>}
                          </a>
                          <p>
                            <Inline text={l.idea} />
                          </p>
                        </li>
                      )
                    })}
                  </ol>
                </details>
              </li>
            )
          })}
        </ol>
      </section>

      <footer className="hp-foot">
        <p>Speech From Scratch is open source. Code is MIT licensed. Lesson text and figures are CC BY 4.0.</p>
        <a className="hp-foot-gh" href={maintainerUrl} target="_blank" rel="noreferrer">
          <GitHubMark />
          <span>
            Maintained by <strong>{maintainerHandle}</strong>
          </span>
        </a>
      </footer>
    </main>
  )
}
