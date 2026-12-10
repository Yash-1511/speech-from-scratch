/**
 * The character vocabulary of sfs.text.CharTokenizer, and a word diff for
 * colouring label errors. Normalising and error rates come from the kit.
 */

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
