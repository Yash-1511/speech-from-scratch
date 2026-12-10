import { logMel } from '../../../ui'
import { normalized, strideConv } from './grids'
import { SR, utterance, type Syllable } from './sounds'

/** The made-up utterance as 25 frames a second: log-mel, then two averaging stride-2 layers. */
export function encoderFrames() {
  const { samples, syllables } = utterance()
  const grid = strideConv(strideConv(normalized(logMel(samples, SR))))
  return { grid, syllables, fps: 25 }
}

/** The sound a frame overlaps, or '·' for a pause. A short click wins over a vowel, so it is never hidden. */
export function frameLabel(i: number, syllables: Syllable[], fps = 25) {
  const [a, b] = [i / fps, (i + 1) / fps]
  const hits = syllables.filter(s => s.start < b && s.end > a).sort((x, y) => x.end - x.start - (y.end - y.start))
  return hits[0]?.label ?? '·'
}

/**
 * Self-attention weights, softmax(q · k / temperature), with each frame's own
 * centred, unit-length features as its query and key. A trained layer would
 * first multiply by learned matrices and divide by sqrt(d); this keeps the
 * arithmetic and drops the learning.
 */
export function attentionWeights(vectors: number[][], temperature = 0.25) {
  const mean = vectors[0].map((_, j) => vectors.reduce((s, v) => s + v[j], 0) / vectors.length)
  const c = vectors.map(v => {
    const x = v.map((x, j) => x - mean[j])
    const n = Math.hypot(...x) || 1
    return x.map(y => y / n)
  })
  return c.map(q => {
    const scores = c.map(k => q.reduce((s, qi, j) => s + qi * k[j], 0) / temperature)
    const m = Math.max(...scores)
    const e = scores.map(s => Math.exp(s - m))
    const z = e.reduce((a, b) => a + b, 0)
    return e.map(x => x / z)
  })
}

/** Sinusoidal position encodings, as sfs.models.attention.sinusoidal_encoding. */
export function sinusoidal(positions: number, d: number) {
  return Array.from({ length: positions }, (_, p) =>
    Array.from({ length: d }, (_, j) => {
      const k = Math.floor(j / 2)
      const angle = p / Math.pow(10000, (2 * k) / d)
      return j % 2 === 0 ? Math.sin(angle) : Math.cos(angle)
    }),
  )
}

/** A seeded number in [-1, 1), so toy weights are the same on every load. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return (s / 2 ** 32) * 2 - 1
  }
}
