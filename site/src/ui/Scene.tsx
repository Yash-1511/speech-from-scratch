import type { ReactNode } from 'react'
import './figures.css'

/** A column of figures for one step, with even gaps. */
export function Scene({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`kit-scene${className ? ` ${className}` : ''}`}>{children}</div>
}

/** The research file a figure's numbers come from. */
export function Source({ children }: { children: ReactNode }) {
  return <p className="kit-source-note">Source: {children}</p>
}
