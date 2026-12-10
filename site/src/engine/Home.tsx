import { useEffect, useMemo } from 'react'
import { availableLessons, isAvailable, lessonHref, modules, releases } from './course'
import { Inline } from './inline'
import { useProgress } from './progress'
import { chirp, concat, mix, notes, vowel } from '../ui/audio/synth'
import { logMel } from '../ui/audio/dsp'
import { Spectrogram } from '../ui/Spectrogram'

/** A short sound for the masthead: two notes, a vowel and a rising chirp. */
function useHeroSpec() {
  return useMemo(() => {
    const sr = 16000
    const sound = concat([
      notes([{ freq: 330, duration: 0.35 }, { freq: 494, duration: 0.35 }], sr, 0.5),
      vowel({ vowel: 'a', f0: 140, duration: 0.5 }),
      mix(chirp({ f0: 200, f1: 3500, duration: 0.7, method: 'exponential', amp: 0.5 }), vowel({ vowel: 'i', f0: 180, duration: 0.7, amp: 0.3 })),
    ])
    return logMel(sound, sr, { nMels: 64, fMax: 6000 })
  }, [])
}

export function Home({ highlightModule }: { highlightModule?: string }) {
  const progress = useProgress()
  const spec = useHeroSpec()
  const first = availableLessons()[0]

  useEffect(() => {
    document.title = 'Speech From Scratch'
    if (highlightModule) document.getElementById(`module-${highlightModule}`)?.scrollIntoView({ block: 'start' })
  }, [highlightModule])

  return (
    <main id="main" tabIndex={-1} className="home">
      <section className="hero">
        <div className="hero-text">
          <p className="label">An open course · MIT code · CC BY 4.0 lessons</p>
          <h1>
            From a sound wave to a speech model <em>you trained</em>.
          </h1>
          <p className="hero-lede">
            Start with air pressure and a list of numbers. End with a multilingual speech-to-text model that you trained and can explain line by line. Every lesson has two halves:
            a picture you step through here, and a notebook that builds the same thing in code.
          </p>
          <div className="hero-actions">
            {first && (
              <a className="btn btn-primary" href={lessonHref(first.module.slug, first.lesson.slug)}>
                Start: {first.lesson.title} <span aria-hidden="true">→</span>
              </a>
            )}
            <a className="btn" href="#modules">
              See all modules
            </a>
          </div>
        </div>
        <figure className="hero-figure card">
          <p className="kit-fig-label">Two notes, a vowel, and a rising whistle · log-mel</p>
          <Spectrogram spec={spec} rows="mel" melRange={[0, 6000]} height={200} label="A log-mel spectrogram of two notes, a vowel and a rising chirp. Time runs left to right, pitch runs up." />
          <figcaption className="kit-fig-caption">This is what a speech model sees. By module 9 you will have trained one on pictures like this.</figcaption>
        </figure>
      </section>

      <section className="releases" aria-labelledby="releases-title">
        <h2 id="releases-title">Three models you will build</h2>
        <ol className="release-grid">
          {releases.map((r, i) => (
            <li key={r.name} className="card release">
              <span className="release-num tabular">{String(i + 1).padStart(2, '0')}</span>
              <code className="release-name">{r.name}</code>
              <p>
                <Inline text={r.what} />
              </p>
              <p className="label">{r.where}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="modules" className="modules" aria-labelledby="modules-title">
        <h2 id="modules-title">Modules</h2>
        <ol className="module-grid">
          {modules.map(m => {
            const done = m.lessons.filter(l => progress[l.id]?.completed).length
            return (
              <li key={m.slug} id={`module-${m.slug}`} className={`card module-card${highlightModule === m.slug ? ' is-target' : ''}`}>
                <div className="module-head">
                  <span className="module-num tabular">{String(m.number).padStart(2, '0')}</span>
                  <h3>{m.title}</h3>
                  <span className="label tabular">
                    {done}/{m.lessons.length}
                  </span>
                </div>
                <ol className="module-lessons">
                  {m.lessons.map(l => {
                    const available = isAvailable(m.slug, l.slug)
                    const complete = progress[l.id]?.completed
                    return (
                      <li key={l.slug}>
                        <a href={lessonHref(m.slug, l.slug)} className={available ? '' : 'is-soon'}>
                          <span className="module-lesson-title">
                            {complete && <span aria-label="complete">✓ </span>}
                            {l.title}
                          </span>
                          {!available && <span className="tree-soon">soon</span>}
                        </a>
                        <p className="module-idea">
                          <Inline text={l.idea} />
                        </p>
                      </li>
                    )
                  })}
                </ol>
              </li>
            )
          })}
        </ol>
      </section>

      <footer className="site-foot">
        <p>Speech From Scratch is open source. Code is MIT licensed. Lesson text and figures are CC BY 4.0.</p>
      </footer>
    </main>
  )
}
