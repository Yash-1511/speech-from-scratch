import { IsoBadge, IsoBounds, IsoCylinder, IsoStage, type IsoTone } from '../../../ui'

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
    <IsoStage width={width} height={height} unit={20} fit pad={8} label={`${small.label} beside ${big.label}, footprints to scale.`}>
      <IsoBounds points={[[-0.6, 1.2, 0], [0, 0, 2], [R * 2 + 3.8, -R, 2.2], [R * 2 + 3.8, R, 0]]} pad={10} />
      <IsoCylinder x={0} y={0} r={r} h={0.5} tone={small.tone} level={1} />
      <IsoBadge at={[0, 0, 0.5]} dy={-18} value={small.label} tone={small.tone} />
      <IsoCylinder x={R + 2.4} y={-R + 0.6} r={R} h={0.5} tone={big.tone} level={1} />
      <IsoBadge at={[R + 2.4, -R + 0.6, 0.5]} dy={-30} value={big.label} tone={big.tone} />
    </IsoStage>
  )
}
