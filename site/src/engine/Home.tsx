import { ArrowRight, AudioLines, Brain, ChevronDown, CircleCheck, FileText, Folder, FolderOpen, Grid3x3, Mic, Pause, Play, User } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Icon } from '../ui/Icon'
import { GitHubMark, maintainerHandle, maintainerUrl } from '../ui/GitHubMark'
import { IsoDocument, IsoMicrophone, IsoModel, IsoSpecTile, IsoStage, IsoTalker, IsoWaveRibbon, IsoWire, Packets, Readouts, useReducedMotion, usePlayhead, type IsoTone, type Point3 } from '../ui'
import { availableLessons, isAvailable, lessonHref, modules, releases, type Release } from './course'
import { Inline } from './inline'
import { Legend } from './Legend'
import { useProgress, type ProgressMap } from './progress'
import { toneStyle } from './tone'
import { chirp, concat, mix, notes, vowel } from '../ui/audio/synth'
import { logMel } from '../ui/audio/dsp'
import { PlayButton } from '../ui/audio/PlayButton'
import '../styles/home.css'

const SR = 16000

/** A short sound for the masthead: two notes, a vowel and a rising chirp, with its log-mel picture shrunk to a tile. */
function useHeroSound() {
  return useMemo(() => {
    const samples = concat([
      notes([{ freq: 330, duration: 0.35 }, { freq: 494, duration: 0.35 }], SR, 0.5),
      vowel({ vowel: 'a', f0: 140, duration: 0.5 }),
      mix(chirp({ f0: 200, f1: 3500, duration: 0.7, method: 'exponential', amp: 0.5 }), vowel({ vowel: 'i', f0: 180, duration: 0.7, amp: 0.3 })),
    ])
    const spec = logMel(samples, SR, { nMels: 48, fMax: 6000 })
    const cols = 26
    const rows = 12
    const grid = Array.from({ length: cols }, (_, c) => {
      const frame = spec.data[Math.floor((c / cols) * spec.nFrames)]
      return Array.from({ length: rows }, (_, r) => Math.max(...frame.slice(r * 4, r * 4 + 4)))
    })
    const all = grid.flat()
    const lo = Math.min(...all)
    const hi = Math.max(...all)
    const tile = grid.map(col => col.map(v => (v - lo) / (hi - lo)))
    const wave = Array.from({ length: 64 }, (_, i) => {
      const at = Math.floor((i / 64) * samples.length)
      let peak = 0
      for (let k = at; k < at + samples.length / 64; k++) peak = Math.max(peak, Math.abs(samples[k] ?? 0))
      return i % 2 ? -peak : peak
    })
    return { samples, tile, wave, seconds: samples.length / SR }
  }, [])
}

/* The journey reads left to right on screen (+x, -y). Each wire leaves one object's `out` face and enters the next one's `in` face. */
const TALKER = { x: 0, y: 1.2 }
const MIC = { x: 2.8, y: -0.6 }
const RIBBON = { x: 4.4, y: -3.4, length: 3.2, depth: 1 }
const SPEC = { x: 8.6, y: -5.8, w: 2.8, d: 1.6 }
const MODEL = { x: 12.8, y: -9.2, layers: 4, w: 2.2, d: 2.2 }
const DOC = { x: 16.8, y: -11.2, pages: 2 }
const ROUTES: { from: Point3; to: Point3; tone: IsoTone; shape?: 'dot' | 'square'; count?: number }[] = [
  { from: IsoTalker.anchor(TALKER, 'out'), to: IsoMicrophone.anchor(MIC, 'in'), tone: 'amber' },
  { from: IsoMicrophone.anchor(MIC, 'out'), to: IsoWaveRibbon.anchor(RIBBON, 'in'), tone: 'blue', count: 4 },
  { from: IsoWaveRibbon.anchor(RIBBON, 'out'), to: IsoSpecTile.anchor(SPEC, 'in'), tone: 'blue' },
  { from: IsoSpecTile.anchor(SPEC, 'out'), to: IsoModel.anchor(MODEL, 'in'), tone: 'violet', shape: 'square' },
  { from: IsoModel.anchor(MODEL, 'out'), to: IsoDocument.anchor(DOC, 'in'), tone: 'green' },
]

const LEGEND = [
  { label: 'sound in the air', tone: 'amber' as const },
  { label: 'samples', tone: 'blue' as const },
  { label: 'features', tone: 'violet' as const, shape: 'square' as const },
  { label: 'text', tone: 'green' as const },
]

