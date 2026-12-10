import { concat, fade, noise, normalize, sine, vowel, type Vowel } from '../../../ui'

export const SR = 16000

const silence = (s: number) => new Float32Array(Math.round(s * SR))

/** A hiss like "s": high noise, made by differencing white noise so the low end drops away. */
function hiss(duration: number, seed: number) {
  const n = noise({ duration, sampleRate: SR, amp: 0.5, seed })
  const out = new Float32Array(n.length)
  for (let i = 1; i < n.length; i++) out[i] = (n[i] - n[i - 1]) * 0.6
  return fade(out, SR, 0.01)
}

/** A short click like "t" or "k". */
const burst = (seed: number) => fade(noise({ duration: 0.025, sampleRate: SR, amp: 0.7, seed }), SR, 0.003)

export interface Syllable {
  label: string
  start: number
  end: number
}

/**
 * A made-up utterance that looks like speech in a spectrogram: hisses, clicks,
 * vowels with formants and a falling pitch, and pauses. About 2.4 seconds.
 */
export function utterance(): { samples: Float32Array; syllables: Syllable[] } {
  const parts: [string, Float32Array][] = [
    ['', silence(0.12)],
    ['s', hiss(0.12, 3)],
    ['a', fade(vowel({ vowel: 'a', f0: 140, duration: 0.26, sampleRate: SR }), SR, 0.02)],
    ['', silence(0.05)],
    ['t', burst(5)],
    ['i', fade(vowel({ vowel: 'i', f0: 132, duration: 0.22, sampleRate: SR }), SR, 0.02)],
    ['', silence(0.16)],
    ['k', burst(9)],
    ['o', fade(vowel({ vowel: 'o', f0: 126, duration: 0.24, sampleRate: SR }), SR, 0.02)],
    ['s', hiss(0.1, 11)],
    ['u', fade(vowel({ vowel: 'u', f0: 118, duration: 0.26, sampleRate: SR }), SR, 0.02)],
    ['', silence(0.08)],
    ['m', fade(sine({ freq: 115, duration: 0.12, sampleRate: SR, amp: 0.45 }), SR, 0.02)],
    ['e', fade(vowel({ vowel: 'e', f0: 112, duration: 0.28, sampleRate: SR }), SR, 0.03)],
    ['', silence(0.14)],
  ]
  const syllables: Syllable[] = []
  let t = 0
  for (const [label, s] of parts) {
    const d = s.length / SR
    if (label) syllables.push({ label, start: t, end: t + d })
    t += d
  }
  return { samples: normalize(concat(parts.map(p => p[1])), 0.85), syllables }
}

export const VOWELS: Vowel[] = ['a', 'i', 'u', 'e', 'o']
