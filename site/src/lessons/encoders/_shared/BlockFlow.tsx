import { IsoArrow, IsoBlock, IsoLabel, IsoStage } from '../../../ui'

export interface Station {
  id: string
  label: string
  sub?: string
  tone?: 'paper' | 'accent' | 'data'
}

export interface BlockFlowProps {
  stations: Station[]
  /** Index of the station working now, or -1. */
  active: number
  /** Residual connections as [from, to] station indexes. */
  skips?: [number, number][]
  /** Where the data packet sits, as a fractional station index. Omit to hide it. */
  packet?: number
  /** Stations before this index are drawn faded ("not built yet"). */
  dimFrom?: number
  label: string
}

const GAP = 3.1
const SIZE = 2.6
const H = 1

/**
 * One encoder block as a row of isometric stations. Data enters at the left,
 * passes through each station in turn, and residual "skip" lines arc over
 * the stations they bypass.
 */
export function BlockFlow({ stations, active, skips = [], packet, dimFrom, label }: BlockFlowProps) {
  const n = stations.length
  const unit = 600 / ((n - 1) * GAP * 2 * Math.cos(Math.PI / 6) + SIZE * 2 * Math.cos(Math.PI / 6))
  const at = (i: number) => [i * GAP, -i * GAP] as const
  const p = packet === undefined ? null : Math.max(0, Math.min(n - 1, packet))
  return (
    <IsoStage width={680} height={200} unit={unit} origin={[42, 105]} label={label}>
      {stations.slice(1).map((_, i) => {
        const [x0, y0] = at(i)
        const [x1, y1] = at(i + 1)
        return <IsoArrow key={i} from={[x0 + SIZE, y0 + 0.3, 0.5]} to={[x1 + 0.3, y1 + SIZE, 0.5]} active={i + 1 === active} />
      })}
      {stations.map((s, i) => {
        const [x, y] = at(i)
        return <IsoBlock key={s.id} x={x} y={y} w={SIZE} d={SIZE} h={H} label={s.label} active={i === active} dim={dimFrom !== undefined && i >= dimFrom} tone={s.tone ?? 'paper'} />
      })}
      {skips.map(([a, b]) => {
        const [x0, y0] = at(a)
        const [x1, y1] = at(b)
        const lift = H + 1.5
        return (
          <g key={`${a}-${b}`}>
            <IsoArrow from={[x0 + SIZE / 2, y0 + SIZE / 2, H]} to={[x0 + SIZE / 2, y0 + SIZE / 2, lift]} dashed />
            <IsoArrow from={[x0 + SIZE / 2, y0 + SIZE / 2, lift]} to={[x1 + SIZE / 2, y1 + SIZE / 2, lift]} dashed active={b === active} />
            <IsoArrow from={[x1 + SIZE / 2, y1 + SIZE / 2, lift]} to={[x1 + SIZE / 2, y1 + SIZE / 2, H + 0.15]} dashed active={b === active} />
            <IsoLabel at={[(x0 + x1) / 2 + SIZE / 2, (y0 + y1) / 2 + SIZE / 2, lift + 0.35]}>skip</IsoLabel>
          </g>
        )
      })}
      {p !== null && (
        <IsoBlock x={p * GAP + 0.15} y={-p * GAP + 0.15} z={H + 0.05} w={0.7} d={0.7} h={0.45} tone="accent" />
      )}
    </IsoStage>
  )
}
