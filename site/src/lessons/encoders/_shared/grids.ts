import { range } from '../../../ui'
import type { Spectrogram } from '../../../ui/audio/dsp'
import type { Cell } from './charts'

/** A plain [time][feature] array scaled to 0..1 from a spectrogram. */
export function normalized(spec: Spectrogram): number[][] {
  const [lo, hi] = range(spec)
  return spec.data.map(col => Array.from(col, v => (hi > lo ? (v - lo) / (hi - lo) : 0)))
}

/**
 * One 3×3 convolution with stride 2 and padding 1 over [time][feature], the
 * shape sfs.models.Conv2dSubsampling uses. The kernel here is a plain average;
 * a trained model learns its own nine weights per channel. Output length is
 * floor((n + 2 - 3) / 2) + 1, as in sfs.models.subsampling.subsampled_lengths.
 */
export function strideConv(grid: number[][]): number[][] {
  const T = grid.length
  const F = grid[0]?.length ?? 0
  const outT = Math.floor((T - 1) / 2) + 1
  const outF = Math.floor((F - 1) / 2) + 1
  const out: number[][] = []
  for (let t = 0; t < outT; t++) {
    const row: number[] = []
    for (let f = 0; f < outF; f++) {
      let s = 0
      let n = 0
      for (let dt = -1; dt <= 1; dt++)
        for (let df = -1; df <= 1; df++) {
          const v = grid[2 * t + dt]?.[2 * f + df]
          if (v !== undefined) {
            s += v
            n++
          }
        }
      row.push(s / n)
    }
    out.push(row)
  }
  return out
}

/** Frame count after log2(factor) stride-2 convolutions, as in sfs. */
export function subsampledLength(n: number, factor: number) {
  for (let i = 0; i < Math.log2(factor); i++) n = Math.floor((n - 1) / 2) + 1
  return n
}

/** [time][feature] to CellGrid rows: one row per feature, highest feature on top. */
export function toCells(grid: number[][], tone?: (t: number, f: number) => Cell['tone'] | undefined): Cell[][] {
  const F = grid[0]?.length ?? 0
  const rows: Cell[][] = []
  for (let f = F - 1; f >= 0; f--) rows.push(grid.map((col, t) => ({ value: col[f], tone: tone?.(t, f) })))
  return rows
}

export const crop = (grid: number[][], t0: number, nT: number, f0 = 0, nF = grid[0]?.length ?? 0) =>
  grid.slice(t0, t0 + nT).map(col => col.slice(f0, f0 + nF))
