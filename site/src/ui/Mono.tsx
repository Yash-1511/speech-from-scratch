import './figures.css'

export interface MonoLine {
  text: string
  tone?: 'mute' | 'accent' | 'data'
}

/** Monospace lines, like a terminal or a file. */
export function Mono({ lines, label, title }: { lines: MonoLine[]; label: string; title?: string }) {
  return (
    <figure className="kit-mono" aria-label={label}>
      {title && <figcaption className="label">{title}</figcaption>}
      <pre>
        {lines.map((l, i) => (
          <span key={i} className={l.tone ? `tone-${l.tone}` : undefined}>
            {l.text}
            {'\n'}
          </span>
        ))}
      </pre>
    </figure>
  )
}
