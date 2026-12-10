/**
 * Text normalisation for the text module. `normalizeText` is a port of
 * `sfs.text.normalize_text`. The other rules are lesson-only extras that show
 * choices a normaliser can make; sfs leaves them to the caller.
 */

const APOSTROPHES = new Set(["'", '’', 'ʼ'])
const isAlnum = (ch: string | undefined) => !!ch && /[\p{L}\p{M}\p{N}]/u.test(ch)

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

/** The same rules as `sfs.text.normalize_text`: NFC, lowercase, punctuation to spaces, one space between words. */
export function normalizeText(text: string, { lowercase = true, punctuation = true } = {}) {
  let t = text.normalize('NFC')
  if (lowercase) t = t.toLowerCase()
  if (punctuation) t = removePunctuation(t)
  return collapseSpaces(t)
}

const EN_NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const EN_ORDINALS = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth']
const HI_NUMBERS = ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस']

export interface Rule {
  id: string
  label: string
  /** One line saying what the rule does. */
  does: string
  apply: (s: string) => string
  /** Rules that can make two different words equal. */
  risky?: boolean
}

export const NUKTA = '़'

/** English rules, applied in this order. */
export const EN_RULES: Rule[] = [
  {
    id: 'abbrev',
    label: 'Spell out abbreviations',
    does: '"Dr." becomes "Doctor"',
    apply: s => s.replace(/\bDr\b\.?/g, 'Doctor').replace(/\bdr\b\.?/g, 'doctor').replace(/\bMr\b\.?/g, 'Mister'),
  },
  {
    id: 'numbers',
    label: 'Write numbers as words',
    does: '"$5" becomes "five dollars", "3rd" becomes "third"',
    apply: s =>
      s
        .replace(/\$(\d+)(?:\.00)?/g, (_, n) => `${EN_NUMBERS[+n] ?? n} dollars`)
        .replace(/\b(\d+)(st|nd|rd|th)\b/g, (_, n) => EN_ORDINALS[+n] ?? n)
        .replace(/\b(\d+)\b/g, (_, n) => EN_NUMBERS[+n] ?? n),
  },
  { id: 'lower', label: 'Lowercase', does: '"May" becomes "may"', apply: s => s.toLowerCase() },
  { id: 'punct', label: 'Remove punctuation', does: '"May." becomes "May"', apply: removePunctuation },
]

/** Hindi rules, applied in this order. */
export const HI_RULES: Rule[] = [
  { id: 'nfc', label: 'Unicode NFC', does: 'one letter typed two ways becomes one code sequence', apply: s => s.normalize('NFC') },
  { id: 'abbrev', label: 'Spell out abbreviations', does: '"डॉ." becomes "डॉक्टर"', apply: s => s.replace(/डॉ\.?(?=\s)/g, 'डॉक्टर') },
  { id: 'digits', label: 'Devanagari digits to 0-9', does: '"५" becomes "5"', apply: s => s.replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966)) },
  {
    id: 'numbers',
    label: 'Write numbers as words',
    does: '"₹5" and "5 रुपये" become "पाँच रुपये"',
    apply: s => s.replace(/₹\s?(\d+)/g, (_, n) => `${HI_NUMBERS[+n] ?? n} रुपये`).replace(/(\d+)/g, (_, n) => HI_NUMBERS[+n] ?? n),
  },
  { id: 'punct', label: 'Remove punctuation', does: 'the danda "।" becomes a space', apply: removePunctuation },
  { id: 'nukta', label: 'Drop the nukta dot', does: '"ज़" becomes "ज"', apply: s => s.normalize('NFD').replaceAll(NUKTA, '').normalize('NFC'), risky: true },
]

export function applyRules(text: string, rules: Rule[], on: Set<string>) {
  let t = text
  for (const r of rules) if (on.has(r.id)) t = r.apply(t)
  return collapseSpaces(t)
}

/** Code points of a string, as "U+0915" labels. */
export const codePoints = (s: string) => Array.from(s).map(c => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
