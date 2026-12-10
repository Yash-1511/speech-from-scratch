import { useEffect, useState } from 'react'
import { NotFound } from '../engine/NotFound'
import { SeeLinks } from '../practice/shared/see'
import { Slider } from '../ui'
import { blueprints, findBlueprint } from './catalog'
import { Machine } from './Machine'
import type { Basis, Blueprint } from './types'
import '../practice/shared/sections.css'
import './blueprints.css'

const BASIS_TEXT: Record<Basis, string> = { sourced: 'sourced', estimate: 'estimate', illustrative: 'illustrative' }

export function BlueprintsIndex() {
  useEffect(() => {
    document.title = 'Blueprints · Speech From Scratch'
  }, [])
  return (
    <main id="main" tabIndex={-1} className="sx-page">
      <header className="sx-head">
        <p className="label">Blueprints · systems that grow</p>
        <h1>One system, from small to huge. Drag the size and see what has to change.</h1>
        <p className="sx-lede">
          Each blueprint is one machine with a size slider. At every size it shows which parts you add, why, and what data, model, compute and money look like. Every number says whether it is sourced from
          the course’s research files, an estimate built on them, or only illustrative.
        </p>
      </header>
      <ol className="sx-grid bp-grid">
        {blueprints.map(b => (
          <li key={b.id}>
            <a className="card sx-card" href={`#/blueprints/${b.id}`}>
              <span className="sx-card-top">
                <span className="sx-tag">Blueprint</span>
                <span className="label tabular">
                  {b.stages[0].at} → {b.stages[b.stages.length - 1].at}
                </span>
              </span>
              <span className="sx-card-title">{b.title}</span>
              <span className="sx-card-text">{b.teaser}</span>
            </a>
          </li>
        ))}
      </ol>
    </main>
  )
}

export function BlueprintView({ bp }: { bp: Blueprint }) {
  const [stage, setStage] = useState(0)
  useEffect(() => {
    document.title = `${bp.title} · Blueprints · Speech From Scratch`
  }, [bp])
  const s = bp.stages[stage]
  const added = bp.stations.filter(st => st.from === stage && stage > 0)
  const last = bp.stages.length - 1

  return (
    <main id="main" tabIndex={-1} className="sx-page bp-page">
      <nav className="crumb bp-crumb" aria-label="Breadcrumb">
        <a href="#/blueprints">Blueprints</a> / {bp.title}
      </nav>
      <header className="bp-head">
        <h1>{bp.title}</h1>
        <div className="bp-intro">{bp.intro}</div>
      </header>

      <section className="card bp-stage" aria-label="The system at this size">
        <Machine stations={bp.stations} stage={stage} label={`${bp.title} at ${s.at}: ${bp.stations.filter(st => stage >= st.from && (st.until === undefined || stage <= st.until)).map(st => st.label).join(', ')}.`} />
        <div className="bp-slider">
          <Slider label="Size" min={0} max={last} value={stage} onChange={setStage} format={i => bp.stages[i].at} />
          <ol className="bp-stops" aria-hidden="true">
            {bp.stages.map((st, i) => (
              <li key={st.at} className={i === stage ? 'is-on' : i < stage ? 'is-past' : ''}>
                <button type="button" tabIndex={-1} onClick={() => setStage(i)}>
                  {st.at}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="bp-layout">
        <section className="card bp-panel" aria-live="polite">
          <p className="label">
            At {s.at} · stage {stage + 1} of {last + 1}
          </p>
          <h2>{s.title}</h2>
          <div className="bp-why">{s.why}</div>
          {added.length > 0 && (
            <p className="bp-added">
              <span className="label">New at this size</span> {added.map(a => a.label).join(', ')}
            </p>
          )}
          <table className="bp-rows">
            <tbody>
              {s.rows.map(r => (
                <tr key={r.dim}>
                  <th scope="row">{r.dim}</th>
                  <td>
                    {r.value}
                    {(r.basis || r.src) && (
                      <span className="bp-basis">
                        {r.basis && <span className={`sx-badge is-${r.basis}`}>{BASIS_TEXT[r.basis]}</span>}
                        {r.src && <span className="sx-src">{r.src}</span>}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {bp.Extra && <bp.Extra stage={stage} />}
        </section>
        <aside className="card bp-side">
          <SeeLinks refs={s.see} label="See it in the lessons" />
          <div className="bp-legend">
            <span className="label">How to read the numbers</span>
            <p>
              <span className="sx-badge is-sourced">sourced</span> from a file in <code>docs/research/</code>.
            </p>
            <p>
              <span className="sx-badge is-estimate">estimate</span> arithmetic on sourced numbers plus a stated assumption.
            </p>
            <p>
              <span className="sx-badge is-illustrative">illustrative</span> made up to show the shape, not a fact.
            </p>
          </div>
        </aside>
      </div>
    </main>
  )
}

export default function BlueprintsPage({ id }: { id: string | null }) {
  if (!id) return <BlueprintsIndex />
  const bp = findBlueprint(id)
  return bp ? <BlueprintView key={bp.id} bp={bp} /> : <NotFound path={`blueprints/${id}`} />
}
