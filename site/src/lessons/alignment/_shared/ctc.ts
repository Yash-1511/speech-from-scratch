/**
 * CTC in plain TypeScript, matching `sfs.ctc` line for line where it can:
 * collapse, the forward (alpha) lattice, the best path, greedy decoding and
 * prefix beam search with an optional language model. Probabilities are
 * `probs[t][v]`, one row per frame, one column per symbol, symbol 0 the blank.
 */

export const BLANK = '∅'
export const NEG_INF = -Infinity

export function logAdd(...xs: number[]) {
  const m = Math.max(...xs)
  if (m === NEG_INF) return NEG_INF
  return m + Math.log(xs.reduce((s, x) => s + Math.exp(x - m), 0))
}

/** Merge repeated symbols, then remove blanks: `c c ∅ a a ∅ t` → `c a t`. */
export function collapse(path: string[]) {
  const out: string[] = []
  let prev: string | null = null
  for (const s of path) {
    if (s !== prev && s !== BLANK) out.push(s)
    prev = s
  }
  return out
}

/** The first half of collapse: runs of the same symbol become one. */
export function mergeRepeats(path: string[]) {
  return path.filter((s, i) => i === 0 || s !== path[i - 1])
}

/** `c a t` → `∅ c ∅ a ∅ t ∅`. */
export function extendWithBlanks(target: string[]) {
  const ext = [BLANK]
  for (const y of target) ext.push(y, BLANK)
  return ext
}

/** May state s be reached from s - 2 by skipping a blank? Only between two different letters. */
const canSkip = (ext: string[], s: number) => s >= 2 && ext[s] !== BLANK && ext[s] !== ext[s - 2]

/** The forward lattice: `alpha[t][s]` is the log-probability of every partial path through frame t ending in state s. */
export function ctcAlpha(probs: number[][], vocab: string[], target: string[]) {
  const ext = extendWithBlanks(target)
  const T = probs.length
  const S = ext.length
  const col = ext.map(sym => vocab.indexOf(sym))
  const alpha = Array.from({ length: T }, () => new Array<number>(S).fill(NEG_INF))
  alpha[0][0] = Math.log(probs[0][col[0]])
  if (S > 1) alpha[0][1] = Math.log(probs[0][col[1]])
  for (let t = 1; t < T; t++)
    for (let s = 0; s < S; s++) {
      const ways = [alpha[t - 1][s]]
      if (s >= 1) ways.push(alpha[t - 1][s - 1])
      if (canSkip(ext, s)) ways.push(alpha[t - 1][s - 2])
      alpha[t][s] = logAdd(...ways) + Math.log(probs[t][col[s]])
    }
  return { alpha, ext }
}

/** log P(target | audio): valid paths end on the last letter or the final blank. */
export function ctcLogLikelihood(probs: number[][], vocab: string[], target: string[]) {
  const { alpha } = ctcAlpha(probs, vocab, target)
  const last = alpha[alpha.length - 1]
  return target.length === 0 ? last[last.length - 1] : logAdd(last[last.length - 1], last[last.length - 2])
}

/** The single most likely path that collapses to `target`: the lattice with max instead of sum, plus back-pointers. */
export function viterbi(probs: number[][], vocab: string[], target: string[]) {
  const ext = extendWithBlanks(target)
  const T = probs.length
  const S = ext.length
  const col = ext.map(sym => vocab.indexOf(sym))
  const score = Array.from({ length: T }, () => new Array<number>(S).fill(NEG_INF))
  const back = Array.from({ length: T }, () => new Array<number>(S).fill(0))
  score[0][0] = Math.log(probs[0][col[0]])
  if (S > 1) score[0][1] = Math.log(probs[0][col[1]])
  for (let t = 1; t < T; t++)
    for (let s = 0; s < S; s++) {
      let best = score[t - 1][s]
      let arg = s
      if (s >= 1 && score[t - 1][s - 1] > best) [best, arg] = [score[t - 1][s - 1], s - 1]
      if (canSkip(ext, s) && score[t - 1][s - 2] > best) [best, arg] = [score[t - 1][s - 2], s - 2]
      score[t][s] = best + Math.log(probs[t][col[s]])
      back[t][s] = arg
    }
  let s = S === 1 || score[T - 1][S - 1] >= score[T - 1][S - 2] ? S - 1 : S - 2
  const logProb = score[T - 1][s]
  const states = [s]
  for (let t = T - 1; t > 0; t--) {
    s = back[t][s]
    states.push(s)
  }
  states.reverse()
  return { states, path: states.map(k => ext[k]), logProb, ext }
}

export function argmaxRow(row: number[]) {
  let best = 0
  for (let i = 1; i < row.length; i++) if (row[i] > row[best]) best = i
  return best
}

/** Best symbol per frame, then collapse. */
export function greedy(probs: number[][], vocab: string[]) {
  const path = probs.map(row => vocab[argmaxRow(row)])
  return { path, text: collapse(path) }
}

