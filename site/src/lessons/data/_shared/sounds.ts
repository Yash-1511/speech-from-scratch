import { concat, fade, mix, noise, normalize, seededRandom, vowel, type Vowel } from '../../../ui'

export const SR = 16000
const VOWELS: Vowel[] = ['a', 'e', 'i', 'o', 'u']

/**
 * Speech-like sound: one synthetic vowel per syllable, short gaps between words.
 * Same seed, same sound. Used where a lesson needs "a recording" but no real voice.
 */
export function babble(words: number, seed: number) {
  const rand = seededRandom(seed)
  const parts: Float32Array[] = [new Float32Array(Math.round(0.15 * SR))]
  for (let w = 0; w < words; w++) {
    const syllables = 1 + Math.floor(rand() * 3)
    for (let s = 0; s < syllables; s++) {
      const v = VOWELS[Math.floor(rand() * VOWELS.length)]
      parts.push(fade(vowel({ vowel: v, f0: 105 + rand() * 40, duration: 0.12 + rand() * 0.16 }), SR, 0.015))
    }
    parts.push(new Float32Array(Math.round((0.06 + rand() * 0.14) * SR)))
  }
  parts.push(new Float32Array(Math.round(0.15 * SR)))
  const voice = concat(parts)
  return normalize(mix(voice, noise({ duration: voice.length / SR, amp: 0.015, seed: seed + 100 })), 0.85)
}
