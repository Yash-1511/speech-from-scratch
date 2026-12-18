import { describe, expect, it } from 'vitest'
import { FIT_TOLERANCE, MAX_FIT_PASSES, fitStep, frameView, frameViewIn, union, type Rect, type ViewBox } from './isoFit'

const W = 640
const H = 360
const PAD = 16

/**
 * A scene whose measured width depends on the view, as a browser's text measure
 * does: a pill at the edge comes out a few px wider or narrower at each zoom.
 * Framing it moves the zoom, which moves the measure, which moves the frame.
 */
const zoomDependent = (view: ViewBox | null): Rect => ({ x: 0, y: 0, width: 600 + (view && view[2] > 630 ? -40 : 40), height: 200 })

/** Run layout passes the way IsoStage's layout effect does, and count the re-fits before it settles. */
function settle(step: (prev: ViewBox | null, next: ViewBox, passes: number) => ViewBox | null, limit = 50) {
  let view: ViewBox | null = null
  let passes = 0
  while (passes < limit) {
    const next = step(view, frameView(zoomDependent(view), W, H, PAD), passes)
    if (!next) break
    view = next
    passes++
  }
  return passes
}

describe('IsoStage fit', () => {
  it('reproduces the loop with the old rule: any change over half a pixel re-fits, without a cap', () => {
    const old = (prev: ViewBox | null, next: ViewBox) => (!prev || next.some((v, i) => Math.abs(v - prev[i]) > 0.5) ? next : null)
    expect(settle(old)).toBe(50)
  })

  it('settles within the pass cap when the measure keeps moving', () => {
    expect(settle(fitStep)).toBeLessThanOrEqual(MAX_FIT_PASSES)
  })

  it('ignores changes under the tolerance', () => {
    const prev: ViewBox = [0, 0, 1000, 562.5]
    const nudged: ViewBox = [1000 * FIT_TOLERANCE * 0.5, 0, 1000, 562.5]
    expect(fitStep(prev, nudged, 0)).toBeNull()
    expect(fitStep(prev, [50, 0, 1000, 562.5], 0)).toEqual([50, 0, 1000, 562.5])
  })

  it('frames the bounds plus padding in the stage shape, centred', () => {
    const [x, y, w, h] = frameView({ x: 100, y: 50, width: 400, height: 100 }, W, H, PAD)
    expect(w / h).toBeCloseTo(W / H)
    expect(w).toBeCloseTo(432)
    expect(x + w / 2).toBeCloseTo(300)
    expect(y + h / 2).toBeCloseTo(100)
  })

  it('unions boxes', () => {
    expect(union([])).toBeNull()
    expect(union([{ x: 0, y: 0, width: 10, height: 10 }, { x: -5, y: 5, width: 10, height: 20 }])).toEqual({ x: -5, y: 0, width: 15, height: 25 })
  })
})

describe('frameViewIn', () => {
  const tall: Rect = { x: 100, y: 50, width: 200, height: 300 }

  it('grows a tall scene until it touches the clear band, not the slot edges', () => {
    const [, y, w, h] = frameViewIn(tall, 800, 500, 10, 60, 40)
    // 400 px of clear band hold 300 + 20 units of content: 0.8 units per px.
    expect(h / 500).toBeCloseTo(0.8)
    expect(w / 800).toBeCloseTo(0.8)
    // The content's middle (y = 200) lands in the middle of the band (px 60 + 200).
    expect(y + (60 + 200) * 0.8).toBeCloseTo(200)
  })

  it('is limited by the width when the scene is wide', () => {
    const wide: Rect = { x: 0, y: 0, width: 780, height: 100 }
    expect(frameViewIn(wide, 800, 500, 10, 60, 40)[2]).toBeCloseTo(800)
  })

  it('does not zoom in past the minimum units per px', () => {
    const small: Rect = { x: 0, y: 0, width: 50, height: 50 }
    expect(frameViewIn(small, 800, 500, 0, 0, 0, 0.5)[2]).toBeCloseTo(400)
  })
})
