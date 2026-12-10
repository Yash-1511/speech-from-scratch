import { describe, expect, it } from 'vitest'
import {
  applyFilterbank,
  argmax,
  binFrequency,
  fft,
  frameCount,
  hzToMel,
  logMel,
  melCenters,
  melFilterbank,
  melToHz,
  spectrum,
  stft,
  toDb,
} from './dsp'
import { chirp, noise, sine, sumOfSines, vowel } from './synth'

const SR = 16000

describe('fft', () => {
  it('turns an impulse into a flat spectrum', () => {
    const re = new Float64Array(8)
    const im = new Float64Array(8)
    re[0] = 1
    fft(re, im)
    for (let k = 0; k < 8; k++) {
      expect(re[k]).toBeCloseTo(1)
      expect(im[k]).toBeCloseTo(0)
    }
  })

  it('puts a cosine at its bin with height N/2', () => {
    const n = 64
    const re = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * 5 * i) / n))
    const im = new Float64Array(n)
    fft(re, im)
    expect(Math.hypot(re[5], im[5])).toBeCloseTo(n / 2)
    expect(Math.hypot(re[6], im[6])).toBeCloseTo(0)
  })

  it('rejects lengths that are not powers of two', () => {
    expect(() => fft(new Float64Array(6), new Float64Array(6))).toThrow()
  })
})

describe('spectrum', () => {
  it('a pure sine peaks at its bin', () => {
    // 1000 Hz at 16 kHz with nFft 512 lands exactly on bin 32.
    const x = sine({ freq: 1000, duration: 512 / SR, sampleRate: SR })
    const mag = spectrum(x, { nFft: 512 })
    expect(mag.length).toBe(257)
    expect(argmax(mag)).toBe(32)
    expect(binFrequency(32, SR, 512)).toBe(1000)
  })

  it('finds both tones in a sum of sines', () => {
    const x = sumOfSines([{ freq: 500, amp: 0.5 }, { freq: 2000, amp: 0.3 }], 1024 / SR, SR)
    const mag = spectrum(x, { nFft: 1024 })
    const peaks = [...mag].map((v, k) => ({ v, k })).sort((a, b) => b.v - a.v)
    const top = new Set(peaks.slice(0, 6).map(p => Math.round(binFrequency(p.k, SR, 1024) / 100) * 100))
    expect(top.has(500)).toBe(true)
    expect(top.has(2000)).toBe(true)
  })
})

describe('stft', () => {
  it('counts frames the way torch does', () => {
    expect(frameCount(16000, { nFft: 400, hop: 160 })).toBe(98)
    expect(frameCount(16000, { nFft: 512, winLength: 400, hop: 160, center: true })).toBe(101)
    expect(frameCount(100, { nFft: 400 })).toBe(0)
  })

  it('tracks a chirp upward over time', () => {
    const x = chirp({ f0: 300, f1: 3000, duration: 1, sampleRate: SR })
    const s = stft(x, SR, { nFft: 512, hop: 256 })
    const first = binFrequency(argmax(s.data[2]), SR, 512)
    const last = binFrequency(argmax(s.data[s.nFrames - 3]), SR, 512)
    expect(first).toBeLessThan(600)
    expect(last).toBeGreaterThan(2600)
  })

  it('keeps the shape it reports', () => {
    const s = stft(noise({ duration: 0.5, sampleRate: SR }), SR, { nFft: 256, hop: 128 })
    expect(s.data.length).toBe(s.nFrames)
    expect(s.data[0].length).toBe(s.nBins)
    expect(s.nBins).toBe(129)
  })
})

describe('mel', () => {
  it('HTK maps 1000 Hz to about 1000 mel', () => {
    expect(hzToMel(1000, true)).toBeCloseTo(1000, 0)
    expect(melToHz(hzToMel(4321, true), true)).toBeCloseTo(4321, 6)
  })

  it('Slaney is linear below 1 kHz and round-trips above', () => {
    expect(hzToMel(1000)).toBeCloseTo(15)
    expect(hzToMel(500)).toBeCloseTo(7.5)
    expect(melToHz(hzToMel(4321))).toBeCloseTo(4321, 6)
  })

  it('filterbank rows are triangles that sum to 1 between the first and last centre', () => {
    const nFft = 512
    const fb = melFilterbank({ sampleRate: SR, nFft, nMels: 40, norm: null })
    expect(fb.length).toBe(40)
    expect(fb[0].length).toBe(257)
    const centers = melCenters({ sampleRate: SR, nMels: 40 })
    for (let k = 0; k < 257; k++) {
      const f = binFrequency(k, SR, nFft)
      const sum = fb.reduce((s, row) => s + row[k], 0)
      if (f >= centers[0] && f <= centers[39]) expect(sum).toBeCloseTo(1, 5)
      for (const row of fb) expect(row[k]).toBeGreaterThanOrEqual(0)
    }
  })

  it('every filter covers at least one bin with the usual 80-band setup', () => {
    const fb = melFilterbank({ sampleRate: SR, nFft: 512, nMels: 80 })
    for (const row of fb) expect(Math.max(...row)).toBeGreaterThan(0)
  })

  it('slaney norm gives every filter the same area in Hz', () => {
    const fb = melFilterbank({ sampleRate: SR, nFft: 4096, nMels: 20, norm: 'slaney' })
    const binHz = SR / 4096
    for (const row of fb) expect(row.reduce((s, v) => s + v, 0) * binHz).toBeCloseTo(1, 1)
  })

  it('a 1 kHz tone lights the mel band whose centre is nearest 1 kHz', () => {
    const x = sine({ freq: 1000, duration: 0.2, sampleRate: SR })
    const spec = stft(x, SR, { nFft: 512, winLength: 400, hop: 160 })
    const mel = applyFilterbank(spec, melFilterbank({ sampleRate: SR, nFft: 512, nMels: 80, norm: null }))
    const centers = melCenters({ sampleRate: SR, nMels: 80 })
    const band = argmax(mel.data[5])
    expect(Math.abs(centers[band] - 1000)).toBeLessThan(80)
  })
})

describe('logMel', () => {
  it('gives 100 frames per second and 80 bands at 16 kHz', () => {
    const lm = logMel(vowel({ duration: 1 }), SR)
    expect(lm.nFrames).toBe(101)
    expect(lm.nBins).toBe(80)
    for (const col of lm.data) for (const v of col) expect(Number.isFinite(v)).toBe(true)
  })

  it('floors silence instead of returning -Infinity', () => {
    const lm = logMel(new Float32Array(1600), SR)
    expect(lm.data[0][0]).toBeCloseTo(Math.log(1e-6))
  })
})

describe('toDb', () => {
  it('puts the loudest cell at 0 dB and clips at topDb', () => {
    const s = stft(sine({ freq: 440, duration: 0.25, sampleRate: SR }), SR, { nFft: 512, hop: 256 })
    const db = toDb(s, { topDb: 60 })
    let max = -Infinity
    let min = Infinity
    for (const col of db.data) for (const v of col) {
      max = Math.max(max, v)
      min = Math.min(min, v)
    }
    expect(max).toBeCloseTo(0)
    expect(min).toBeCloseTo(-60)
  })
})
