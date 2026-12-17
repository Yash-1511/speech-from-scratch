import { ArrowRight, CircleCheck, Folder } from 'lucide-react'
import { useEffect, useState } from 'react'
import { findModule, modules } from '../engine/course'
import { NotFound } from '../engine/NotFound'
import { toneStyle } from '../engine/tone'
import type { Tone } from '../engine/types'
import { Icon } from '../ui/Icon'
import { KIND_LABEL, findPractice, practice, type PracticeMeta } from './catalog'
import { shuffled } from './order'
import { recordPick, resetPractice, usePracticeProgress, type PracticeResult } from './progress'
import { SeeLinks } from './shared/see'
import type { Exercise, Verdict } from './types'
import './shared/sections.css'
import './practice.css'

const loaders = import.meta.glob<{ default: Exercise }>('./exercises/*.tsx')

function useExercise(id: string) {
  const [ex, setEx] = useState<{ id: string; ex: Exercise } | null>(null)
  useEffect(() => {
    const load = loaders[`./exercises/${id}.tsx`]
    if (!load) return
    let live = true
    load().then(m => live && setEx({ id, ex: m.default }))
    return () => {
      live = false
    }
  }, [id])
  return ex?.id === id ? ex.ex : null
}

const VERDICT_TEXT: Record<Verdict, string> = { right: 'Right', partly: 'Partly', wrong: 'Not this one' }

/** Verdicts take the data colours: right is green (kept, correct), partly amber, wrong orange (errors). */
const VERDICT_TONE: Record<Verdict, Tone> = { right: 'green', partly: 'amber', wrong: 'orange' }

/** One tone per kind of scenario, for its chip. */
const KIND_TONE: Record<PracticeMeta['kind'], Tone> = { fix: 'orange', spot: 'red', pick: 'violet' }

function status(r: PracticeResult | undefined) {
  if (!r || !r.tried.length) return { cls: 'is-new', text: 'Not tried' }
  if (r.solved) return { cls: 'is-solved', text: r.firstTry ? 'Solved first try' : 'Solved' }
  return { cls: 'is-tried', text: 'Tried' }
}

/** Modules with exercises, in course order, plus the ones still to come. */
function groups() {
  return modules.map(m => ({ module: m, items: practice.filter(p => p.module === m.slug) }))
}

export function PracticeIndex() {
  const progress = usePracticeProgress()
  const solved = practice.filter(p => progress[p.id]?.solved).length
  useEffect(() => {
    document.title = 'Practice · Speech From Scratch'
  }, [])

  return (
    <main id="main" tabIndex={-1} className="sx-page">
      <header className="sx-head">
        <p className="micro">Practice · {practice.length} scenarios · 2 to 4 minutes each</p>
        <h1>Something is broken. Pick a fix and watch what it does.</h1>
        <p className="sx-lede">
          Each scenario is a real kind of failure from building speech models. Read the situation, pick what you would do, and the figure shows the result. Every answer says why it works or
          not, and links to the lesson step that shows the idea in motion. Your results stay in this browser.
        </p>
        <div className="sx-head-row">
          <div className="sx-meter" aria-label={`${solved} of ${practice.length} solved`}>
            <span style={{ width: `${(solved / practice.length) * 100}%` }} />
          </div>
          <span className="sx-count tabular">
            {solved} / {practice.length} solved
          </span>
          {Object.keys(progress).length > 0 && (
            <button type="button" className="btn btn-small" onClick={() => resetPractice()}>
              Clear my results
            </button>
          )}
        </div>
      </header>

      {groups().map(({ module: m, items }) => (
        <section key={m.slug} className="sx-group" aria-labelledby={`pg-${m.slug}`} style={toneStyle(m.tone)}>
          <h2 id={`pg-${m.slug}`} className="sx-group-title">
            <span className="sx-num tabular">{String(m.number).padStart(2, '0')}</span>
            <Icon icon={Folder} className="sx-folder" />
            {m.title}
            {items.length > 0 && (
              <span className="sx-group-note tabular">
                {items.filter(p => progress[p.id]?.solved).length} of {items.length} solved
              </span>
            )}
          </h2>
          {items.length ? (
            <ol className="sx-grid">
              {items.map(p => (
                <PracticeCard key={p.id} p={p} result={progress[p.id]} />
              ))}
            </ol>
          ) : (
            <p className="sx-soon">Practice for this module is coming soon.</p>
          )}
        </section>
      ))}
    </main>
  )
}

function PracticeCard({ p, result }: { p: PracticeMeta; result: PracticeResult | undefined }) {
  const s = status(result)
  return (
    <li>
      <a className={`card sx-card pr-card ${s.cls}`} href={`#/practice/${p.id}`}>
        <span className="sx-card-title">{p.title}</span>
        <span className="sx-card-text">{p.teaser}</span>
        <span className="sx-card-foot">
          <span className="sx-card-kicker">
            <span className="sx-tag" style={toneStyle(KIND_TONE[p.kind])}>
              {KIND_LABEL[p.kind]}
            </span>
            <span className="tabular">{p.minutes} min</span>
          </span>
          <span className={`pr-status ${s.cls}`}>
            {s.cls === 'is-solved' && <Icon icon={CircleCheck} size={14} />}
            {s.text}
          </span>
        </span>
      </a>
    </li>
  )
}

