export type TokenTone = 'default' | 'blank' | 'muted' | 'accent' | 'error' | 'data'

export interface Token {
  text: string
  tone?: TokenTone
}

export interface TokenRowProps {
  /** Strings or { text, tone }. A blank token ('∅' or '_') is shown dashed with tone 'blank'. */
  tokens: (string | Token)[]
  /** Index of the token to mark as current. */
  active?: number
  /** Show the index under each token. */
  showIndex?: boolean
  /** Accessible description. */
  label: string
}

/** A row of text tokens: characters, subword pieces, CTC outputs or a transcript. */
export function TokenRow({ tokens, active, showIndex = false, label }: TokenRowProps) {
  return (
    <ol className="kit-tokens" aria-label={label}>
      {tokens.map((t, i) => {
        const tok = typeof t === 'string' ? { text: t } : t
        return (
          <li key={i} className={`kit-token tone-${tok.tone ?? 'default'}${i === active ? ' is-active' : ''}`}>
            <span className="kit-token-text">{tok.text === ' ' ? '␣' : tok.text}</span>
            {showIndex && <span className="kit-token-index">{i}</span>}
          </li>
        )
      })}
    </ol>
  )
}
