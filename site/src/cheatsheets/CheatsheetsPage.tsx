import { ArrowRight, BookA, Folder, GitCompareArrows, Hash, Printer, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { availableLessons, findModule, lessonHref, loadLesson } from '../engine/course'
import { NotFound } from '../engine/NotFound'
import { toneStyle } from '../engine/tone'
import type { Tone } from '../engine/types'
import { Icon } from '../ui/Icon'
import { findPractice } from '../practice/catalog'
import { SeeLink } from '../practice/shared/see'
import { buildGlossary, type Term } from './glossary'
import { GLOSSARY_ID, findSheet, moduleSlots, sheets } from './sheets'
import type { Sheet, SheetCard } from './types'
import '../practice/shared/sections.css'
import './cheatsheets.css'

const courseSheets = sheets.filter(s => s.kind === 'course')

/** The cross-course sheets' icons. They take no module tone, so each gets a sand badge with its own icon. */
const COURSE_ICON: Record<string, LucideIcon> = { numbers: Hash, 'which-one': GitCompareArrows, 'failure-modes': TriangleAlert, [GLOSSARY_ID]: BookA }

const pad2 = (n: number) => String(n).padStart(2, '0')

function PrintButton() {
  return (
    <button type="button" className="btn btn-small btn-pop cs-print-btn" onClick={() => window.print()}>
      <Icon icon={Printer} /> Print this sheet
    </button>
  )
}

function CourseCard({ id, title, text, count }: { id: string; title: string; text: string; count: string }) {
  return (
    <li>
      <a className="card sx-card" href={`#/cheatsheets/${id}`} style={toneStyle('sand')}>
        <span className="sx-card-kicker">
          <span className="cs-icon">
            <Icon icon={COURSE_ICON[id] ?? Hash} size={14} />
          </span>
          <span className="micro">Across the course</span>
        </span>
        <span className="sx-card-title">{title}</span>
        <span className="sx-card-text">{text}</span>
        <span className="sx-card-foot">
          <span className="tabular">{count}</span>
          <Icon icon={ArrowRight} size={14} className="sx-card-arrow" />
        </span>
      </a>
    </li>
  )
}

export function CheatsheetsIndex() {
  useEffect(() => {
    document.title = 'Cheatsheets · Speech From Scratch'
  }, [])
  return (
    <main id="main" tabIndex={-1} className="sx-page">
      <header className="sx-head">
        <p className="micro">Cheatsheets · the course on a page</p>
        <h1>Everything the course teaches, one sheet per module.</h1>
        <p className="sx-lede">
          Each card is one idea, short enough to scan. Every card links to the lesson step that shows it in motion, and many link to a practice scenario that tests it. Each sheet prints on one page.
        </p>
      </header>

      <section className="sx-group" aria-labelledby="cs-modules">
        <h2 id="cs-modules" className="sx-group-title">
          By module
        </h2>
        <ol className="sx-grid">
          {moduleSlots().map(({ module: m, sheet }) => (
            <li key={m.slug} style={toneStyle(m.tone)}>
              {sheet ? (
                <a className="card sx-card" href={`#/cheatsheets/${sheet.id}`}>
                  <span className="sx-card-kicker">
                    <Icon icon={Folder} className="sx-folder" />
                    <span className="micro tabular">Module {pad2(m.number)}</span>
                  </span>
                  <span className="sx-card-title">{m.title}</span>
                  <span className="sx-card-text">{sheet.intro}</span>
                  <span className="sx-card-foot">
                    <span className="tabular">{sheet.cards.length} cards</span>
                    <Icon icon={ArrowRight} size={14} className="sx-card-arrow" />
                  </span>
                </a>
              ) : (
                <div className="card sx-card is-soon" aria-label={`${m.title}: coming soon`}>
                  <span className="sx-card-kicker">
                    <Icon icon={Folder} className="sx-folder" />
                    <span className="micro tabular">Module {pad2(m.number)}</span>
                  </span>
                  <span className="sx-card-title">{m.title}</span>
                  <span className="sx-card-text">The sheet follows once the module’s lessons are finished.</span>
                  <span className="sx-card-foot">
                    <span className="sx-tag tone-mute">Coming soon</span>
                  </span>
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
            <CourseCard key={s.id} id={s.id} title={s.title} text={s.intro} count={`${s.cards.length} cards`} />
          ))}
          <CourseCard id={GLOSSARY_ID} title="Glossary" text="Every term the lessons define, in the lesson’s own words, with a link to where it first appears." count="A to Z" />
        </ol>
      </section>
    </main>
  )
}

function Card({ card, n }: { card: SheetCard; n: number }) {
  const practice = card.practice ? findPractice(card.practice) : null
  return (
    <li className="cs-card">
      <h3>
        <span className="cs-card-num tabular" aria-hidden="true">
          {pad2(n)}
        </span>
        {card.title}
      </h3>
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

/** The sheet's header in its module's tone: folder badge, title, intro, and the print button. */
function SheetHead({ label, title, intro, tone, icon: Glyph, count }: { label: string; title: string; intro: string; tone: Tone; icon: LucideIcon; count?: string }) {
  return (
    <header className="cs-head" style={toneStyle(tone)}>
      <span className="cs-head-badge" aria-hidden="true">
        <Glyph size={26} strokeWidth={1.75} className="lucide" />
      </span>
      <div className="cs-head-text">
        <p className="micro">{label}</p>
        <h1>{title}</h1>
        <p className="cs-intro">{intro}</p>
      </div>
      <div className="cs-head-tools">
        {count && <span className="chip tabular">{count}</span>}
        <PrintButton />
      </div>
    </header>
  )
}

export function SheetView({ sheet }: { sheet: Sheet }) {
  const module = sheet.module ? findModule(sheet.module) : null
  useEffect(() => {
    document.title = `${sheet.title} · Cheatsheets · Speech From Scratch`
  }, [sheet])
  const label = module ? `Cheatsheet · Module ${pad2(module.number)}` : 'Cheatsheet · across the course'
  return (
    <main id="main" tabIndex={-1} className={`sx-page cs-sheet cs-${sheet.kind} cs-id-${sheet.id}`} style={toneStyle(module?.tone ?? 'sand')}>
      <nav className="crumb cs-crumb" aria-label="Breadcrumb">
        <a href="#/cheatsheets">Cheatsheets</a> / {sheet.title}
      </nav>
      <SheetHead label={label} title={sheet.title} intro={sheet.intro} tone={module?.tone ?? 'sand'} icon={module ? Folder : (COURSE_ICON[sheet.id] ?? Hash)} count={`${sheet.cards.length} cards`} />
      <ol className="cs-cards">
        {sheet.cards.map((c, i) => (
          <Card key={c.title} card={c} n={i + 1} />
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
      <SheetHead
        label="Cheatsheet · across the course"
        title="Glossary"
        intro="Every term the lessons define, with the sentence that defines it and a link to that step. It grows as lessons are added."
        tone="sand"
        icon={BookA}
      />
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
