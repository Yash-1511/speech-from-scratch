import { isValidElement, type ReactNode } from 'react'
import type { LessonRef } from '../engine/course'
import type { Lesson } from '../engine/types'

/**
 * The glossary is built from the lessons themselves. Lessons mark a term with
 * <b> where they define it, so the first sentence holding a bold term is its
 * definition. New lessons add their terms without anyone editing this file.
 */
export interface Term {
  term: string
  definition: string
  lessonTitle: string
  module: string
  lesson: string
  /** 1-based. */
  step: number
}

type Props = { children?: ReactNode }

export function toText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(toText).join('')
  if (isValidElement(node)) return node.type === 'br' ? ' ' : toText((node.props as Props).children)
  return ''
}

function collect(node: ReactNode, match: (type: unknown) => boolean, out: ReactNode[]) {
  if (Array.isArray(node)) node.forEach(n => collect(n, match, out))
  else if (isValidElement(node)) {
    if (match(node.type)) out.push(node)
    else collect((node.props as Props).children, match, out)
  }
  return out
}

const isBlock = (t: unknown) => t === 'p' || t === 'li'
const isBold = (t: unknown) => t === 'b' || t === 'strong'

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Split prose into sentences without breaking "e.g." or numbers such as 2.8×. */
const sentences = (text: string) => clean(text).split(/(?<=[.!?])\s+(?=[A-Z"“‘(0-9])/)

export function termsOf(lesson: Lesson, ref: LessonRef): Term[] {
  const out: Term[] = []
  lesson.steps.forEach((step, i) => {
    const blocks = collect(step.body, isBlock, [])
    for (const block of blocks.length ? blocks : [step.body]) {
      const text = toText(block)
      for (const b of collect(block, isBold, [])) {
        const term = clean(toText(b)).replace(/[.,:;]$/, '')
        if (!term || term.length > 60) continue
        const definition = sentences(text).find(s => s.includes(term)) ?? clean(text)
        out.push({ term, definition, lessonTitle: ref.lesson.title, module: ref.module.slug, lesson: ref.lesson.slug, step: i + 1 })
      }
    }
  })
  return out
}

/** First definition of each term in course order, sorted A to Z. */
export function buildGlossary(lessons: { ref: LessonRef; lesson: Lesson }[]): Term[] {
  const seen = new Map<string, Term>()
  for (const { ref, lesson } of [...lessons].sort((a, b) => a.ref.index - b.ref.index))
    for (const t of termsOf(lesson, ref)) {
      const key = t.term.toLowerCase()
      if (!seen.has(key)) seen.set(key, t)
    }
  return [...seen.values()].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }))
}
