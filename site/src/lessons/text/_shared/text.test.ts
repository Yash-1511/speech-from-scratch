import { describe, expect, it } from 'vitest'
import { encode, trainBpe, vocabulary } from './bpe'
import { align, cer, corpusWer, wer, words } from './edit'
import { EN_RULES, HI_RULES, applyRules, normalizeText } from './normalize'

// Expected values come from running the same inputs through sfs.text and sfs.metrics.
describe('normalizeText matches sfs.text.normalize_text', () => {
  it.each([
    ['Dr. Smith paid $5 on the 3rd of May.', 'dr smith paid $5 on the 3rd of may'],
    ["Don't stop—it's 'fine', OK?", "don't stop it's fine ok"],
    ['डॉ. शर्मा ने बाज़ार में ₹5 दिए।', 'डॉ शर्मा ने बाज़ार में ₹5 दिए'],
  ])('%s', (input, out) => expect(normalizeText(input)).toBe(out))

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

describe('lesson rules', () => {
  it('bring the English transcripts to one form', () => {
    const all = new Set(EN_RULES.map(r => r.id))
    expect(applyRules('Dr. Smith paid $5 on the 3rd of May.', EN_RULES, all)).toBe('doctor smith paid five dollars on the third of may')
    expect(applyRules('Doctor Smith paid five dollars on the third of May', EN_RULES, all)).toBe('doctor smith paid five dollars on the third of may')
  })

  it('bring the Hindi transcripts to one form', () => {
    const safe = new Set(HI_RULES.filter(r => !r.risky).map(r => r.id))
    expect(applyRules('डॉ. शर्मा ने बाज़ार में ₹5 दिए।', HI_RULES, safe)).toBe(applyRules('डॉक्टर शर्मा ने बाज़ार में पाँच रुपये दिए', HI_RULES, safe))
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
    expect(encode('lowest newer', m).join('').replaceAll('▁', ' ').trim()).toBe('lowest newer')
  })
})
