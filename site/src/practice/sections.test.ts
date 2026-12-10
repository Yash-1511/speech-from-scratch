import { describe, expect, test } from 'vitest'
import { findLesson } from '../engine/course'
import type { Lesson } from '../engine/types'
import { practice } from './catalog'
import { shuffled } from './order'
import { ALL_REFS } from './shared/see'
import type { Exercise } from './types'

const exercises = import.meta.glob<{ default: Exercise }>('./exercises/*.tsx', { eager: true })
const sections = import.meta.glob(['../cheatsheets/*.{ts,tsx}', '../blueprints/*.{ts,tsx}', '!../**/*.test.ts'], { eager: true })
const lessons = import.meta.glob<{ default: Lesson }>('../lessons/*/*/index.tsx')

describe('practice', () => {
  test('every catalog entry has an exercise file and every file is listed', () => {
    const files = Object.keys(exercises).map(k => k.replace('./exercises/', '').replace('.tsx', ''))
    expect(files.sort()).toEqual(practice.map(p => p.id).sort())
  })

  test('at least 14 exercises, each 2 to 4 minutes', () => {
    expect(practice.length).toBeGreaterThanOrEqual(14)
    for (const p of practice) expect(p.minutes).toBeGreaterThanOrEqual(2), expect(p.minutes).toBeLessThanOrEqual(4)
  })

  test.each(practice.map(p => p.id))('%s has a right answer, unique options and lesson links', id => {
    const ex = exercises[`./exercises/${id}.tsx`].default
    expect(ex.options.some(o => o.verdict === 'right')).toBe(true)
    expect(new Set(ex.options.map(o => o.id)).size).toBe(ex.options.length)
    expect(ex.see.length).toBeGreaterThan(0)
  })
})

describe('links back to lesson steps', () => {
  test('sections registered their links', () => {
    expect(Object.keys(sections).length).toBeGreaterThan(0)
    expect(ALL_REFS.length).toBeGreaterThan(50)
  })

  test('every link names a real step with its current title', async () => {
    const wanted = [...new Set(ALL_REFS.map(r => r.lesson))]
    const loaded = new Map<string, Lesson>()
    for (const key of wanted) {
      const [m, l] = key.split('/')
      expect(findLesson(m, l), `${key} is in course.ts`).not.toBeNull()
      const load = lessons[`../lessons/${key}/index.tsx`]
      expect(load, `${key} has a lesson folder`).toBeDefined()
      loaded.set(key, (await load()).default)
    }
    const bad = ALL_REFS.filter(r => loaded.get(r.lesson)!.steps[r.step - 1]?.title !== r.title).map(r => `${r.lesson} step ${r.step}: "${r.title}" is "${loaded.get(r.lesson)!.steps[r.step - 1]?.title}"`)
    expect([...new Set(bad)]).toEqual([])
  })
})

test('the right answer moves around between exercises', () => {
  const places = Object.entries(exercises).map(([path, m]) => {
    const id = path.slice('./exercises/'.length, -'.tsx'.length)
    return shuffled(m.default.options, id).findIndex(o => o.verdict === 'right')
  })
  expect(new Set(places).size).toBeGreaterThan(2)
  expect(places.filter(p => p === 0).length).toBeLessThan(places.length / 2)
})
