import { describe, expect, it } from 'vitest'
import { MAX_SCALE_PASSES, MIN_TEXT_PX, labelStride, readable, scaleStep } from './textScale'

describe('readable', () => {
  it('keeps the size when the SVG is drawn at full size or larger', () => {
    expect(readable(12, 1)).toBe(12)
    expect(readable(12, 1.5)).toBe(12)
  })

  it('grows the size so a shrunken SVG still renders the minimum', () => {
    expect(readable(12, 0.75) * 0.75).toBeCloseTo(MIN_TEXT_PX)
    expect(readable(10, 1)).toBe(MIN_TEXT_PX)
  })
})

describe('labelStride', () => {
  it('labels every tick when they are far enough apart', () => {
    expect(labelStride([0, 50, 100, 150], 40)).toBe(1)
  })

  it('labels every other tick when neighbours would touch', () => {
    expect(labelStride([0, 30, 60, 90, 120], 40)).toBe(2)
  })

  it('works for ticks that run downwards, as y ticks do', () => {
    expect(labelStride([200, 190, 180, 170, 160, 150], 25)).toBe(3)
  })

  it('checks the tightest gap, not the average, on uneven ticks', () => {
    expect(labelStride([0, 100, 110, 200], 40)).toBe(2)
  })
})

describe('scaleStep', () => {
  // A figure whose labels widen its own viewBox: a larger label means a smaller scale,
  // and the rendered height rounds to whole pixels, so the scale can flip between two values.
  const flip = (k: number) => (k > 0.6 ? 0.594 : 0.606)

  it('settles a figure that flips between two scales, on the smaller one', () => {
    let k = 1
    let passes = 0
    let steps = 0
    for (; steps < 50; steps++) {
      const next = scaleStep(k, flip(k), passes)
      if (next === null) break
      k = next
      passes++
    }
    expect(steps).toBeLessThanOrEqual(MAX_SCALE_PASSES + 1)
    expect(k).toBe(0.594)
    expect(readable(MIN_TEXT_PX, k) * k).toBeGreaterThanOrEqual(MIN_TEXT_PX)
  })

  it('ignores changes too small to matter', () => {
    expect(scaleStep(0.8, 0.8005, 0)).toBeNull()
  })
})
