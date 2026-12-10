import { Fragment, type ReactNode } from 'react'

const PY_KEYWORDS = new Set(
  'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '),
)
const PY_BUILTINS = new Set('print len range int float str list dict tuple set zip enumerate min max sum abs round self'.split(' '))

type TokenKind = 'keyword' | 'builtin' | 'string' | 'number' | 'comment' | 'plain'

const TOKEN = /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b)|([A-Za-z_]\w*)/gm

/** Split one line of Python into coloured tokens. Good enough for short lesson snippets. */
export function tokenizePython(line: string): { kind: TokenKind; text: string }[] {
  const out: { kind: TokenKind; text: string }[] = []
  let last = 0
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > last) out.push({ kind: 'plain', text: line.slice(last, m.index) })
    const [text, comment, str, num, word] = m
    const kind: TokenKind = comment ? 'comment' : str ? 'string' : num ? 'number' : word && PY_KEYWORDS.has(word) ? 'keyword' : word && PY_BUILTINS.has(word) ? 'builtin' : 'plain'
    out.push({ kind, text })
    last = m.index + text.length
  }
  if (last < line.length) out.push({ kind: 'plain', text: line.slice(last) })
  return out
}

export interface CodePanelProps {
  source: string
  language?: 'python' | 'text'
  /** 1-based line numbers to mark. */
  highlight?: number[]
  title?: string
  /** Extra content in the header, such as a link to the notebook. */
  actions?: ReactNode
}

/** A code block with line numbers, Python colours and marked lines. */
export function CodePanel({ source, language = 'python', highlight = [], title, actions }: CodePanelProps) {
  const lines = source.replace(/\n$/, '').split('\n')
  const marked = new Set(highlight)
  return (
    <figure className="kit-code">
      <figcaption className="kit-code-head">
        <span>{title ?? (language === 'python' ? 'Python' : 'Pseudocode')}</span>
        {actions}
      </figcaption>
      <pre tabIndex={0} aria-label={`${title ?? 'Code'}, ${lines.length} lines`}>
        <code>
          {lines.map((line, i) => (
            <span key={i} className={`kit-code-line${marked.has(i + 1) ? ' is-marked' : ''}`}>
              <span className="kit-code-num" aria-hidden="true">{i + 1}</span>
              <span className="kit-code-text">
                {language === 'python'
                  ? tokenizePython(line).map((t, j) => (t.kind === 'plain' ? <Fragment key={j}>{t.text}</Fragment> : <span key={j} className={`tok-${t.kind}`}>{t.text}</span>))
                  : line}
                {line === '' && '\u200b'}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </figure>
  )
}
