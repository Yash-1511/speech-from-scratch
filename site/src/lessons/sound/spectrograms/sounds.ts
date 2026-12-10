import { chirp, concat, fade, mix, noise, normalize, sumOfSines, vowel } from '../../../ui'

export const SR = 16000

/** A note with two quieter overtones, so it looks like an instrument and not a pure tone. */
function note(freq: number, duration: number) {
  return fade(sumOfSines([{ freq, amp: 0.5 }, { freq: 2 * freq, amp: 0.2 }, { freq: 3 * freq, amp: 0.08 }], duration, SR), SR, 0.015)
}

export const NOTES = [
  { name: 'C4', freq: 262 },
  { name: 'E4', freq: 330 },
  { name: 'G4', freq: 392 },
] as const

/** Three notes, then a two-note chord. 1.95 seconds. */
export function melody() {
  const chord = fade(mix(note(523, 0.6), note(659, 0.6)), SR, 0.015)
  return normalize(concat([...NOTES.map(n => note(n.freq, 0.45)), chord]), 0.85)
}

/** Note boundaries in seconds, for labelling the picture. */
export const MELODY_PARTS = [
  { label: 'C4', start: 0, end: 0.45 },
  { label: 'E4', start: 0.45, end: 0.9 },
  { label: 'G4', start: 0.9, end: 1.35 },
  { label: 'C5 + E5', start: 1.35, end: 1.95 },
]

/** The melody with three short taps on top: sharp in time, so they show the window-length trade-off. */
export function melodyWithTaps() {
  const out = melody()
  for (const t of [0.3, 0.75, 1.6]) {
    const tap = fade(noise({ duration: 0.006, sampleRate: SR, amp: 0.9, seed: Math.round(t * 100) }), SR, 0.001)
    out.set(tap.map((v, i) => v + out[Math.round(t * SR) + i]), Math.round(t * SR))
  }
  return out
}

export const SAMPLES = [
  { id: 'melody', label: 'Notes', make: melody },
  { id: 'vowels', label: 'Vowels a-i-u', make: () => concat([vowel({ vowel: 'a', f0: 130, duration: 0.5 }), vowel({ vowel: 'i', f0: 130, duration: 0.5 }), vowel({ vowel: 'u', f0: 130, duration: 0.5 })]) },
  { id: 'whistle', label: 'Rising whistle', make: () => fade(chirp({ f0: 300, f1: 4000, duration: 1.5, sampleRate: SR, method: 'exponential', amp: 0.7 }), SR, 0.02) },
  { id: 'noise', label: 'Hiss', make: () => fade(noise({ duration: 1.2, sampleRate: SR, amp: 0.5 }), SR, 0.05) },
]
