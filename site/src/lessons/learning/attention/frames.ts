import { concat, logMel, noise, normalize, vowel, type Vowel } from '../../../ui'

export const SR = 16000
/** Encoder frames here are 40 ms: four 10 ms feature frames averaged, as after 4× subsampling. */
export const POOL = 4

const PARTS: { label: string; frames: number; kind: Vowel | 's' | 'silence' }[] = [
  { label: '·', frames: 2, kind: 'silence' },
  { label: 'a', frames: 5, kind: 'a' },
  { label: 'i', frames: 4, kind: 'i' },
  { label: 's', frames: 3, kind: 's' },
  { label: 'a', frames: 5, kind: 'a' },
  { label: 'u', frames: 3, kind: 'u' },
  { label: '·', frames: 2, kind: 'silence' },
]

/** A short made-up utterance, "a i s a u", with a little silence at each end. */
export function utterance() {
  const pieces = PARTS.map((p, k) => {
    const seconds = (p.frames * POOL) / 100
    if (p.kind === 'silence') return noise({ duration: seconds, amp: 0.003, seed: 20 + k })
    if (p.kind === 's') return noise({ duration: seconds, amp: 0.18, seed: 30 + k })
    return vowel({ vowel: p.kind, f0: 120 + 6 * k, duration: seconds, amp: 0.7 })
  })
  return normalize(concat(pieces), 0.9)
}

export const FRAME_LABELS = PARTS.flatMap(p => Array.from({ length: p.frames }, () => p.label))

/** Log-mel features averaged into 40 ms frames: `[frames][80]`. */
export function encoderFrames(samples: Float32Array) {
  const mel = logMel(samples, SR)
  const n = Math.floor(mel.nFrames / POOL)
  const out: number[][] = []
  for (let t = 0; t < n; t++) {
    const v = new Array(mel.nBins).fill(0)
    for (let k = 0; k < POOL; k++) mel.data[t * POOL + k].forEach((x, b) => (v[b] += x / POOL))
    out.push(v)
  }
  return out.slice(0, FRAME_LABELS.length)
}

/** Centre each band over the utterance and scale each frame to length 1, so a dot product is a similarity. */
export function unitFeatures(frames: number[][]) {
  const nb = frames[0].length
  const mean = new Array(nb).fill(0)
  for (const f of frames) f.forEach((x, b) => (mean[b] += x / frames.length))
  return frames.map(f => {
    const c = f.map((x, b) => x - mean[b])
    const len = Math.hypot(...c) || 1
    return c.map(x => x / len)
  })
}

export const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0)

export function softmax(xs: number[]) {
  const m = Math.max(...xs)
  const e = xs.map(x => Math.exp(x - m))
  const s = e.reduce((a, b) => a + b, 0)
  return e.map(x => x / s)
}

export type Head = 'sound' | 'near' | 'previous'

/** Raw scores of one head: how much query frame i wants to look at key frame j. */
export function scores(head: Head, feats: number[][], sharpness: number) {
  const T = feats.length
  return Array.from({ length: T }, (_, i) =>
    Array.from({ length: T }, (_, j) => {
      if (head === 'sound') return sharpness * dot(feats[i], feats[j])
      if (head === 'near') return -((i - j) ** 2) / 2
      return j === i - 1 || (i === 0 && j === 0) ? 5 : 0
    }),
  )
}

export const weightsOf = (s: number[][]) => s.map(softmax)

/** Each output frame is the weighted average of every frame's features. */
export function mixFeatures(weights: number[][], values: number[][]) {
  return weights.map(row => values[0].map((_, b) => row.reduce((acc, w, j) => acc + w * values[j][b], 0)))
}
