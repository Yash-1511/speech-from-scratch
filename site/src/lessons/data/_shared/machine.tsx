import { IsoArrow, IsoBlock, IsoStage } from '../../../ui'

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

/** A row of stations joined by arrows. Moving +x and -y by the same amount moves straight right on screen. */
export function Machine({ stations, active, onSelect, flow, label }: { stations: Station[]; active: number; onSelect?: (i: number) => void; flow?: number; label: string }) {
  const GAP = 3
  const SIZE = 2.2
  const n = stations.length
  return (
    <IsoStage width={700} height={128} unit={20} origin={[48, 40]} label={label}>
      {stations.slice(1).map((_, i) => (
        <IsoArrow key={i} from={[i * GAP + SIZE, -i * GAP + 0.3, 0.5]} to={[(i + 1) * GAP + 0.3, -(i + 1) * GAP + SIZE, 0.5]} active={flow === i + 1 || active === i + 1} />
      ))}
      {stations.map((s, i) => (
        <g key={s.label} onClick={onSelect ? () => onSelect(i) : undefined} style={onSelect ? { cursor: 'pointer' } : undefined}>
          <IsoBlock x={i * GAP} y={-i * GAP} w={SIZE} d={SIZE} h={i === n - 1 ? 1.4 : 1} label={s.label} sublabel={s.sub} active={i === active} tone={i === n - 1 ? 'accent' : i === 4 ? 'data' : 'paper'} />
        </g>
      ))}
    </IsoStage>
  )
}
