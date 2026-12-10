import { MEASURED } from './measured'

export const WEIGHTS: readonly number[] = MEASURED.weights
export const MAX_ABS = Math.max(...WEIGHTS.map(Math.abs))

/** Same arithmetic as sfs.export.quantize_weights: symmetric, one scale for the whole matrix. */
export function quantize(w: readonly number[], bits: number) {
  const levels = 2 ** (bits - 1) - 1
  const scale = Math.max(...w.map(Math.abs)) / levels
  const q = w.map(v => Math.max(-levels - 1, Math.min(levels, Math.round(v / scale))))
  return { q, scale, levels }
}

export function meanAbsError(w: readonly number[], bits: number) {
  const { q, scale } = quantize(w, bits)
  return w.reduce((s, v, i) => s + Math.abs(v - q[i] * scale), 0) / w.length
}

/** Counts of `values` in `n` equal bins over [-lim, lim], as [binCentre, count] pairs. */
export function histogram(values: readonly number[], lim: number, n: number): [number, number][] {
  const counts = new Array(n).fill(0)
  const width = (2 * lim) / n
  for (const v of values) counts[Math.min(n - 1, Math.max(0, Math.floor((v + lim) / width)))] += 1
  return counts.map((c, i) => [-lim + (i + 0.5) * width, c])
}

/** How many weights land on each integer level, as [value, count] pairs (only levels that are used). */
export function levelCounts(w: readonly number[], bits: number): [number, number][] {
  const { q, scale } = quantize(w, bits)
  const counts = new Map<number, number>()
  for (const k of q) counts.set(k, (counts.get(k) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([k, c]) => [k * scale, c])
}

/** The 32 bits of a float32: sign, 8 exponent bits, 23 fraction bits. */
export function float32Bits(v: number): string {
  const view = new DataView(new ArrayBuffer(4))
  view.setFloat32(0, v)
  return view.getUint32(0).toString(2).padStart(32, '0')
}

/** Two's-complement bits of a small integer. */
export function intBits(v: number, bits: number): string {
  return ((v + 2 ** bits) % 2 ** bits).toString(2).padStart(bits, '0')
}

export const variant = <T extends { name: string }>(rows: readonly T[], name: string) => rows.find(r => r.name === name)!