/** The course in one machine: a voice becomes samples, a picture, a model's guess and a transcript. Play the sound to drive it. */
function HeroJourney() {
  const { samples, tile, wave, seconds } = useHeroSound()
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const [position, setPosition] = useState<number | null>(null)
  const loop = usePlayhead({ key: 'hero', playing: !paused, duration: 5200, loop: true })
  const playing = !paused && !reduced
  const progress = position === null ? (reduced ? 1 : loop) : Math.min(1, position / seconds)

  return (
    <figure className="card stage-card hp-stage">
      <div className="stage-hud">
        <Readouts
          items={[
            { label: 'Sample rate', value: SR, unit: 'Hz', tone: 'blue' },
            { label: 'Modules', value: modules.length, tone: 'amber' },
            { label: 'Lessons', value: lessonCount, tone: 'green' },
          ]}
        />
        <div className="stage-buttons">
          <PlayButton samples={samples} sampleRate={SR} label="Play the sound" onPosition={setPosition} />
          <button
            type="button"
            className="btn btn-small btn-pop"
            onClick={() => setPaused(p => !p)}
            aria-pressed={paused}
            disabled={reduced}
            aria-label={reduced ? 'Animation disabled because reduced motion is enabled' : paused ? 'Play the animation' : 'Pause the animation'}
          >
            <Icon icon={paused || reduced ? Play : Pause} /> <span className="btn-label">{paused || reduced ? 'Play' : 'Pause'}</span>
          </button>
        </div>
      </div>
      <div className="hp-scene">
        <IsoStage
          width={1060}
          height={330}
          unit={40}
          origin={[200, 120]}
          fit
          pad={20}
          label="The course as one machine. A person speaks into a microphone. The microphone turns the sound into a waveform of samples, the waveform becomes a spectrogram, a model reads the spectrogram, and a transcript comes out."
        >
          {ROUTES.map((r, i) => (
            <IsoWire key={i} from={r.from} to={r.to} elbow="x" />
          ))}
          <IsoWaveRibbon {...RIBBON} samples={wave} progress={progress} label="waveform" labelIcon={AudioLines} />
          <IsoSpecTile {...SPEC} data={tile} progress={progress} label="spectrogram" labelIcon={Grid3x3} />
          <IsoTalker {...TALKER} label="you speak" labelIcon={User} speaking={playing || position !== null} />
          <IsoMicrophone {...MIC} label="microphone" labelIcon={Mic} live={playing || position !== null} />
          <IsoModel {...MODEL} active={Math.min(3, Math.floor(progress * 4))} label="your model" labelIcon={Brain} />
          <IsoDocument {...DOC} lines={5} highlight={[0, 2]} label="transcript" labelIcon={FileText} />
          {ROUTES.map((r, i) => (
            <Packets key={i} from={r.from} to={r.to} elbow="x" tone={r.tone} shape={r.shape} count={r.count} playing={!paused} stepKey={i} />
          ))}
        </IsoStage>
      </div>
      <Legend items={LEGEND} />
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
  return { ...next, step: p && !p.completed ? Math.min(p.furthest + 1, p.total) : 1, total: p?.total ?? 0 }
}

/** The lesson a release is built in, read from its "Module 09, lessons 1–2" line. */
function releaseHref(r: Release) {
  const mod = modules.find(m => m.number === Number(/Module (\d+)/.exec(r.where)?.[1]))
  const lesson = mod?.lessons[Number(/lessons? (\d+)/.exec(r.where)?.[1]) - 1]
  return mod && lesson ? lessonHref(mod.slug, lesson.slug) : null
}

const lessonCount = modules.reduce((n, m) => n + m.lessons.length, 0)
const pad2 = (n: number) => String(n).padStart(2, '0')

/** "Continue where you left off", or the first lesson for a new learner, with the course progress under it. */
function ResumeCard({ progress, doneTotal }: { progress: ProgressMap; doneTotal: number }) {
  const resume = nextLesson(progress)
  const first = availableLessons()[0]
  const target = resume ?? (first && { ...first, step: 1, total: 0 })
  if (!target) return null
  const m = target.module
  return (
    <div className="card hp-resume" style={toneStyle(m.tone)}>
      <p className="micro">{resume ? 'Continue where you left off' : 'Start here'}</p>
      <a className="hp-resume-lesson" href={lessonHref(m.slug, target.lesson.slug, target.step)}>
        <Icon icon={Folder} className="hp-folder" />
        <span>
          <span className="hp-resume-crumb tabular">
            {pad2(m.number)} {m.title} · Lesson {m.lessons.indexOf(target.lesson) + 1} of {m.lessons.length}
          </span>
          <span className="hp-resume-title">{target.lesson.title}</span>
        </span>
      </a>
      {resume && target.total > 0 && (
        <div className="hp-resume-step">
          <span className="hp-bar" aria-hidden="true">
            <span style={{ width: `${((target.step - 1) / target.total) * 100}%` }} />
          </span>
          <span className="micro tabular">
            Step {target.step} of {target.total}
          </span>
        </div>
      )}
      <a className="btn btn-primary hp-resume-go" href={lessonHref(m.slug, target.lesson.slug, target.step)}>
        {resume ? `Continue: ${target.lesson.title}` : 'Start the first lesson'} <Icon icon={ArrowRight} />
      </a>
      <div className="hp-resume-course">
        <span className="micro">Course</span>
        <span className="hp-bar" aria-hidden="true">
          <span style={{ width: `${(doneTotal / lessonCount) * 100}%` }} />
        </span>
        <span className="hp-resume-count tabular">
          {doneTotal} / {lessonCount}
        </span>
      </div>
    </div>
  )
}

export function Home({ highlightModule }: { highlightModule?: string }) {
  const progress = useProgress()
  const doneTotal = modules.reduce((n, m) => n + m.lessons.filter(l => progress[l.id]?.completed).length, 0)

  useEffect(() => {
    document.title = 'Speech From Scratch'
    if (!highlightModule) return
    // After a tick, because App scrolls to the top on every route change after this effect runs.
    const timer = setTimeout(() => document.getElementById(`module-${highlightModule}`)?.scrollIntoView({ block: 'start' }))
    return () => clearTimeout(timer)
  }, [highlightModule])

  return (
    <main id="main" tabIndex={-1} className="hp">
      <section className="hp-hero" aria-labelledby="hp-title">
        <div className="hp-hero-text">
          <p className="hp-kicker">
            <span className="chip" style={toneStyle('green')}>
              Free · open source
            </span>
            A course for anyone curious about speech recognition
          </p>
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
            <a className="hp-link" href="#modules">
              See all {modules.length} modules
            </a>
          </div>
        </div>
        <ResumeCard progress={progress} doneTotal={doneTotal} />
        <HeroJourney />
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
            const open = highlightModule === m.slug
            return (
              <li key={m.slug} style={toneStyle(m.tone)}>
                <details id={`module-${m.slug}`} className={`card hp-module${open ? ' is-highlight' : ''}`} open={open}>
                  <summary>
                    <span className="hp-module-head">
                      <Icon icon={Folder} className="hp-folder hp-folder-shut" />
                      <Icon icon={FolderOpen} className="hp-folder hp-folder-open" />
                      <span className="micro tabular">Module {pad2(m.number)}</span>
                      <Icon icon={ChevronDown} size={16} className="hp-module-chevron" />
                    </span>
                    <span className="hp-module-title">{m.title}</span>
                    <span className="hp-module-peek">{m.lessons.map(l => l.title).join(' · ')}</span>
                    <span className="hp-module-foot">
                      <span className="hp-bar" aria-hidden="true">
                        <span style={{ '--p': done / m.lessons.length } as CSSProperties} />
                      </span>
                      <span className="hp-meta tabular">{done > 0 ? `${done} of ${m.lessons.length} done` : `${m.lessons.length} lessons`}</span>
                    </span>
                  </summary>
                  <ol className="hp-lessons">
                    {m.lessons.map((l, i) => {
                      const available = isAvailable(m.slug, l.slug)
                      const complete = progress[l.id]?.completed
                      return (
                        <li key={l.slug}>
                          <a href={lessonHref(m.slug, l.slug)} className={available ? '' : 'is-soon'}>
                            <span className="hp-lesson-num tabular" aria-hidden="true">
                              {complete ? <Icon icon={CircleCheck} size={14} className="hp-lesson-done" /> : i + 1}
                            </span>
                            {complete && <span className="sr-only">(complete)</span>}
                            <span className="hp-lesson-title">{l.title}</span>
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
              <li key={r.name} style={toneStyle('sand')}>
                {href ? (
                  <a className="card hp-release" href={href}>
                    {body}
                  </a>
                ) : (
                  <div className="card hp-release">{body}</div>
                )}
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
