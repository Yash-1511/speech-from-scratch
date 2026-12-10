import { describe, expect, it } from 'vitest'
import { bpeEncode, trainBpe, vocabulary } from './bpe'
import { SFS_ALIGN } from './align-sfs.fixture'
import { align, cer, chars, corpusWer, wer, words } from './edit'
import { normalizeText } from './normalize'

// Expected values come from running the same inputs through sfs.text and sfs.metrics.
describe('normalizeText matches sfs.text.normalize_text', () => {
  it.each([
    ['Dr. Smith paid $5 on the 3rd of May.', 'dr smith paid $5 on the 3rd of may'],
    ["Don't stop—it's 'fine', OK?", "don't stop it's fine ok"],
    ['डॉ. शर्मा ने बाज़ार में ₹5 दिए।', 'डॉ शर्मा ने बाज़ार में ₹5 दिए'],
  ])('%s', (input, out) => expect(normalizeText(input)).toBe(out))

  it('treats a vowel sign as not alphanumeric, like Python', () => {
    expect(normalizeText("नमस्ते'जी")).toBe('नमस्ते जी')
  })

  it('makes a nukta typed two ways compare equal', () => {
    expect(normalizeText('बाज़ार')).toBe(normalizeText('बाज़ार'))
  })
})

describe('edit distance matches sfs.metrics', () => {
  it('aligns with the same tie-breaking', () => {
    const ops = align(words('the cat sat on the mat'), words('the cat sat on a mat today'))
    expect(ops.map(o => o.op)).toEqual(['ok', 'ok', 'ok', 'ok', 'sub', 'ok', 'ins'])
    expect(wer('the cat sat on the mat', 'the cat sat on a mat today')).toBeCloseTo(1 / 3)
  })

  it.each(SFS_ALIGN)('gives the same steps as sfs for "$ref" → "$hyp"', ({ ref, hyp, unit, ops }) => {
    const split = unit === 'word' ? words : chars
    expect(align(split(ref), split(hyp)).map(o => o.op)).toEqual(ops)
  })

  it('counts code points for CER', () => {
    expect(cer('नमस्ते', 'नमसते')).toBeCloseTo(1 / 6)
  })

  it('sums errors over a corpus before dividing', () => {
    expect(
      corpusWer([
        ['a b c', 'a x c'],
        ['d e', 'd'],
      ]),
    ).toBeCloseTo(0.4)
  })
})

describe('bpe', () => {
  const corpus = ['low lower lowest', 'low low newer newest']
  it('merges the most frequent pair first', () => {
    const m = trainBpe(corpus, 3)
    // "▁l" and "lo" both appear 5 times. The tie goes to the pair seen first.
    expect(m.merges[0]).toMatchObject({ a: '▁', b: 'l', count: 5 })
    expect(vocabulary(m)).toHaveLength(m.alphabet.length + m.merges.length)
  })

  it('encodes back to the same text', () => {
    const m = trainBpe(corpus, 10)
    expect(bpeEncode('lowest newer', m).join('').replaceAll('▁', ' ').trim()).toBe('lowest newer')
  })

  it('marks a character it never saw as unknown', () => {
    const m = trainBpe(corpus, 10)
    const pieces = bpeEncode('zow', m)
    expect(pieces.slice(0, 2)).toEqual(['▁', '<unk>'])
    expect(pieces.slice(2).join('')).toBe('ow')
  })
})
