import { IsoArrow, IsoLabel, IsoStage } from '../../ui'
import { HotBlock } from './figs'

export interface SpotStation {
  id: string
  label: string
  sub: string
  tone?: 'paper' | 'accent' | 'data'
}

/**
 * A row of clickable stations for "spot the weak point". `right` lists the
 * station ids that are the weak point, so a pick colours as right or wrong.
 */
export function SpotPipeline({ stations, choice, right, onChoose, label, note }: { stations: SpotStation[]; choice: string | null; right: string[]; onChoose: (id: string) => void; label: string; note?: string }) {
  const GAP = 3.1
  const SIZE = 2.3
  return (
    <IsoStage width={720} height={150} unit={20} origin={[50, 52]} label={label}>
      {stations.slice(1).map((_, i) => (
        <IsoArrow key={i} from={[i * GAP + SIZE, -i * GAP + 0.3, 0.5]} to={[(i + 1) * GAP + 0.3, -(i + 1) * GAP + SIZE, 0.5]} />
      ))}
      {stations.map((s, i) => (
        <HotBlock key={s.id} id={s.id} choice={choice} right={right.includes(s.id)} onChoose={onChoose} x={i * GAP} y={-i * GAP} w={SIZE} d={SIZE} label={s.label} sublabel={s.sub} tone={s.tone} />
      ))}
      {note && (
        <IsoLabel at={[0, 0, 3.2]} tone="accent">
          {note}
        </IsoLabel>
      )}
    </IsoStage>
  )
}
