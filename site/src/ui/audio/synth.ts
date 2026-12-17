/**
 * Synthetic test sounds. Every function returns mono samples in [-1, 1] as a
 * Float32Array, so the result can go straight into the DSP helpers, a
 * <Waveform> or `playSamples`.
 */

export const DEFAULT_SAMPLE_RATE = 16000

function sampleCount(duration: number, sampleRate: number) {
  return Math.max(0, Math.round(duration * sampleRate))
}

export interface SineOptions {
  freq: number
  duration: number
  sampleRate?: number
  amp?: number
  /** Starting phase in radians. */
  phase?: number
}

/** A pure tone: amp * sin(2π f t + phase). */
export function sine({ freq, duration, sampleRate = DEFAULT_SAMPLE_RATE, amp = 0.8, phase = 0 }: SineOptions) {
  const out = new Float32Array(sampleCount(duration, sampleRate))
  const w = (2 * Math.PI * freq) / sampleRate
  for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin(w * i + phase)
  return out
}

export interface SinePart {
  freq: number
  amp: number
  phase?: number
}

/** Several sine waves added together. Amplitudes are used as given, so keep their sum at or below 1. */
export function sumOfSines(partials: SinePart[], duration: number, sampleRate = DEFAULT_SAMPLE_RATE) {
  const out = new Float32Array(sampleCount(duration, sampleRate))
  for (const p of partials) {
    const w = (2 * Math.PI * p.freq) / sampleRate
    const phase = p.phase ?? 0
    for (let i = 0; i < out.length; i++) out[i] += p.amp * Math.sin(w * i + phase)
  }
  return out
}

export interface ChirpOptions {
  f0: number
  f1: number
  duration: number
  sampleRate?: number
  amp?: number
  /** 'linear' sweeps Hz evenly; 'exponential' sweeps octaves evenly, which sounds even to the ear. */
  method?: 'linear' | 'exponential'
}

/** A tone whose pitch slides from f0 to f1 over the duration. */
export function chirp({ f0, f1, duration, sampleRate = DEFAULT_SAMPLE_RATE, amp = 0.8, method = 'linear' }: ChirpOptions) {
  const out = new Float32Array(sampleCount(duration, sampleRate))
  const T = duration
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate
    let phase: number
    if (method === 'exponential') {
      const k = Math.pow(f1 / f0, 1 / T)
      phase = (2 * Math.PI * f0 * (Math.pow(k, t) - 1)) / Math.log(k)
    } else {
      phase = 2 * Math.PI * (f0 * t + ((f1 - f0) / (2 * T)) * t * t)
    }
    out[i] = amp * Math.sin(phase)
  }
  return out
}

/** A small seeded random generator (mulberry32), so "random" figures look the same on every load. */
export function seededRandom(seed = 1) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface NoiseOptions {
  duration: number
  sampleRate?: number
  amp?: number
  seed?: number
}

/** White noise, uniform in [-amp, amp]. Seeded, so it is the same every time. */
export function noise({ duration, sampleRate = DEFAULT_SAMPLE_RATE, amp = 0.3, seed = 1 }: NoiseOptions) {
  const rand = seededRandom(seed)
  const out = new Float32Array(sampleCount(duration, sampleRate))
  for (let i = 0; i < out.length; i++) out[i] = amp * (2 * rand() - 1)
  return out
}

/** First three formant frequencies (Hz) of a few vowels, typical adult values. */
export const VOWEL_FORMANTS = {
  a: [730, 1090, 2440],
  i: [270, 2290, 3010],
  u: [300, 870, 2240],
  e: [530, 1840, 2480],
  o: [570, 840, 2410],
} as const

export type Vowel = keyof typeof VOWEL_FORMANTS

export interface VowelOptions {
  vowel?: Vowel
  /** Pitch of the voice in Hz. */
  f0?: number
  duration?: number
  sampleRate?: number
  amp?: number
}

/**
 * A short synthetic vowel: harmonics of f0 (the buzz of the vocal folds),
 * each weighted by how close it sits to a formant (the resonances of the
 * mouth). Fades in and out so it does not click.
 */