/** Probability of one path: the product of its symbol's probability at every frame. */
export const pathLogProb = (probs: number[][], vocab: string[], path: string[]) => path.reduce((s, sym, t) => s + Math.log(probs[t][vocab.indexOf(sym)]), 0)

export interface Beam {
  prefix: string
  /** log P(prefix, path ends in a blank) */
  pBlank: number
  /** log P(prefix, path ends in its last letter) */
  pLetter: number
  /** language model score already added for this prefix */
  lm: number
  total: number
}

/** `lm(prefix, next)` returns a log-probability bonus for appending `next`, or 0. */
export type LmHook = (prefix: string, next: string) => number

/**
 * Prefix beam search, keeping every step so a lesson can replay it. Paths
 * that collapse to the same prefix are merged; each prefix keeps two
 * numbers, ending-in-blank and ending-in-letter, because "l" then "l" only
 * becomes "ll" if a blank sat between them.
 */
export function prefixBeamSearch(probs: number[][], vocab: string[], beamSize: number, lm?: LmHook, lmWeight = 0) {
  const lmCache = new Map<string, number>([['', 0]])
  const lmOf = (prefix: string, c: string, parent: string) => {
    if (!lmCache.has(prefix)) lmCache.set(prefix, lmCache.get(parent)! + (lm ? lmWeight * lm(parent, c) : 0))
    return lmCache.get(prefix)!
  }
  let beams = new Map<string, [number, number]>([['', [0, NEG_INF]]])
  const steps: Beam[][] = []
  for (let t = 0; t < probs.length; t++) {
    const next = new Map<string, [number, number]>()
    const get = (k: string) => {
      if (!next.has(k)) next.set(k, [NEG_INF, NEG_INF])
      return next.get(k)!
    }
    for (const [prefix, [pb, pnb]] of beams) {
      for (let v = 0; v < vocab.length; v++) {
        const p = Math.log(probs[t][v])
        const c = vocab[v]
        if (c === BLANK) {
          const e = get(prefix)
          e[0] = logAdd(e[0], pb + p, pnb + p)
          continue
        }
        const grown = prefix + c
        lmOf(grown, c, prefix)
        if (prefix.length && c === prefix[prefix.length - 1]) {
          const g = get(grown)
          g[1] = logAdd(g[1], pb + p)
          const same = get(prefix)
          same[1] = logAdd(same[1], pnb + p)
        } else {
          const g = get(grown)
          g[1] = logAdd(g[1], pb + p, pnb + p)
        }
      }
    }
    const ranked = [...next.entries()].map(([prefix, [pb, pnb]]) => ({ prefix, pBlank: pb, pLetter: pnb, lm: lmCache.get(prefix) ?? 0, total: logAdd(pb, pnb) + (lmCache.get(prefix) ?? 0) })).sort((a, b) => b.total - a.total)
    steps.push(ranked.slice(0, Math.max(beamSize, 6)))
    beams = new Map(ranked.slice(0, beamSize).map(b => [b.prefix, [b.pBlank, b.pLetter]]))
  }
  const finalScore = (b: Beam) => b.total + (lm ? lmWeight * lm(b.prefix, '</s>') : 0)
  const final = steps[steps.length - 1].slice(0, beamSize).map(b => ({ ...b, total: finalScore(b) })).sort((a, b) => b.total - a.total)
  return { steps, final }
}

/** Every path of length T over `vocab` that collapses to `target`. Fine for tiny T only. */
export function allPaths(T: number, vocab: string[], target: string[]) {
  const out: string[][] = []
  const want = target.join('')
  const walk = (path: string[]) => {
    if (path.length === T) {
      if (collapse(path).join('') === want) out.push(path)
      return
    }
    for (const v of vocab) walk([...path, v])
  }
  walk([])
  return out
}

/**
 * A made-up model output: for each frame, the symbol it "hears" gets most of
 * the probability and the rest is spread over the others with a little noise.
 */
export function fakeProbs(heard: string[], vocab: string[], { peak = 0.8, seed = 1, overrides = {} }: { peak?: number; seed?: number; overrides?: Record<number, Record<string, number>> } = {}) {
  let a = seed >>> 0
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return heard.map((sym, t) => {
    const row = vocab.map(() => 0.2 + rand())
    const restSum = row.reduce((s, x, v) => s + (vocab[v] === sym ? 0 : x), 0)
    const fixed = overrides[t]
    if (fixed) {
      const fixedSum = Object.values(fixed).reduce((s, x) => s + x, 0)
      const free = vocab.filter(v => !(v in fixed))
      const freeSum = row.reduce((s, x, v) => s + (vocab[v] in fixed ? 0 : x), 0)
      return vocab.map((v, i) => (v in fixed ? fixed[v] : free.length ? ((1 - fixedSum) * row[i]) / freeSum : 0))
    }
    return vocab.map((v, i) => (v === sym ? peak : ((1 - peak) * row[i]) / restSum))
  })
}
