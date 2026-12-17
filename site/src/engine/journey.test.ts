import { describe, expect, it } from 'vitest'
import { allLessons } from './course'
import { journeyPlace } from './journey'

describe('journey', () => {
  it('places every lesson on the way from air to text', () => {
    const missing = allLessons.filter(r => !journeyPlace(r.module.slug, r.lesson.id)).map(r => r.lesson.id)
    expect(missing).toEqual([])
  })
})
