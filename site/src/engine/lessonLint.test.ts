import { createElement, Fragment, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { availableLessons, loadLesson } from './course'
import type { Lesson, StepKind } from './types'

// Checks every lesson's steps against the writing rules in docs/CONTRACT.md.

const KINDS: StepKind[] = ['problem', 'idea', 'predict', 'try', 'case', 'myth', 'check', 'recap']
const MAX_WORDS = 70
const MAX_BLOCKS = 2
const MAX_QUESTION_WORDS = 30
const MAX_MYSTERY_WORDS = 30
const MAX_CLIFFHANGER_WORDS = 25
// Lessons with check or myth steps may run to 14 steps, since those steps are short.
const MAX_STEPS = 12
const MAX_STEPS_WITH_CHECKS = 14
// At most this many steps in a row without a check.
const CHECK_SPACING = 6
// Check placement problems fail the lint rather than print a warning.
const STRICT_CHECKS = true

// The step rail at a 1280px window is a 592px list of equal columns that shrink
// to fit, so any number of steps fits. Short labels show when they all fit their
// columns; otherwise one caption spans the rail with the full title of the current
// step, so a title must fit the whole rail. The budget assumes 574px, for when a
// tall figure gives the stage panel a scrollbar. Widths are Inter 12px semibold
// (the current step), measured in the browser; the estimate can be 1px short.
const RAIL_WIDTH = 574 - 1
const charWidth = (c: string) => (c === ' ' ? 3 : /[ijlI.,'·]/.test(c) ? 3.5 : /[tfr/()1-]/.test(c) ? 4.8 : /[mwMW%→]/.test(c) ? 11 : /[A-Z0-9&+×]/.test(c) ? 8 : 7.2)
const railLabelWidth = (s: string) => [...s].reduce((w, c) => w + charWidth(c), 0)

const html = (node: ReactNode) => renderToStaticMarkup(createElement(Fragment, null, node))
const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ')
const words = (s: string) => s.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w))

/** Paragraphs and lists count as blocks; loose text with neither counts as one. */
function blocks(markup: string) {
  const n = (markup.match(/<(p|ul|ol)[\s>]/g) ?? []).length
  return n === 0 && text(markup).trim() ? 1 : n
}

function structural(lesson: Lesson): string[] {
  const out: string[] = []
  lesson.steps.forEach((s, i) => {
    const at = `${lesson.id} step ${i + 1}`
    if (!s.title.trim()) out.push(`${at}: title is empty`)
    if (!KINDS.includes(s.kind)) out.push(`${at}: kind '${s.kind}' is not one of ${KINDS.join(', ')}`)
    if (s.choices && s.kind !== 'predict') out.push(`${at}: choices are only for predict steps`)
    if (s.check && s.kind !== 'check') out.push(`${at}: 'check' is only for check steps`)
    if (s.kind === 'check') {
      const c = s.check
      if (!c) out.push(`${at}: a check step needs 'check: { id, question, choices, answer, explain }'`)
      else {
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id)) out.push(`${at}: check id '${c.id}' must be kebab-case`)
        if (c.choices.length < 2 || c.choices.length > 4) out.push(`${at}: check has ${c.choices.length} choices, needs 2-4`)
        if (new Set(c.choices).size !== c.choices.length) out.push(`${at}: check choices repeat`)
        if (!Number.isInteger(c.answer) || c.answer < 0 || c.answer >= c.choices.length) out.push(`${at}: check answer ${c.answer} is not an index into its ${c.choices.length} choices`)
        if (!text(html(c.explain)).trim()) out.push(`${at}: check needs an 'explain' line`)
        const q = words(text(html(c.question))).length
        if (q === 0) out.push(`${at}: check question is empty`)
        if (q > MAX_QUESTION_WORDS) out.push(`${at}: check question has ${q} words, max ${MAX_QUESTION_WORDS}`)
      }
    } else if (!s.body) out.push(`${at}: body is missing`)
    if (s.code?.highlight) {
      const lines = s.code.source.replace(/\n$/, '').split('\n').length
      const bad = s.code.highlight.filter(h => h < 1 || h > lines)
      if (bad.length) out.push(`${at}: code highlight ${bad.join(', ')} is outside lines 1-${lines}`)
    }
  })
  const ids = lesson.steps.flatMap(s => (s.check ? [s.check.id] : []))
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i)
  if (dup.length) out.push(`${lesson.id}: check ids repeat: ${[...new Set(dup)].join(', ')}`)
  return out
}

/**
 * Check placement, as in docs/STORY.md move 8: one check after the twist, a second in
 * lessons over 10 steps, and no more than CHECK_SPACING steps in a row without one
 * (the recap does not count).
 */
