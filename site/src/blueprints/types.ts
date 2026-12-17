import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { StepRef } from '../practice/shared/see'
import type { IsoTone, SourceKey } from '../ui'

/**
 * sourced: the number is in docs/research/, from the sources in `src`.
 * estimate: arithmetic on sourced numbers plus a stated assumption, as in compute.md.
 * illustrative: a made-up number that shows the shape, not a fact.
 */
export type Basis = 'sourced' | 'estimate' | 'illustrative'

export interface Row {
  /** Data, Model, Tokenizer, Compute, Cost... */
  dim: string
  value: ReactNode
  basis?: Basis
  src?: SourceKey[]
}

export interface Stage {
  /** Slider label, e.g. "100 h". */
  at: string
  title: string
  why: ReactNode
  rows: Row[]
  see: StepRef[]
}

/** One station of the machine. Arrays are indexed by stage. */
export interface Station {
  id: string
  label: string
  /** First stage where the station exists. Before it, it is drawn faded. */
  from: number
  /** Last stage where it exists, if it is replaced later. */
  until?: number
  sub: string[] | string
  /** Height per stage, in grid units. */
  h?: number[]
  /** A count shown above the station per stage, e.g. GPUs. */
  count?: number[]
  /** The block's colour, by the course's tone meanings (docs/DESIGN.md). Sand when left out. */
  tone?: IsoTone
  /** Drawn on the block's top, so the name can sit in a pill underneath. */
  icon?: LucideIcon
}

export interface Blueprint {
  id: string
  title: string
  /** One line for the index. */
  teaser: string
  intro: ReactNode
  stations: Station[]
  stages: Stage[]
  /** Optional extra controls that change the rows, such as batch vs streaming. */
  Extra?: (props: { stage: number }) => ReactNode
}
