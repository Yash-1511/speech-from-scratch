import { logMel, seededRandom } from '../../../ui'
import type { SpectrogramData } from '../../../ui'

/** The same fields and defaults as sfs.data.SpecAugmentConfig. */
export interface SpecAugmentConfig {
  freqMasks: number
  freqWidth: number
  timeMasks: number
  /** Largest time mask as a fraction of the utterance length. */
  timeWidth: number
}

export const SFS_DEFAULTS: SpecAugmentConfig = { freqMasks: 2, freqWidth: 27, timeMasks: 10, timeWidth: 0.05 }

export interface Masks {
  freq: [number, number][]
  time: [number, number][]
}

/** Random mask positions, drawn the way sfs.data.spec_augment draws them. Seeded, so a seed gives the same masks every time. */
export function drawMasks(nFrames: number, nMels: number, cfg: SpecAugmentConfig, seed: number): Masks {
  const rand = seededRandom(seed)
  const randint = (high: number) => Math.floor(rand() * Math.max(high, 1))
  const freq: [number, number][] = []
  for (let i = 0; i < cfg.freqMasks; i++) {
    const w = randint(cfg.freqWidth + 1)
    freq.push([randint(nMels - w + 1), w])
  }
  const maxW = Math.floor(cfg.timeWidth * nFrames)
  const time: [number, number][] = []
  for (let i = 0; i < cfg.timeMasks; i++) {
    const w = randint(maxW + 1)
    time.push([randint(nFrames - w + 1), w])
  }
  return { freq, time }
}

/** Normalise each mel band to mean 0 and spread 1, as sfs does before SpecAugment, so a mask of 0 means "average". */
export function normalizedLogMel(samples: Float32Array, sampleRate: number): SpectrogramData {
  const mel = logMel(samples, sampleRate)
  const n = mel.nFrames
  const data = mel.data.map(col => Float32Array.from(col))
  for (let b = 0; b < mel.nBins; b++) {
    let mean = 0
    for (let t = 0; t < n; t++) mean += data[t][b]
    mean /= n
    let v = 0
    for (let t = 0; t < n; t++) v += (data[t][b] - mean) ** 2
    const sd = Math.sqrt(v / n) || 1
    for (let t = 0; t < n; t++) data[t][b] = (data[t][b] - mean) / sd
  }
  return { ...mel, data }
}

/** A copy of the features with the masked bands and spans set to 0. */
export function applyMasks(spec: SpectrogramData, masks: Masks): SpectrogramData {
  const data = spec.data.map(col => Float32Array.from(col))
  for (const [f0, w] of masks.freq) for (let t = 0; t < spec.nFrames; t++) data[t].fill(0, f0, f0 + w)
  for (const [t0, w] of masks.time) for (let t = t0; t < Math.min(spec.nFrames, t0 + w); t++) data[t].fill(0)
  return { ...spec, data }
}

/** Share of cells that a set of masks covers. */
export function maskedShare(nFrames: number, nMels: number, masks: Masks) {
  const rows = new Set<number>()
  for (const [f0, w] of masks.freq) for (let f = f0; f < f0 + w; f++) rows.add(f)
  const cols = new Set<number>()
  for (const [t0, w] of masks.time) for (let t = t0; t < Math.min(nFrames, t0 + w); t++) cols.add(t)
  const covered = rows.size * nFrames + cols.size * nMels - rows.size * cols.size
  return covered / (nFrames * nMels)
}

/** Mix in white noise at a signal-to-noise ratio, as sfs.data.add_noise does. */
export function addNoise(wave: Float32Array, snrDb: number, seed = 3) {
  const rand = seededRandom(seed)
  const noise = Float32Array.from(wave, () => {
    // Box-Muller: two uniform numbers make one normal one.
    const u = Math.max(1e-9, rand())
    const v = rand()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  })
  const power = (x: Float32Array) => x.reduce((s, v) => s + v * v, 0) / x.length
  const scale = Math.sqrt(Math.max(power(wave), 1e-10) / (Math.max(power(noise), 1e-10) * 10 ** (snrDb / 10)))
  return Float32Array.from(wave, (v, i) => v + scale * noise[i])
}

/** Play the clip `factor` times faster, like a tape: shorter and higher. Linear interpolation, as a stand-in for sfs.audio.resample. */
export function speedPerturb(wave: Float32Array, factor: number) {
  if (factor === 1) return wave
  const out = new Float32Array(Math.floor(wave.length / factor))
  for (let i = 0; i < out.length; i++) {
    const x = i * factor
    const j = Math.floor(x)
    const f = x - j
    out[i] = (wave[j] ?? 0) * (1 - f) + (wave[j + 1] ?? 0) * f
  }
  return out
}

/** The features shrunk to a small grid for an iso tile: [time][frequency], 0..1 over ±2.5 σ. */
export function tileData(spec: SpectrogramData, cols = 28, rows = 14): number[][] {
  return Array.from({ length: cols }, (_, c) => {
    const t = Math.min(spec.nFrames - 1, Math.floor(((c + 0.5) * spec.nFrames) / cols))
    return Array.from({ length: rows }, (_, r) => {
      const b = Math.min(spec.nBins - 1, Math.floor(((r + 0.5) * spec.nBins) / rows))
      return Math.max(0, Math.min(1, (spec.data[t][b] + 2.5) / 5))
    })
  })
}