export function PracticeItem({ id }: { id: string }) {
  const meta = findPractice(id)
  const ex = useExercise(id)
  const progress = usePracticeProgress()
  const result = progress[id]
  const [choice, setChoice] = useState<string | null>(null)

  useEffect(() => {
    setChoice(null)
    if (meta) document.title = `${meta.title} · Practice · Speech From Scratch`
  }, [id, meta])

  if (!meta) return null
  const module = findModule(meta.module)
  const index = practice.indexOf(meta)
  const next = practice[index + 1] ?? null

  const pick = (optionId: string) => {
    if (!ex) return
    const option = ex.options.find(o => o.id === optionId)
    if (!option) return
    setChoice(optionId)
    recordPick(id, optionId, option.verdict === 'right')
  }

  const chosen = ex?.options.find(o => o.id === choice) ?? null
  const options = ex ? shuffled(ex.options, id) : []
  const solved = !!result?.solved

  return (
    <main id="main" tabIndex={-1} className="sx-page pr-item">
      <nav className="crumb" aria-label="Breadcrumb">
        <a href="#/practice">Practice</a> / {module ? `${String(module.number).padStart(2, '0')} ${module.title}` : meta.module}
      </nav>
      <div className="pr-title-row">
        <h1>{meta.title}</h1>
        <ul className="chips">
          <li className="chip" style={toneStyle(KIND_TONE[meta.kind])}>
            {KIND_LABEL[meta.kind]}
          </li>
          <li className="chip" style={toneStyle('sand')}>
            {meta.minutes} min
          </li>
          {solved && (
            <li className="chip" style={toneStyle('green')}>
              <Icon icon={CircleCheck} size={14} /> Solved
            </li>
          )}
        </ul>
      </div>

      {!ex ? (
        <p className="loading label">Loading…</p>
      ) : (
        <div className="pr-layout">
          <section className="card stage-card pr-figure" aria-label="Figure">
            <ex.Figure choice={choice} onChoose={pick} />
          </section>

          <section className="pr-side">
            <div className="card pr-situation">
              <p className="micro">The situation</p>
              <div className="pr-prose">{ex.situation}</div>
              <p className="pr-ask">{ex.ask}</p>
              <div className="pr-options" role="group" aria-label="Your answer">
                {options.map((o, i) => {
                  const tried = result?.tried.includes(o.id)
                  return (
                    <button
                      key={o.id}
                      type="button"
                      className={`pr-option${choice === o.id ? ` is-chosen v-${o.verdict}` : ''}${tried && choice !== o.id ? ` was-tried v-${o.verdict}` : ''}`}
                      aria-pressed={choice === o.id}
                      onClick={() => pick(o.id)}
                    >
                      <span className="pr-option-key" aria-hidden="true">
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span>{o.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {chosen && (
              <div className={`card pr-feedback v-${chosen.verdict}`} role="status" style={toneStyle(VERDICT_TONE[chosen.verdict])}>
                <p className="pr-verdict">
                  <span className="kind-tag">{VERDICT_TEXT[chosen.verdict]}</span>
                </p>
                <div className="pr-prose">{chosen.why}</div>
                {chosen.see && <SeeLinks refs={chosen.see} />}
              </div>
            )}

            {solved && (
              <div className="card pr-debrief">
                <p className="micro">Keep this</p>
                <div className="pr-prose pr-takeaway">{ex.takeaway}</div>
                <details className="pr-all">
                  <summary>Why each option is right or wrong</summary>
                  <ol>
                    {options.map(o => (
                      <li key={o.id} className={`v-${o.verdict}`}>
                        <p>
                          <b>{o.label}</b>{' '}
                          <span className="kind-tag" style={toneStyle(VERDICT_TONE[o.verdict])}>
                            {VERDICT_TEXT[o.verdict]}
                          </span>
                        </p>
                        <div className="pr-prose">{o.why}</div>
                      </li>
                    ))}
                  </ol>
                </details>
                <SeeLinks refs={ex.see} label="Practise the idea in the lessons" />
              </div>
            )}

            <div className="pr-nav">
              <a className="btn btn-small" href="#/practice">
                All practice
              </a>
              {next && (
                <a className={`btn btn-small${solved ? ' btn-primary' : ''}`} href={`#/practice/${next.id}`}>
                  Next: {next.title} <Icon icon={ArrowRight} />
                </a>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

export default function PracticePage({ id }: { id: string | null }) {
  if (id) return findPractice(id) ? <PracticeItem id={id} /> : <NotFound path={`practice/${id}`} />
  return <PracticeIndex />
}
