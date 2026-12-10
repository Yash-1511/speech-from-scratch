import { concat, fade, noise, normalize, vowel } from '../../../ui'

export const SR = 16000

/** Noise with the low frequencies taken out, like the hiss of an "s". */
export function hiss(duration: number, seed = 3, amp = 0.5) {
  const x = noise({ duration, sampleRate: SR, amp: 1, seed })
  const y = new Float32Array(x.length)
  // Two first differences: each one tilts the spectrum up by 6 dB per octave.
  for (let i = 2; i < x.length; i++) y[i] = x[i] - 2 * x[i - 1] + x[i - 2]
  return normalize(fade(y, SR, 0.04), amp)
}

/** Silence, for gaps between sounds. */
export const silence = (duration: number) => new Float32Array(Math.round(duration * SR))

/**
 * A made-up word, "sah-ee": a hiss, then the vowel "a", then the vowel "i".
 * It has the parts a real word has: a noisy consonant and two voiced vowels.
 */
export function madeUpWord() {
  return concat([silence(0.08), hiss(0.2, 5, 0.35), silence(0.02), vowel({ vowel: 'a', f0: 140, duration: 0.32, amp: 0.85 }), vowel({ vowel: 'i', f0: 150, duration: 0.3, amp: 0.7 }), silence(0.08)])
}

/** Where each part of the made-up word sits, in seconds. */
export const WORD_PARTS = [
  { label: 's', start: 0.08, end: 0.28 },
  { label: 'a', start: 0.3, end: 0.62 },
  { label: 'i', start: 0.62, end: 0.92 },
]

/**
 * Turn samples taken at `fsIn` back into a smooth 16 kHz signal, the way a
 * sound card does: each output sample is a sum of sinc curves, one per input
 * sample. A Hann window keeps each sinc to `zeros` crossings on each side.
 */
export function reconstruct(x: Float32Array, fsIn: number, fsOut = SR, zeros = 12) {
  if (fsIn === fsOut) return Float32Array.from(x)
  const n = Math.floor((x.length * fsOut) / fsIn)
  const out = new Float32Array(n)
  for (let j = 0; j < n; j++) {
    const t = (j * fsIn) / fsOut
    const c = Math.floor(t)
    let s = 0
    for (let k = c - zeros + 1; k <= c + zeros; k++) {
      if (k < 0 || k >= x.length) continue
      const d = t - k
      const sinc = d === 0 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d)
      const w = 0.5 + 0.5 * Math.cos((Math.PI * d) / zeros)
      s += x[k] * sinc * w
    }
    out[j] = s
  }
  return out
}

/** Round every sample to the nearest of 2^bits evenly spaced levels between -1 and 1. */
export function quantize(x: Float32Array, bits: number) {
  const step = 2 / 2 ** bits
  return x.map(v => Math.max(-1, Math.min(1 - step, Math.round(v / step) * step)))
}

/** Signal-to-noise ratio in dB between a clean signal and a changed copy. */
export function snrDb(clean: Float32Array, changed: Float32Array) {
  let s = 0
  let e = 0
  for (let i = 0; i < clean.length; i++) {
    s += clean[i] * clean[i]
    e += (clean[i] - changed[i]) ** 2
  }
  return e === 0 ? Infinity : 10 * Math.log10(s / e)
}
