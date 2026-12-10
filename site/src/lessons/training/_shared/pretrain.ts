import { seededRandom } from '../../../ui'
import type { SpectrogramData } from '../../../ui'

/** A normal random number from a seeded uniform one (Box-Muller). */
function gaussian(rand: () => number) {
  const u = Math.max(1e-9, rand())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand())
}

const unit = (v: number[]) => {
  const n = Math.hypot(...v) || 1
  return v.map(x => x / n)
}

/**
 * The BEST-RQ target maker: a random projection and a random codebook, both
 * frozen. Each frame is projected, then labelled with the index of the
 * nearest codebook vector. Nothing here is trained.
 */
export function randomQuantizer(inDim: number, outDim: number, codes: number, seed = 5) {
  const rand = seededRandom(seed)
  const proj = Array.from({ length: outDim }, () => Array.from({ length: inDim }, () => gaussian(rand) / Math.sqrt(inDim)))
  const book = Array.from({ length: codes }, () => unit(Array.from({ length: outDim }, () => gaussian(rand))))
  return (frame: ArrayLike<number>) => {
    const p = unit(proj.map(row => row.reduce((s, w, j) => s + w * frame[j], 0)))
    let best = 0
    let bestDot = -Infinity
    book.forEach((c, k) => {
      const dot = c.reduce((s, v, j) => s + v * p[j], 0)
      if (dot > bestDot) {
        bestDot = dot
        best = k
      }
    })
    return best
  }
}

/** Mask spans: each frame starts a span with probability `prob`, and each span covers `span` frames. */
export function spanMask(n: number, prob: number, span: number, seed: number) {
  const rand = seededRandom(seed)
  const mask = new Array<boolean>(n).fill(false)
  for (let t = 0; t < n; t++) if (rand() < prob) for (let k = t; k < Math.min(n, t + span); k++) mask[k] = true
  return mask
}

/**
 * A stand-in for a model that has learned from context: fill each hidden frame
 * by blending the nearest visible frames on its left and right, then label it.
 * A real encoder learns far better guesses, but the trend is the same:
 * the wider the gap, the harder the guess.
 */
export function guessFromContext(spec: Pick<SpectrogramData, 'data' | 'nFrames'>, mask: boolean[], label: (f: ArrayLike<number>) => number) {
  const n = spec.nFrames
  return mask.map((hidden, t) => {
    if (!hidden) return null
    let l = t - 1
    while (l >= 0 && mask[l]) l--
    let r = t + 1
    while (r < n && mask[r]) r++
    const left = l >= 0 ? spec.data[l] : null
    const right = r < n ? spec.data[r] : null
    if (!left && !right) return 0
    const w = left && right ? (t - l) / (r - l) : left ? 0 : 1
    const a = left ?? right!
    const b = right ?? left!
    return label(Array.from(a, (v, j) => v * (1 - w) + b[j] * w))
  })
}

/** Stack every `k` neighbouring frames into one longer frame, 100 → 25 frames a second for k = 4. */
export function stackFrames(spec: SpectrogramData, k = 4) {
  const data: Float32Array[] = []
  for (let t = 0; t + k <= spec.nFrames; t += k) {
    const out = new Float32Array(spec.nBins * k)
    for (let i = 0; i < k; i++) out.set(spec.data[t + i], i * spec.nBins)
    data.push(out)
  }
  return { data, nFrames: data.length }
}
