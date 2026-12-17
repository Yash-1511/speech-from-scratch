import { Funnel, Languages, Scissors } from 'lucide-react'
import { StationLine, type LineStation } from './machines'

export interface Station {
  label: string
  sub: string
}

/** Granary v1's pipeline as stations, from docs/research/granary.md "Pipeline, step by step". */
export const GRANARY_STATIONS: Station[] = [
  { label: 'Sources', sub: '3 corpora' },
  { label: 'Segment', sub: 'VAD, 40 s max' },
  { label: 'Pass 1', sub: 'language ID' },
  { label: 'Pass 2', sub: 'transcribe' },
  { label: 'Filters', sub: 'four checks' },
  { label: 'Kept', sub: 'manifest' },
]

export interface MachineProps {
  stations: Station[]
  active: number
  /** Values pinned over stations, by index. */
  badges?: Partial<Record<number, string>>
  /** How much the filters drop: 0 hides the bin, more drops more packets into it. */
  dropped?: number
  dropBadge?: string
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}

/**
 * The pseudo-labelling pipeline on the bench: the source audio, a segmenter,
 * pass 1 (language ID), pass 2 (a GPU writing transcripts), the filters with a
 * bin for what they drop, and the kept labels. Teal dots are audio, pink
 * squares are machine-written labels.
 */
export function Machine({ stations, active, badges = {}, dropped = 2, dropBadge, playing, stepKey, height = 120, label }: MachineProps) {
  const kinds: LineStation[] = [
    { kind: 'cylinder', tone: 'teal', h: 1.4 },
    { kind: 'block', tone: 'sand', icon: Scissors },
    { kind: 'block', tone: 'blue', icon: Languages },
    { kind: 'gpu', tone: 'green' },
    { kind: 'block', tone: 'amber', icon: Funnel },
    { kind: 'cylinder', tone: 'green', h: 1.1 },
  ]
  const line = stations.map((s, i) => ({ ...kinds[i], label: s.label, badge: badges[i] ?? (i === active ? s.sub : undefined), badgeTone: i === active ? ('green' as const) : undefined }))
  return (
    <StationLine
      compact={height <= 100}
      stations={line}
      links={[{ tone: 'teal' }, { tone: 'teal' }, { tone: 'teal' }, { tone: 'pink', shape: 'square' }, { tone: 'pink', shape: 'square', count: 2 }]}
      active={active}
      drop={dropped > 0 ? { at: 4, label: 'dropped', count: dropped, badge: dropBadge } : undefined}
      gap={1.1}
      playing={playing}
      stepKey={stepKey}
      height={height}
      label={label}
    />
  )
}
