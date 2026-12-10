import type { ComponentType, ReactNode } from 'react'
import type { StepRef } from './shared/see'

/** right: fixes the cause. partly: helps, but misses the cause or costs too much. wrong: does not help. */
export type Verdict = 'right' | 'partly' | 'wrong'

export interface Option {
  id: string
  label: string
  verdict: Verdict
  /** Why this option is right or wrong. Shown after the learner picks it, and for every option once solved. */
  why: ReactNode
  see?: StepRef[]
}

export interface FigureProps {
  /** The option the learner picked last, or null before the first pick. */
  choice: string | null
  /** For "spot the weak point": clicking a part of the figure picks that option. */
  onChoose: (id: string) => void
}

export interface Exercise {
  situation: ReactNode
  /** The question, one line. */
  ask: string
  options: Option[]
  /** Draws the system and reacts to the choice. */
  Figure: ComponentType<FigureProps>
  /** One or two sentences to keep, shown once solved. */
  takeaway: ReactNode
  /** The lesson steps this exercise practises. */
  see: StepRef[]
}
