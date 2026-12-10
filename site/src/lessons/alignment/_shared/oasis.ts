import { concat, logMel, noise, normalize, vowel, type Vowel } from '../../../ui'
import { BLANK } from './ctc'

export const SR = 16000
/** Encoder frames are 40 ms: four 10 ms feature frames, as after 4× subsampling. */
export const POOL = 4
export const FRAME_MS = 40

interface Part {
  letter: string
  frames: number
  kind: Vowel | 's' | 'silence'
}

/** "oasis": every letter is a sound we can make: three vowels and two hisses. */
export const PARTS: Part[] = [
  { letter: BLANK, frames: 3, kind: 'silence' },
  { letter: 'o', frames: 5, kind: 'o' },
  { letter: 'a', frames: 6, kind: 'a' },
  { letter: 's', frames: 4, kind: 's' },
  { letter: 'i', frames: 4, kind: 'i' },
  { letter: 's', frames: 6, kind: 's' },
  { letter: BLANK, frames: 3, kind: 'silence' },
]

export const WORD = ['o', 'a', 's', 'i', 's']

/** The letter really spoken in each 40 ms frame, silence as the blank. We know it because we built the sound. */
export const TRUTH = PARTS.flatMap(p => Array.from({ length: p.frames }, () => p.letter))
export const N_FRAMES = TRUTH.length

/** For each letter of WORD, the frames it covers: [start, end] inclusive. */
export const LETTER_SPANS: [number, number][] = (() => {
  const spans: [number, number][] = []
  let t = 0
  for (const p of PARTS) {
    if (p.letter !== BLANK) spans.push([t, t + p.frames - 1])
    t += p.frames
  }
  return spans
})()

export function oasisSound() {
  const pieces = PARTS.map((p, k) => {
    const seconds = (p.frames * FRAME_MS) / 1000
    if (p.kind === 'silence') return noise({ duration: seconds, amp: 0.003, seed: 40 + k })
    if (p.kind === 's') return noise({ duration: seconds, amp: 0.2, seed: 50 + k })
    return vowel({ vowel: p.kind, f0: 130 - 4 * k, duration: seconds, amp: 0.7 })
  })
  return normalize(concat(pieces), 0.9)
}

/** Log-mel features averaged into 40 ms frames: `[frames][80]`. */
export function encoderFrames(samples: Float32Array) {
  const mel = logMel(samples, SR)
  const out: number[][] = []
  for (let t = 0; t < N_FRAMES; t++) {
    const v = new Array<number>(mel.nBins).fill(0)
    for (let k = 0; k < POOL; k++) {
      const col = mel.data[Math.min(mel.nFrames - 1, t * POOL + k)]
      col.forEach((x, b) => (v[b] += x / POOL))
    }
    out.push(v)
  }
  return out
}
