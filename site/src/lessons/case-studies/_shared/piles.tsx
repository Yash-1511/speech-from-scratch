import { IsoBadge, IsoCylinder, type IsoTone } from '../../../ui'
import { FitStage } from '../../training/_shared/line'

export interface Pile {
  hours: number
  label: string
  tone: IsoTone
}

/** Two piles of audio side by side, their footprints to scale with the hours they hold. */
export function Piles({ big, small, width = 320, height = 170 }: { big: Pile; small: Pile; width?: number; height?: number }) {
  const R = 2.6
  const r = Math.max(0.12, R * Math.sqrt(small.hours / big.hours))
  return (
    <FitStage bounds={[[-8.5, 8.5, 0], [-3.5, 3.5, 2], [R * 2 + 8, -R - 4, 2.2], [R * 2 + 3.8, R, 0]]} width={width} height={height} unit={14} label={`${small.label} beside ${big.label}, footprints to scale.`}>
      <IsoCylinder x={-3.5} y={3.5} r={r} h={0.5} tone={small.tone} level={1} />
      <IsoBadge at={[-3.5, 3.5, 0]} dy={26} value={small.label} tone={small.tone} />
      <IsoCylinder x={R + 2.4} y={-R + 0.6} r={R} h={0.5} tone={big.tone} level={1} />
      <IsoBadge at={[R + 2.4, -R + 0.6, 0.5]} dy={-(R * 11 + 14)} value={big.label} tone={big.tone} />
    </FitStage>
  )
}
