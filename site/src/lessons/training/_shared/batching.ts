import { seededRandom } from '../../../ui'

/** Clip lengths in seconds, skewed toward short clips like a real corpus. */
export function clipPool(n: number, seed: number) {
  const rand = seededRandom(seed)
  return Array.from({ length: n }, () => Math.round((1 + 19 * rand() ** 1.6) * 2) / 2)
}

export type Strategy = 'random' | 'sorted' | 'bucket'

function shuffle<T>(xs: T[], rand: () => number) {
  const out = [...xs]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Group clip indexes into batches.
 * - random: shuffle, then cut every `size` clips.
 * - sorted: sort by length, then cut. Same order every epoch.
 * - bucket: what sfs.data.LengthBucketSampler does: sort by length with ±10%
 *   noise, cut, then shuffle the order of the batches.
 * With `seconds`, a batch closes when adding the next clip would pass that many seconds.
 */
export function makeBatches(durations: number[], strategy: Strategy, { size, seconds, epoch = 0 }: { size?: number; seconds?: number; epoch?: number }) {
  const rand = seededRandom(100 + epoch)
  const idx = durations.map((_, i) => i)
  let order: number[]
  if (strategy === 'random') order = shuffle(idx, rand)
  else if (strategy === 'sorted') order = [...idx].sort((a, b) => durations[a] - durations[b])
  else {
    const key = durations.map(d => d * (1 + (rand() * 2 - 1) * 0.1))
    order = [...idx].sort((a, b) => key[a] - key[b])
  }
  const batches: number[][] = []
  let cur: number[] = []
  let secs = 0
  for (const i of order) {
    const fullBySize = size !== undefined && cur.length >= size
    const fullByTime = seconds !== undefined && cur.length > 0 && secs + durations[i] > seconds
    if (fullBySize || fullByTime) {
      batches.push(cur)
      cur = []
      secs = 0
    }
    cur.push(i)
    secs += durations[i]
  }
  if (cur.length) batches.push(cur)
  return strategy === 'bucket' ? shuffle(batches, rand) : batches
}

/** Share of all batch cells that are padding, as sfs.data.padding_fraction. */
export function paddingFraction(batches: number[][], durations: number[]) {
  let padded = 0
  let real = 0
  for (const b of batches) {
    const longest = Math.max(...b.map(i => durations[i]))
    padded += longest * b.length
    real += b.reduce((s, i) => s + durations[i], 0)
  }
  return padded ? 1 - real / padded : 0
}

/** Seconds of compute the model spends, padding included. */
export function paddedSeconds(batches: number[][], durations: number[]) {
  return batches.reduce((s, b) => s + Math.max(...b.map(i => durations[i])) * b.length, 0)
}
