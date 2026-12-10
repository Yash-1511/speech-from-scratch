/**
 * Byte-pair encoding, small enough to watch. Words get a "▁" in front, as in
 * SentencePiece, and start as single code points. Each merge joins the pair of
 * neighbouring pieces that appears most often in the corpus.
 */

export const BPE_SPACE = '▁'

export interface BpeMerge {
  a: string
  b: string
  count: number
}

export interface BpeModel {
  /** Single characters seen in the corpus, sorted. */
  alphabet: string[]
  merges: BpeMerge[]
}

const toWords = (text: string) => text.split(/\s+/).filter(Boolean)

function wordCounts(corpus: string[]) {
  const counts = new Map<string, number>()
  for (const line of corpus) for (const w of toWords(line)) counts.set(BPE_SPACE + w, (counts.get(BPE_SPACE + w) ?? 0) + 1)
  return counts
}

/** Count every pair of neighbouring pieces, weighted by how often its word appears. */
export function pairCounts(words: { pieces: string[]; count: number }[]) {
  const pairs = new Map<string, BpeMerge>()
  for (const { pieces, count } of words) {
    for (let i = 0; i < pieces.length - 1; i++) {
      const key = pieces[i] + '\u0000' + pieces[i + 1]
      const p = pairs.get(key)
      if (p) p.count += count
      else pairs.set(key, { a: pieces[i], b: pieces[i + 1], count })
    }
  }
  // Most frequent first. Ties go to the pair seen first, so training is the same every time.
  return [...pairs.values()].sort((x, y) => y.count - x.count)
}

function mergeWord(pieces: string[], a: string, b: string) {
  const out: string[] = []
  for (let i = 0; i < pieces.length; i++) {
    if (i < pieces.length - 1 && pieces[i] === a && pieces[i + 1] === b) {
      out.push(a + b)
      i++
    } else out.push(pieces[i])
  }
  return out
}

/** Train `n` merges. Also returns the corpus as pieces after every merge, for stepping through. */
export function trainBpe(corpus: string[], n: number) {
  let words = [...wordCounts(corpus)].map(([w, count]) => ({ pieces: Array.from(w), count }))
  const alphabet = [...new Set(words.flatMap(w => w.pieces))].sort()
  const merges: BpeMerge[] = []
  for (let k = 0; k < n; k++) {
    const best = pairCounts(words)[0]
    if (!best || best.count < 2) break
    merges.push(best)
    words = words.map(w => ({ ...w, pieces: mergeWord(w.pieces, best.a, best.b) }))
  }
  return { alphabet, merges } satisfies BpeModel
}

export const BPE_UNK = '<unk>'

/**
 * Split text into pieces with the first `limit` merges, applied in the order they
 * were learned. A character missing from the alphabet becomes `<unk>`, as in a
 * SentencePiece model without byte fallback.
 */
export function bpeEncode(text: string, model: BpeModel, limit = model.merges.length) {
  const out: string[] = []
  for (const w of toWords(text)) {
    let pieces = Array.from(BPE_SPACE + w).map(c => (model.alphabet.includes(c) ? c : BPE_UNK))
    for (const m of model.merges.slice(0, limit)) pieces = mergeWord(pieces, m.a, m.b)
    out.push(...pieces)
  }
  return out
}

/** The corpus words, split with the first `limit` merges, most frequent first. */
export function corpusPieces(corpus: string[], model: BpeModel, limit: number) {
  return [...wordCounts(corpus)].sort((x, y) => y[1] - x[1]).map(([w, count]) => ({ word: w, count, pieces: bpeEncode(w.slice(1), model, limit) }))
}

/** The vocabulary after `limit` merges: every character, plus one new piece per merge. */
export const vocabulary = (model: BpeModel, limit = model.merges.length) => [...model.alphabet, ...model.merges.slice(0, limit).map(m => m.a + m.b)]

export const isDevanagari = (s: string) => /[ऀ-ॿ]/.test(s)
export const isLatin = (s: string) => /[a-z]/i.test(s)
