/**
 * The same text rules as sfs.text.normalize_text and sfs.text.CharTokenizer,
 * so a figure shows exactly what the Python package would produce.
 */

const APOSTROPHES = new Set(["'", '’', 'ʼ'])
const PUNCT = /\p{P}/u
const ALNUM = /[\p{L}\p{N}]/u

export function normalizeText(text: string) {
  const t = text.normalize('NFC').toLowerCase()
  const chars = [...t]
  const out = chars.map((ch, i) => {
    if (APOSTROPHES.has(ch)) {
      const keep = i > 0 && i < chars.length - 1 && ALNUM.test(chars[i - 1]) && ALNUM.test(chars[i + 1])
      return keep ? "'" : ' '
    }
    return PUNCT.test(ch) ? ' ' : ch
  })
  return out.join('').split(/\s+/).filter(Boolean).join(' ')
}

/** Id 0 is the CTC blank, id 1 is unknown, then every character seen, sorted. */
export function charVocab(texts: string[]) {
  const set = new Set<string>()
  for (const t of texts) for (const c of t) set.add(c)
  return ['<blank>', '<unk>', ...[...set].sort()]
}

export function encode(vocab: string[], text: string) {
  return [...text].map(c => {
    const i = vocab.indexOf(c)
    return i < 0 ? 1 : i
  })
}

/** Levenshtein distance between two sequences. */
export function editDistance<T>(a: ArrayLike<T>, b: ArrayLike<T>) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}

export const cer = (ref: string, hyp: string) => (ref.length ? editDistance([...ref], [...hyp]) / ref.length : hyp.length ? 1 : 0)
export const wer = (ref: string, hyp: string) => {
  const r = ref.split(' ').filter(Boolean)
  return r.length ? editDistance(r, hyp.split(' ').filter(Boolean)) / r.length : 0
}

export type DiffTone = 'ok' | 'sub' | 'ins' | 'del'

/** Word-level alignment of a hypothesis against a reference, for colouring errors. */
export function diffWords(ref: string, hyp: string): { text: string; tone: DiffTone }[] {
  const r = ref.split(' ').filter(Boolean)
  const h = hyp.split(' ').filter(Boolean)
  const d = Array.from({ length: r.length + 1 }, (_, i) => Array.from({ length: h.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= r.length; i++)
    for (let j = 1; j <= h.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1))
  const out: { text: string; tone: DiffTone }[] = []
  let i = r.length
  let j = h.length
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1)) {
      out.push({ text: h[j - 1], tone: r[i - 1] === h[j - 1] ? 'ok' : 'sub' })
      i--
      j--
    } else if (j > 0 && d[i][j] === d[i][j - 1] + 1) {
      out.push({ text: h[j - 1], tone: 'ins' })
      j--
    } else {
      out.push({ text: r[i - 1], tone: 'del' })
      i--
    }
  }
  return out.reverse()
}
