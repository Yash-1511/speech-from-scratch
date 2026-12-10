import { useEffect, useMemo, useState } from 'react'
import { availableLessons, findModule, lessonHref, loadLesson } from '../engine/course'
import { NotFound } from '../engine/NotFound'
import { findPractice } from '../practice/catalog'
import { SeeLink } from '../practice/shared/see'
import { buildGlossary, type Term } from './glossary'
import { GLOSSARY_ID, findSheet, moduleSlots, sheets } from './sheets'
import type { Sheet, SheetCard } from './types'
import '../practice/shared/sections.css'
import './cheatsheets.css'

const courseSheets = sheets.filter(s => s.kind === 'course')

function PrintButton() {
  return (
    <button type="button" className="btn btn-small cs-print-btn" onClick={() => window.print()}>
      Print this sheet
    </button>
  )
}

export function CheatsheetsIndex() {
  useEffect(() => {
    document.title = 'Cheatsheets · Speech From Scratch'
  }, [])
  return (
    <main id="main" tabIndex={-1} className="sx-page">
      <header className="sx-head">
        <p className="label">Cheatsheets · the course on a page</p>
        <h1>Everything the course teaches, one sheet per module.</h1>
        <p className="sx-lede">
          Each card is one idea, short enough to scan. Every card links to the lesson step that shows it in motion, and many link to a practice scenario that tests it. Each sheet prints on one page.
        </p>
      </header>

      <section className="sx-group" aria-labelledby="cs-modules">
        <h2 id="cs-modules" className="sx-group-title">
          Module sheets
        </h2>
        <ol className="sx-grid">
          {moduleSlots().map(({ module: m, sheet }) => (
            <li key={m.slug}>
              {sheet ? (
                <a className="card sx-card" href={`#/cheatsheets/${sheet.id}`}>
                  <span className="sx-card-top">
                    <span className="sx-tag">Module {String(m.number).padStart(2, '0')}</span>
                    <span className="label tabular">{sheet.cards.length} cards</span>
                  </span>
                  <span className="sx-card-title">{m.title}</span>
                  <span className="sx-card-text">{sheet.intro}</span>
                </a>
              ) : (
                <div className="card sx-card is-soon" aria-label={`${m.title}: coming soon`}>
                  <span className="sx-card-top">
                    <span className="sx-tag tone-mute">Module {String(m.number).padStart(2, '0')}</span>
                    <span className="label">coming soon</span>
                  </span>
                  <span className="sx-card-title">{m.title}</span>
                  <span className="sx-card-text">The sheet follows once the module’s lessons are finished.</span>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="sx-group" aria-labelledby="cs-course">
        <h2 id="cs-course" className="sx-group-title">
          Across the course
        </h2>
        <ol className="sx-grid">
          {courseSheets.map(s => (
            <li key={s.id}>
              <a className="card sx-card" href={`#/cheatsheets/${s.id}`}>
                <span className="sx-card-top">
                  <span className="sx-tag tone-data">Cross-course</span>
                  <span className="label tabular">{s.cards.length} cards</span>
                </span>
                <span className="sx-card-title">{s.title}</span>
                <span className="sx-card-text">{s.intro}</span>
              </a>
            </li>
          ))}
          <li>
            <a className="card sx-card" href={`#/cheatsheets/${GLOSSARY_ID}`}>
              <span className="sx-card-top">
                <span className="sx-tag tone-data">Cross-course</span>
                <span className="label">A to Z</span>
              </span>
              <span className="sx-card-title">Glossary</span>
              <span className="sx-card-text">Every term the lessons define, in the lesson’s own words, with a link to where it first appears.</span>
            </a>
          </li>
        </ol>
      </section>
    </main>
  )
}

function Card({ card }: { card: SheetCard }) {
  const practice = card.practice ? findPractice(card.practice) : null
  return (
    <li className="cs-card">
      <h3>{card.title}</h3>
      <div className="cs-body">{card.body}</div>
      {card.rule && <p className="cs-rule">{card.rule}</p>}
      <p className="cs-links">
        <SeeLink r={card.see} short />
        {practice && (
          <a className="cs-practice" href={`#/practice/${practice.id}`}>
            Practise: {practice.title}
          </a>
        )}
      </p>
    </li>
  )
}

function SheetHead({ label, title, intro }: { label: string; title: string; intro: string }) {
  return (
    <header className="cs-head">
      <div>
        <p className="label">{label}</p>
        <h1>{title}</h1>
        <p className="cs-intro">{intro}</p>
      </div>
      <PrintButton />
    </header>
  )
}

export function SheetView({ sheet }: { sheet: Sheet }) {
  const module = sheet.module ? findModule(sheet.module) : null
  useEffect(() => {
    document.title = `${sheet.title} · Cheatsheets · Speech From Scratch`
  }, [sheet])
  const label = module ? `Cheatsheet · Module ${String(module.number).padStart(2, '0')}` : 'Cheatsheet · across the course'
  return (
    <main id="main" tabIndex={-1} className={`sx-page cs-sheet cs-${sheet.kind} cs-id-${sheet.id}`}>
      <nav className="crumb cs-crumb" aria-label="Breadcrumb">
        <a href="#/cheatsheets">Cheatsheets</a> / {sheet.title}
      </nav>
      <SheetHead label={label} title={sheet.title} intro={sheet.intro} />
      <ol className="cs-cards">
        {sheet.cards.map(c => (
          <Card key={c.title} card={c} />
        ))}
      </ol>
      <footer className="cs-foot">
        <span>Speech From Scratch · CC BY 4.0</span>
        {sheet.sources && <span>Sources: {sheet.sources}</span>}
      </footer>
    </main>
  )
}

function useGlossary() {
  const [terms, setTerms] = useState<Term[] | null>(null)
  useEffect(() => {
    let live = true
    const refs = availableLessons()
    Promise.all(refs.map(ref => loadLesson(ref.module.slug, ref.lesson.slug)!.then(lesson => ({ ref, lesson })))).then(
      all => live && setTerms(buildGlossary(all)),
      () => live && setTerms([]),
    )
    return () => {
      live = false
    }
  }, [])
  return terms
}

export function GlossaryView() {
  const terms = useGlossary()
  const [filter, setFilter] = useState('')
  useEffect(() => {
    document.title = 'Glossary · Cheatsheets · Speech From Scratch'
  }, [])
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return (terms ?? []).filter(t => !q || t.term.toLowerCase().includes(q) || t.definition.toLowerCase().includes(q))
  }, [terms, filter])
  const groups = useMemo(() => {
    const g = new Map<string, Term[]>()
    for (const t of shown) {
      const k = /[a-z]/i.test(t.term[0]) ? t.term[0].toUpperCase() : '#'
      g.set(k, [...(g.get(k) ?? []), t])
    }
    return [...g.entries()]
  }, [shown])

  return (
    <main id="main" tabIndex={-1} className="sx-page cs-sheet cs-glossary">
      <nav className="crumb cs-crumb" aria-label="Breadcrumb">
        <a href="#/cheatsheets">Cheatsheets</a> / Glossary
      </nav>
      <SheetHead label="Cheatsheet · across the course" title="Glossary" intro="Every term the lessons define, with the sentence that defines it and a link to that step. It grows as lessons are added." />
      <div className="cs-filter">
        <label className="kit-control-label" htmlFor="cs-filter">
          Filter
        </label>
        <input id="cs-filter" type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Type a term" />
        <span className="label tabular">{terms ? `${shown.length} of ${terms.length} terms` : 'Loading lessons…'}</span>
      </div>
      <div className="cs-terms">
        {groups.map(([letter, ts]) => (
          <section key={letter} className="cs-letter" aria-label={letter}>
            <h2>{letter}</h2>
            <dl>
              {ts.map(t => (
                <div key={t.term} className="cs-term">
                  <dt>{t.term}</dt>
                  <dd>
                    {t.definition}{' '}
                    <a href={lessonHref(t.module, t.lesson, t.step)} className="cs-term-link">
                      {t.lessonTitle} · step {t.step}
                    </a>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </main>
  )
}

export default function CheatsheetsPage({ id }: { id: string | null }) {
  if (!id) return <CheatsheetsIndex />
  if (id === GLOSSARY_ID) return <GlossaryView />
  const sheet = findSheet(id)
  return sheet ? <SheetView sheet={sheet} /> : <NotFound path={`cheatsheets/${id}`} />
}