function checkSpacing(lesson: Lesson): string[] {
  const out: string[] = []
  const checks = lesson.steps.filter(s => s.kind === 'check').length
  const needed = lesson.steps.length > 10 ? 2 : 1
  if (checks < needed) out.push(`${lesson.id}: has ${checks} check steps, needs ${needed}`)
  let run = 0
  let start = 0
  lesson.steps.forEach((s, i) => {
    if (s.kind === 'check' || s.kind === 'recap') {
      if (run > CHECK_SPACING) out.push(`${lesson.id} steps ${start + 1}-${i}: ${run} steps without a check, max ${CHECK_SPACING}`)
      run = 0
      start = i + 1
    } else run++
  })
  return out
}

/** The optional story lines from docs/STORY.md: short, and each one a question. */
function story(lesson: Lesson): string[] {
  const out: string[] = []
  const lines: [string, string | undefined, number][] = [
    ['mystery', lesson.mystery, MAX_MYSTERY_WORDS],
    ['cliffhanger', lesson.cliffhanger, MAX_CLIFFHANGER_WORDS],
  ]
  for (const [field, value, max] of lines) {
    if (value === undefined) continue
    const n = words(value).length
    if (n === 0) out.push(`${lesson.id}: ${field} is empty`)
    if (n > max) out.push(`${lesson.id}: ${field} has ${n} words, max ${max}`)
    if (!value.trim().endsWith('?')) out.push(`${lesson.id}: ${field} must end with a question mark`)
  }
  return out
}

function strict(lesson: Lesson): string[] {
  const out: string[] = []
  const { steps } = lesson
  const max = steps.some(s => s.kind === 'check' || s.kind === 'myth') ? MAX_STEPS_WITH_CHECKS : MAX_STEPS
  if (steps.length < 6 || steps.length > max) out.push(`${lesson.id}: has ${steps.length} steps, needs 6-${max}`)
  if (steps[0]?.kind !== 'problem') out.push(`${lesson.id} step 1: kind must be 'problem', is '${steps[0]?.kind}'`)
  if (steps.at(-1)?.kind !== 'recap') out.push(`${lesson.id} step ${steps.length}: kind must be 'recap', is '${steps.at(-1)?.kind}'`)
  if (!steps.some(s => s.kind === 'predict')) out.push(`${lesson.id}: needs at least one 'predict' step`)
  steps.forEach((s, i) => {
    const at = `${lesson.id} step ${i + 1}`
    const markup = html(s.body)
    const count = words(text(markup)).length
    if (count > MAX_WORDS) out.push(`${at}: body has ${count} words, max ${MAX_WORDS} (aim for 60)`)
    const b = blocks(markup)
    if (b > MAX_BLOCKS) out.push(`${at}: body has ${b} paragraphs or lists, max ${MAX_BLOCKS}`)
    const bold = (markup.match(/<(b|strong)>/g) ?? []).length
    if (bold > 1) out.push(`${at}: body bolds ${bold} terms, max 1 new term per step`)
    if (!s.short) out.push(`${at}: 'short' rail label is missing`)
    else if (words(s.short).length > 3) out.push(`${at}: 'short' is '${s.short}', max 3 words`)
    if (railLabelWidth(s.title) > RAIL_WIDTH)
      out.push(`${at}: title is about ${Math.round(railLabelWidth(s.title))}px; the rail caption fits ${RAIL_WIDTH}px`)
    if (s.kind === 'predict' && i === steps.length - 1) out.push(`${at}: a predict step needs a next step that reveals the answer`)
    if (s.kind === 'myth' && !['idea', 'predict', 'try', 'case'].includes(steps[i + 1]?.kind ?? ''))
      out.push(`${at}: a myth step needs a next idea, predict, try or case step that refutes it`)
  })
  return out
}

const lessons = await Promise.all(availableLessons().map(r => loadLesson(r.module.slug, r.lesson.slug)!))

describe('lesson lint', () => {
  it('finds lessons', () => {
    expect(lessons.length).toBeGreaterThan(0)
  })

  for (const lesson of lessons) {
    it(`${lesson.id} structure`, () => {
      expect(structural(lesson)).toEqual([])
    })
    it(`${lesson.id} step format`, () => {
      expect(strict(lesson)).toEqual([])
    })
    it(`${lesson.id} check spacing`, () => {
      const problems = checkSpacing(lesson)
      if (STRICT_CHECKS) expect(problems).toEqual([])
      else if (problems.length) console.warn(problems.join('\n'))
    })
    it(`${lesson.id} story`, () => {
      expect(story(lesson)).toEqual([])
    })
  }
})
