import type { ComponentType, ReactNode } from 'react'

/**
 * What a step is for. The tag is shown on the step card.
 * - concept: explains one idea
 * - problem: shows what goes wrong without the idea
 * - try: the learner drags, toggles or types and the stage reacts
 * - case: a real system or dataset
 * - recap: sums up the lesson
 */
export type StepKind = 'concept' | 'problem' | 'try' | 'case' | 'recap'

export interface StepCode {
  /** 'python' gets syntax colours; 'text' is shown as-is (use it for pseudocode). */
  language: 'python' | 'text'
  source: string
  /** 1-based line numbers to mark. */
  highlight?: number[]
  /** Panel title. Defaults to "Python" or "Pseudocode". */
  title?: string
}

export interface Step {
  title: string
  kind: StepKind
  /** Short prose. One idea. React nodes are allowed. */
  body: ReactNode
  /** One or two sentences shown in the "Key idea" callout. */
  keyIdea?: ReactNode
  /** Code shown in a panel under the step card. */
  code?: StepCode
}

/** What the engine passes to a lesson's Stage. */
export interface StageProps {
  step: Step
  /** 0-based index of the current step. Derive all motion from this. */
  stepIndex: number
  /** False when the learner pressed Space to pause, or when reduced motion is on. */
  playing: boolean
}

/** One live number above the stage, such as "Sample rate 16 000 Hz". */
export interface Readout {
  id: string
  label: string
  value: string | number
  unit?: string
}

export type Level = 'beginner' | 'intermediate' | 'advanced'

export interface Lesson {
  /** `mNN-lNN`, matching CURRICULUM.md and course.ts. */
  id: string
  title: string
  /** One sentence under the title. */
  summary: string
  minutes: number
  level: Level
  /** 3 to 5 short bullets. They tick in order as the learner moves through the steps. */
  youWillLearn: string[]
  /** 6 to 12 steps. */
  steps: Step[]
  /** Draws the figure. Remounted when the learner presses Replay. */
  Stage: ComponentType<StageProps>
  /**
   * Starting values for the readouts above the stage. They reset to these on
   * every step; the Stage changes them with `useReadouts()` from the engine,
   * for example when a slider moves.
   */
  readouts?: Readout[]
  /** Repo path of the matching notebook, e.g. `notebooks/m01-l04-spectrograms.ipynb`. */
  notebook: string
}
