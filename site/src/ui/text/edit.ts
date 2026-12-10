/**
 * Edit distance, alignment and error rates. A line-for-line port of
 * `sfs.metrics`, so the numbers on the site match the notebooks.
 */

export type EditKind = 'ok' | 'sub' | 'del' | 'ins'

export interface EditOp {
  op: EditKind
  ref: string | null
  hyp: string | null
  /** Cell of the table this step ends in, as [i, j]. */
  cell: [number, number]
}

/** D[i][j] is the fewest edits turning ref[:i] into hyp[:j]. */
export function editTable(ref: string[], hyp: string[]) {
  const D = Array.from({ length: ref.length + 1 }, (_, i) => Array.from({ length: hyp.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= ref.length; i++) {
    for (let j = 1; j <= hyp.length; j++) {
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (ref[i - 1] === hyp[j - 1] ? 0 : 1))
    }
  }
  return D
}

/** Walk back from the corner. Ties prefer a match, then a deletion, then a substitution, then an insertion, as in sfs and jiwer. */
export function align(ref: string[], hyp: string[], D = editTable(ref, hyp)): EditOp[] {
  let i = ref.length
  let j = hyp.length
  const ops: EditOp[] = []
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && ref[i - 1] === hyp[j - 1] && D[i][j] === D[i - 1][j - 1]) {
      ops.push({ op: 'ok', ref: ref[i - 1], hyp: hyp[j - 1], cell: [i, j] })
      i--
      j--
    } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) {
      ops.push({ op: 'del', ref: ref[i - 1], hyp: null, cell: [i, j] })
      i--
    } else if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + 1) {
      ops.push({ op: 'sub', ref: ref[i - 1], hyp: hyp[j - 1], cell: [i, j] })
      i--
      j--
    } else {
      ops.push({ op: 'ins', ref: null, hyp: hyp[j - 1], cell: [i, j] })
      j--
    }
  }
  return ops.reverse()
}

export interface ErrorCounts {
  hits: number
  substitutions: number
  deletions: number
  insertions: number
  refLength: number
  errors: number
  rate: number
}

export function counts(ops: EditOp[]): ErrorCounts {
  const c = { hits: 0, substitutions: 0, deletions: 0, insertions: 0 }
  for (const o of ops) {
    if (o.op === 'ok') c.hits++
    else if (o.op === 'sub') c.substitutions++
    else if (o.op === 'del') c.deletions++
    else c.insertions++
  }
  const refLength = c.hits + c.substitutions + c.deletions
  const errors = c.substitutions + c.deletions + c.insertions
  return { ...c, refLength, errors, rate: errors / Math.max(refLength, 1) }
}

export const words = (s: string) => s.split(/\s+/).filter(Boolean)
/** Split into code points, like sfs and jiwer. A Devanagari vowel sign counts as its own character. */
export const chars = (s: string) => Array.from(s)

export function wer(ref: string, hyp: string) {
  return counts(align(words(ref), words(hyp))).rate
}

export function cer(ref: string, hyp: string) {
  return counts(align(chars(ref), chars(hyp))).rate
}

/** Corpus WER: sum the errors and the reference words over all pairs, then divide once. */
export function corpusWer(pairs: [string, string][]) {
  let errors = 0
  let n = 0
  for (const [r, h] of pairs) {
    const c = counts(align(words(r), words(h)))
    errors += c.errors
    n += c.refLength
  }
  return errors / Math.max(n, 1)
}

export const pct = (r: number) => `${(r * 100).toFixed(1)}%`
