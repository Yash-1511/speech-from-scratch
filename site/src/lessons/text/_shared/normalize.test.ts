import { describe, expect, it } from 'vitest'
import { EN_RULES, HI_RULES, applyRules } from './normalize'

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
