import { describe, expect, it } from 'vitest'
import { argmax, binFrequency, spectrum } from './dsp'
import { chirp, concat, fade, mix, noise, normalize, notes, sine, vowel, VOWEL_FORMANTS } from './synth'

const SR = 16000

describe('synth', () => {
  it('sine has the right length, peak and zero start', () => {
    const x = sine({ freq: 440, duration: 0.5, sampleRate: SR, amp: 0.5 })
    expect(x.length).toBe(8000)
    expect(x[0]).toBe(0)
    expect(Math.max(...x)).toBeCloseTo(0.5, 2)
  })

  it('a quarter period of a 1 Hz sine at 4 Hz sampling reaches the top', () => {
    const x = sine({ freq: 1, duration: 1, sampleRate: 4, amp: 1 })
    expect([...x].map(v => Math.round(v))).toEqual([0, 1, 0, -1])
  })

  it('noise is repeatable with the same seed and stays in range', () => {
    const a = noise({ duration: 0.1, seed: 7 })
    const b = noise({ duration: 0.1, seed: 7 })
    const c = noise({ duration: 0.1, seed: 8 })
    expect(a).toEqual(b)
    expect(a).not.toEqual(c)
    expect(Math.max(...a.map(Math.abs))).toBeLessThanOrEqual(0.3)
  })

  it('exponential chirp ends near f1', () => {
    const x = chirp({ f0: 200, f1: 3200, duration: 1, sampleRate: SR, method: 'exponential' })
    const tail = x.slice(x.length - 1024)
    const f = binFrequency(argmax(spectrum(tail, { nFft: 1024 })), SR, 1024)
    expect(f).toBeGreaterThan(2800)
    expect(f).toBeLessThan(3300)
  })

  it('vowel /a/ has its strongest harmonic near the first or second formant', () => {
    const x = vowel({ vowel: 'a', f0: 100, duration: 0.25 })
    const f = binFrequency(argmax(spectrum(x.slice(0, 2048), { nFft: 2048 })), SR, 2048)
    const [f1, f2] = VOWEL_FORMANTS.a
    expect(Math.min(Math.abs(f - f1), Math.abs(f - f2))).toBeLessThan(120)
    expect(Math.max(...x.map(Math.abs))).toBeCloseTo(0.8, 3)
  })

  it('concat, mix, fade and normalize keep shapes', () => {
    const a = new Float32Array([1, 1, 1, 1])
    const b = new Float32Array([2, 2])
    expect([...concat([a, b])]).toEqual([1, 1, 1, 1, 2, 2])
    expect([...mix(a, b)]).toEqual([3, 3, 1, 1])
    expect([...fade(a, 4, 0.5)]).toEqual([0, 0.5, 0.5, 0])
    expect(Math.max(...normalize(b, 0.5))).toBe(0.5)
  })

  it('notes plays each pitch in turn', () => {
    const x = notes([{ freq: 440, duration: 0.25 }, { freq: 880, duration: 0.25 }], SR)
    expect(x.length).toBe(8000)
    const first = binFrequency(argmax(spectrum(x.slice(1000, 3048), { nFft: 2048 })), SR, 2048)
    const second = binFrequency(argmax(spectrum(x.slice(5000, 7048), { nFft: 2048 })), SR, 2048)
    expect(Math.abs(first - 440)).toBeLessThan(10)
    expect(Math.abs(second - 880)).toBeLessThan(10)
  })
})
