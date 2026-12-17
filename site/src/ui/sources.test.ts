import { describe, expect, it } from 'vitest'
import { SOURCES } from './sources'

const research = import.meta.glob<string>('../../../docs/research/*.md', { query: '?raw', import: 'default', eager: true })
const code = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true })

function listed(file: string) {
  const text = research[`../../../docs/research/${file}.md`]?.split('## Sources')[1] ?? ''
  return new Map([...text.matchAll(/^- \[([\w-]+)\] .*? — (https?:\/\/\S+)/gm)].map(m => [m[1], m[2].replace(/[,;]$/, '')]))
}

describe('sources', () => {
  it('match the Sources lists in docs/research', () => {
    const wrong = Object.entries(SOURCES).flatMap(([key, [, url]]) => {
      const [file, tag] = key.split(':')
      const want = listed(file).get(tag)
      return want === url ? [] : [`${key}: ${url} is listed as ${want ?? 'nothing'}`]
    })
    expect(wrong).toEqual([])
  })

  // Learners never see a repo path: comments may name docs/research, text on the page may not.
  it('are never shown as docs/research paths', () => {
    const shown = Object.entries(code).flatMap(([path, text]) =>
      text
        .split('\n')
        .flatMap((line, i) => (line.includes('docs/research') && !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line) ? [`${path.slice(3)}:${i + 1}`] : [])),
    )
    expect(shown).toEqual([])
  })
})
