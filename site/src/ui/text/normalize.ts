/**
 * Text normalisation, a port of `sfs.text.normalize_text`: NFC, lowercase,
 * punctuation to spaces, one space between words. WER and CER only mean
 * something when reference and hypothesis went through the same rules.
 */

const APOSTROPHES = new Set(["'", '’', 'ʼ'])
/** Python's str.isalnum: letters and numbers, not combining marks. */
const isAlnum = (ch: string | undefined) => !!ch && /[\p{L}\p{N}]/u.test(ch)

/** Punctuation (Unicode category P) becomes a space. An apostrophe between two letters stays. */
export function removePunctuation(text: string) {
  const cs = Array.from(text)
  return cs
    .map((ch, i) => {
      if (APOSTROPHES.has(ch)) return isAlnum(cs[i - 1]) && isAlnum(cs[i + 1]) ? "'" : ' '
      return /\p{P}/u.test(ch) ? ' ' : ch
    })
    .join('')
}

export const collapseSpaces = (s: string) => s.split(/\s+/).filter(Boolean).join(' ')

/** The same rules as `sfs.text.normalize_text`. Each step can be turned off, as in sfs. */
export function normalizeText(text: string, { lowercase = true, punctuation = true } = {}) {
  let t = text.normalize('NFC')
  if (lowercase) t = t.toLowerCase()
  if (punctuation) t = removePunctuation(t)
  return collapseSpaces(t)
}

/** Code points of a string, as "U+0915" labels. */
export const codePoints = (s: string) => Array.from(s).map(c => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