export function vowel({ vowel = 'a', f0 = 120, duration = 0.5, sampleRate = DEFAULT_SAMPLE_RATE, amp = 0.8 }: VowelOptions = {}) {
  const formants = VOWEL_FORMANTS[vowel]
  const bandwidth = 90
  const partials: SinePart[] = []
  for (let h = 1; h * f0 < Math.min(4000, sampleRate / 2); h++) {
    const f = h * f0
    let gain = 0
    formants.forEach((fc, k) => {
      const weight = 1 / (k + 1)
      gain += weight * Math.exp(-0.5 * ((f - fc) / bandwidth) ** 2)
    })
    // A 1/h floor: the source rolls off about 6 dB per octave.
    gain = gain + 0.04 / h
    partials.push({ freq: f, amp: gain })
  }
  const out = sumOfSines(partials, duration, sampleRate)
  return normalize(fade(out, sampleRate, 0.02), amp)
}

/** A run of notes, each a sine with a short fade so the joins do not click. */
export function notes(seq: { freq: number; duration: number }[], sampleRate = DEFAULT_SAMPLE_RATE, amp = 0.7) {
  return concat(seq.map(n => fade(n.freq > 0 ? sine({ freq: n.freq, duration: n.duration, sampleRate, amp }) : new Float32Array(sampleCount(n.duration, sampleRate)), sampleRate, 0.01)))
}

/** Join several signals end to end. */
export function concat(parts: Float32Array[]) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
  let offset = 0
  for (const p of parts) {
    out.set(p, offset)
    offset += p.length
  }
  return out
}

/** Add signals sample by sample. The result is as long as the longest input. */
export function mix(...parts: Float32Array[]) {
  const out = new Float32Array(Math.max(0, ...parts.map(p => p.length)))
  for (const p of parts) for (let i = 0; i < p.length; i++) out[i] += p[i]
  return out
}

/** Linear fade in and out over `seconds` at each end. Returns a new array. */
export function fade(x: Float32Array, sampleRate: number, seconds: number) {
  const out = Float32Array.from(x)
  const n = Math.min(Math.floor(seconds * sampleRate), Math.floor(out.length / 2))
  for (let i = 0; i < n; i++) {
    const g = i / n
    out[i] *= g
    out[out.length - 1 - i] *= g
  }
  return out
}

/** Scale so the loudest sample has absolute value `peak`. */
export function normalize(x: Float32Array, peak = 0.9) {
  let max = 0
  for (let i = 0; i < x.length; i++) max = Math.max(max, Math.abs(x[i]))
  if (max === 0) return Float32Array.from(x)
  const g = peak / max
  return x.map(v => v * g)
}

/**
 * The built-in "Hello, can you hear me?", for learners who have not recorded
 * their own. A rough synthetic voice: vowels for the voiced sounds, quiet
 * hums for l, n and m, and noise for h and k, with the pitch rising at the
 * end like a question. About 1.9 s.
 */
export function sampleHello(sampleRate = DEFAULT_SAMPLE_RATE) {
  const gap = (s: number) => new Float32Array(sampleCount(s, sampleRate))
  const v = (vw: Vowel, f0: number, duration: number, amp = 0.8) => vowel({ vowel: vw, f0, duration, sampleRate, amp })
  const breath = (duration: number, amp: number, seed: number) => fade(noise({ duration, sampleRate, amp, seed }), sampleRate, duration / 3)
  return normalize(
    concat([
      gap(0.1),
      breath(0.08, 0.12, 7), v('e', 150, 0.15), v('u', 142, 0.06, 0.45), v('o', 132, 0.24, 0.85),
      gap(0.14),
      breath(0.03, 0.3, 11), v('a', 148, 0.13), v('u', 145, 0.05, 0.35),
      v('i', 150, 0.05, 0.5), v('u', 156, 0.12, 0.7),
      breath(0.06, 0.1, 13), v('i', 168, 0.14), v('e', 172, 0.08, 0.6),
      v('u', 175, 0.06, 0.35), v('i', 195, 0.24, 0.75),
      gap(0.12),
    ]),
    0.85,
  )
}
