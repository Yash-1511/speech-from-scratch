import { findModule, lessonHref, type LessonRef } from './course'
import type { Lesson } from './types'
import { KIND_LABEL, practice } from '../practice/catalog'

/**
 * Search entries for Practice, Cheatsheets and Blueprints. Sheets and
 * blueprints load on first search, like lessons, so they stay out of the
 * first page load.
 */
export interface SectionEntry {
  href: string
  title: string
  context: string
  kind: 'practice' | 'sheet' | 'card' | 'blueprint' | 'term'
  /** Extra text that matches but is not shown. */
  text: string
}

export const practiceEntries: SectionEntry[] = practice.map(p => ({
  href: `#/practice/${p.id}`,
  title: p.title,
  context: `Practice · ${KIND_LABEL[p.kind]} · ${findModule(p.module)?.title ?? p.module}`,
  kind: 'practice',
  text: p.teaser,
}))

export async function loadSectionEntries(): Promise<SectionEntry[]> {
  const [{ sheets, GLOSSARY_ID }, { blueprints }, { toText }] = await Promise.all([import('../cheatsheets/sheets'), import('../blueprints/catalog'), import('../cheatsheets/glossary')])
  const out: SectionEntry[] = [{ href: `#/cheatsheets/${GLOSSARY_ID}`, title: 'Glossary', context: 'Cheatsheet · every term the lessons define', kind: 'sheet', text: 'terms definitions' }]
  for (const s of sheets) {
    out.push({ href: `#/cheatsheets/${s.id}`, title: `${s.title} cheatsheet`, context: `Cheatsheet · ${s.intro}`, kind: 'sheet', text: '' })
    for (const c of s.cards) out.push({ href: `#/cheatsheets/${s.id}`, title: c.title, context: `${s.title} cheatsheet`, kind: 'card', text: `${toText(c.body)} ${c.rule ?? ''}` })
  }
  for (const b of blueprints) {
    out.push({ href: `#/blueprints/${b.id}`, title: b.title, context: `Blueprint · ${b.teaser}`, kind: 'blueprint', text: b.stages.map(st => `${st.at} ${st.title}`).join(' ') })
  }
  return out
}

/** Glossary terms from lessons that are already loaded for search. */
export async function termEntries(loaded: { ref: LessonRef; lesson: Lesson }[]): Promise<SectionEntry[]> {
  const { buildGlossary } = await import('../cheatsheets/glossary')
  return buildGlossary(loaded).map(t => ({ href: lessonHref(t.module, t.lesson, t.step), title: t.term, context: `Glossary · ${t.lessonTitle} · step ${t.step}`, kind: 'term', text: t.definition }))
}
