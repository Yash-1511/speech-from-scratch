import { describe, expect, it } from 'vitest'
import { mergeProgress, type ProgressMap } from './progress'

const mine: ProgressMap = {
  'm01-l01': { visited: [0, 1, 2], furthest: 2, total: 4, completed: false },
  'm01-l02': { visited: [0], furthest: 0, total: 9, completed: false },
}

describe('mergeProgress', () => {
  it('keeps steps this tab saw that the other tab did not', () => {
    const theirs: ProgressMap = { 'm01-l01': { visited: [0, 3], furthest: 3, total: 4, completed: false } }
    const next = mergeProgress(mine, JSON.stringify(theirs))
    expect(next['m01-l01']).toEqual({ visited: [0, 1, 2, 3], furthest: 3, total: 4, completed: true })
    expect(next['m01-l02']).toBe(mine['m01-l02'])
  })

  it('adds lessons only the other tab has', () => {
    const theirs: ProgressMap = { 'm02-l01': { visited: [0], furthest: 0, total: 10, completed: false } }
    expect(Object.keys(mergeProgress(mine, JSON.stringify(theirs)))).toEqual(['m01-l01', 'm01-l02', 'm02-l01'])
  })

  it('returns the same map when the other tab adds nothing', () => {
    const theirs: ProgressMap = { 'm01-l01': { visited: [1], furthest: 1, total: 4, completed: false } }
    expect(mergeProgress(mine, JSON.stringify(theirs))).toBe(mine)
  })

  it('ignores values that are not a progress map', () => {
    for (const raw of [null, '', 'not json', 'null', '[1,2]', '42']) expect(mergeProgress(mine, raw)).toBe(mine)
  })

  it('applies a reset from another tab', () => {
    expect(mergeProgress(mine, '{}')).toEqual({})
  })
})
