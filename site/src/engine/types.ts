import type { ComponentType, ReactNode } from 'react'

/**
 * The step's role in the lesson's story. The tag is shown on the step card.
 * - problem: a concrete question, or what goes wrong without the idea (step 1)
 * - idea: introduces one idea by pointing at the figure
 * - predict: asks the learner to guess; the next step reveals the answer
 * - try: the learner drags, toggles or types and the stage reacts
 * - case: a real system or dataset
 * - myth: states a believable wrong idea; the next step refutes it with the figure
 * - check: a question answered from memory, with feedback (see `StepCheck`)
 * - recap: sums up the lesson (last step)
 */
export type StepKind = 'problem' | 'idea' | 'predict' | 'try' | 'case' | 'myth' | 'check' | 'recap'

/**
 * A short note under the body that adds something the body does not say.
 * - Needs: a precondition
 * - So: a consequence
 * - Good to know: a real-world number, sourced from docs/research/
 * - Watch out: a common mistake
 */
export interface StepAside {
  label: 'Needs' | 'So' | 'Good to know' | 'Watch out'
  body: ReactNode
}

/** One line of the "What changed" list: `+` added, `~` changed (write "before → after"), `-` removed. */
export interface StepChange {
  op: '+' | '~' | '-'
  text: ReactNode
}

/** A colour family from docs/DESIGN.md: fill, shade and ink variables `--tone-<name>-*`. 'violet' is retired and draws as pink. */
export type Tone = 'green' | 'blue' | 'violet' | 'orange' | 'amber' | 'red' | 'teal' | 'pink' | 'sand'

/** One key of the legend drawn bottom-left in the stage card. */
export interface LegendItem {
  label: string
  tone: Tone
  /** How the mark is drawn, so the legend does not rely on colour alone. Defaults to 'dot'. */
  shape?: 'dot' | 'square' | 'ring'
}

export interface StepCode {
  /** 'python' gets syntax colours; 'text' is shown as-is (use it for pseudocode). */
  language: 'python' | 'text'
  source: string
  /** 1-based line numbers to mark. */
  highlight?: number[]
  /** Panel title. Defaults to "Python" or "Pseudocode". */
  title?: string
}

/**
 * A retrieval question on a `check` step. The figure stays covered until the
 * learner answers, unless `figure` is set because the question is about it.
 * Quick review in later lessons asks it again, so it must make sense on its own.
 */
export interface StepCheck {
  /** Stable kebab-case id, unique in the lesson. Answer history is stored under it, so keep it when the step moves. */
  id: string
  /** At most 30 words. */
  question: ReactNode
  /** 2 to 4 short answers. Number keys 1-4 pick them. */
  choices: string[]
  /** 0-based index into `choices`. */
  answer: number
  /** One line on why the answer is right, shown once the learner gets it. */
  explain: ReactNode
  /** Show the figure while the learner answers, for questions about the figure. */
  figure?: boolean
}

export interface Step {
  /** An action or finding ("Slide the window along"), not a topic noun. */
  title: string
  /** 1 to 3 words for the step rail. Falls back to `title`. */
  short?: string
  kind: StepKind
  /** About 60 words (70 at most), at most 2 short paragraphs. React nodes are allowed. Optional on `check` steps only. */
  body?: ReactNode
  /** Optional note that adds a precondition, consequence or number. Leave it out when there is nothing to add. */
  aside?: StepAside
  /** What this step changed in the figure, shown at the bottom of the step card. */
  changed?: StepChange[]
  /**
   * Only on a `predict` step: answers the learner taps to commit to a guess
   * before Next reveals it. No scoring. The question itself goes in `body`.
   */
  choices?: string[]
  /** Code shown in a panel under the step card. */
  code?: StepCode
  /** Only on a `check` step: the question, its answers and the explanation. */
  check?: StepCheck
  /** The stage legend for this step; replaces the lesson's `legend`. An empty list hides it. */
  legend?: LegendItem[]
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
  /** The chip's bar colour. Defaults by position: blue, amber, green, pink. */
  tone?: Tone
}

export type Level = 'beginner' | 'intermediate' | 'advanced'

export interface Lesson {
  /** `mNN-lNN`, matching CURRICULUM.md and course.ts. */
  id: string
  title: string
  /** One sentence under the title. Search and the home page show it; the lesson page shows `mystery` instead when there is one. */
  summary: string
  /**
   * The lesson's opening question, in the learner's words, from docs/STORY.md.
   * At most 30 words, ending in "?". Shown large at the top of step 1, then as a quieter line.
   */
  mystery?: string
  /**
   * The question this lesson leaves open and the next lesson answers, from docs/STORY.md.
   * At most 25 words, ending in "?". Shown on the recap with a "Next chapter" button.
   */
  cliffhanger?: string
  minutes: number
  level: Level
  /** 3 to 5 short bullets. They tick in order as the learner moves through the steps. */
  youWillLearn: string[]
  /** 6 to 12 steps; up to 14 when the lesson has check or myth steps. */
  steps: Step[]
  /** Draws the figure. Remounted when the learner presses Replay. */
  Stage: ComponentType<StageProps>
  /**
   * Starting values for the readouts above the stage. They reset to these on
   * every step; the Stage changes them with `useReadouts()` from the engine,
   * for example when a slider moves.
   */
  readouts?: Readout[]
  /** Keys for the figure's colours, drawn bottom-left in the stage card. A step's `legend` replaces it. */
  legend?: LegendItem[]
  /** Repo path of the matching notebook, e.g. `notebooks/m01-l04-spectrograms.ipynb`. */
  notebook: string
}
