import { expect, test } from 'vitest'
import { availableLessons, loadLesson } from '../engine/course'
import { buildGlossary } from './glossary'

test('the glossary finds the terms the lessons define', async () => {
  const lessons = await Promise.all(availableLessons().map(async ref => ({ ref, lesson: await loadLesson(ref.module.slug, ref.lesson.slug)! })))
  const terms = buildGlossary(lessons)
  const names = terms.map(t => t.term.toLowerCase())
  for (const t of ['nyquist frequency', 'hallucination', 'early stopping', 'language identification']) expect(names).toContain(t)
  for (const t of ['subsampling factor', 'limited-context attention', 'mixed precision', 'catastrophic forgetting', 'network volume', 'corpus wer', 'int8 quantization', 'latency']) expect(names).toContain(t)
  for (const t of terms) expect(t.definition.length).toBeGreaterThan(t.term.length)
  console.log(terms.length, 'terms')
})
