import { describe, expect, it } from 'vitest'
import { freshAttempt, pickChoice, submitChoice } from './Check'
import { mergeChecks, pickReview, type CheckMap } from './checks'
import type { StepCheck } from './types'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const NOW = 100 * DAY

describe('pickReview', () => {
  const keys = ['a#right-old', 'a#right-new', 'b#missed-old', 'b#missed-new', 'c#never']
  const records: CheckMap = {
    'a#right-old': { firstTry: true, lastSeen: NOW - 5 * DAY, seen: 1, misses: 0 },
    'a#right-new': { firstTry: true, lastSeen: NOW - 2 * HOUR, seen: 1, misses: 0 },
    'b#missed-old': { firstTry: false, lastSeen: NOW - 3 * DAY, seen: 2, misses: 2 },
    'b#missed-new': { firstTry: false, lastSeen: NOW - 10 * 60_000, seen: 1, misses: 1 },
  }

  it('puts missed checks first, then unseen, then old right ones', () => {
    expect(pickReview(keys, records, NOW, 5)).toEqual(['b#missed-old', 'c#never', 'a#right-old'])
  })

  it('leaves out checks answered recently', () => {
    const picked = pickReview(keys, records, NOW, 5)
    expect(picked).not.toContain('a#right-new')
    expect(picked).not.toContain('b#missed-new')
  })

  it('brings a miss back after an hour, and a right answer after a day', () => {
    expect(pickReview(['b#missed-new'], records, NOW + HOUR)).toEqual(['b#missed-new'])
    expect(pickReview(['a#right-new'], records, NOW + DAY)).toEqual(['a#right-new'])
  })

  it('prefers the older of two right answers and keeps key order on ties', () => {
    const r: CheckMap = {
      x: { firstTry: true, lastSeen: NOW - 2 * DAY, seen: 1, misses: 0 },
      y: { firstTry: true, lastSeen: NOW - 9 * DAY, seen: 1, misses: 0 },
    }
    expect(pickReview(['x', 'y'], r, NOW)).toEqual(['y', 'x'])
    expect(pickReview(['p', 'q', 'r'], {}, NOW)).toEqual(['p', 'q'])
  })

  it('returns nothing when there is nothing due', () => {
    expect(pickReview([], records, NOW)).toEqual([])
    expect(pickReview(['a#right-new'], records, NOW)).toEqual([])
  })
})

describe('mergeChecks', () => {
  const mine: CheckMap = {
    'm01-l04#frames': { firstTry: false, lastSeen: 10, seen: 1, misses: 1 },
    'm01-l04#window': { firstTry: true, lastSeen: 20, seen: 1, misses: 0 },
  }

  it('takes the record answered more recently', () => {
    const theirs: CheckMap = { 'm01-l04#frames': { firstTry: true, lastSeen: 30, seen: 2, misses: 1 }, 'm01-l04#window': { firstTry: false, lastSeen: 5, seen: 1, misses: 1 } }
    const next = mergeChecks(mine, JSON.stringify(theirs))
    expect(next['m01-l04#frames']).toEqual(theirs['m01-l04#frames'])
    expect(next['m01-l04#window']).toBe(mine['m01-l04#window'])
  })

  it('adds checks only the other tab has', () => {
    const theirs: CheckMap = { 'm01-l05#mel': { firstTry: true, lastSeen: 1, seen: 1, misses: 0 } }
    expect(Object.keys(mergeChecks(mine, JSON.stringify(theirs)))).toEqual(['m01-l04#frames', 'm01-l04#window', 'm01-l05#mel'])
  })

  it('returns the same map when the other tab adds nothing new', () => {
    expect(mergeChecks(mine, JSON.stringify({ 'm01-l04#frames': mine['m01-l04#frames'] }))).toBe(mine)
  })

  it('ignores values that are not a history map, and malformed records', () => {
    for (const raw of [null, '', 'not json', 'null', '[1,2]', '42']) expect(mergeChecks(mine, raw)).toBe(mine)
    expect(mergeChecks(mine, JSON.stringify({ 'x#y': { firstTry: 'yes' } }))).toBe(mine)
  })

  it('applies a reset from another tab', () => {
    expect(mergeChecks(mine, '{}')).toEqual({})
  })
})

describe('check answers', () => {
  const check: StepCheck = { id: 'q', question: 'Q', choices: ['a', 'b', 'c'], answer: 1, explain: 'because' }

  it('reports a right first answer and settles', () => {
    const { next, first } = submitChoice(check, pickChoice(check, freshAttempt, 1))
    expect(first).toBe(true)
    expect(next.done).toBe(true)
  })

  it('reports only the first answer, and blocks wrong ones from being picked again', () => {
    const wrong = submitChoice(check, pickChoice(check, freshAttempt, 0))
    expect(wrong.first).toBe(false)
    expect(wrong.next).toMatchObject({ wrong: [0], selected: null, done: false })
    expect(pickChoice(check, wrong.next, 0)).toBe(wrong.next)
    const retry = submitChoice(check, pickChoice(check, wrong.next, 1))
    expect(retry.first).toBeNull()
    expect(retry.next.done).toBe(true)
  })

  it('ignores a confirm with nothing selected, and keys past the last choice', () => {
    expect(submitChoice(check, freshAttempt)).toEqual({ next: freshAttempt, first: null })
    expect(pickChoice(check, freshAttempt, 3)).toBe(freshAttempt)
  })
})
