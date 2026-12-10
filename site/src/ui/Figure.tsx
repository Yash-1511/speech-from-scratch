import type { ReactNode } from 'react'

export interface FigureProps {
  /** Short mono label above the figure, e.g. "Waveform · 0.5 s". */
  label?: string
  /** One sentence under the figure saying what to look at. */
  caption?: ReactNode
  children: ReactNode
}

/** A labelled frame for one figure inside a stage. Stack several in a Stage. */
export function Figure({ label, caption, children }: FigureProps) {
  return (
    <figure className="kit-figure">
      {label && <p className="kit-fig-label">{label}</p>}
      {children}
      {caption && <figcaption className="kit-fig-caption">{caption}</figcaption>}
    </figure>
  )
}
