import { expect, test } from 'vitest'
import { pagePath } from './analytics'

test('a lesson is one page whatever the step', () => {
  expect(pagePath('#/sound/spectrograms')).toBe('/sound/spectrograms')
  expect(pagePath('#/sound/spectrograms/9')).toBe('/sound/spectrograms')
})

test('home, modules and sections have their own paths', () => {
  expect(pagePath('')).toBe('/')
  expect(pagePath('#/')).toBe('/')
  expect(pagePath('#/sound')).toBe('/sound')
  expect(pagePath('#/practice')).toBe('/practice')
  expect(pagePath('#/practice/ctc-helo')).toBe('/practice/ctc-helo')
})

test('broken links are grouped', () => {
  expect(pagePath('#/a/b/c/d')).toBe('/not-found')
})
