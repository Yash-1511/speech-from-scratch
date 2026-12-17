import { IsoArrow, IsoBlock, IsoLabel, IsoStage, type IsoTone, type LegacyTone } from './Iso'

export interface PipelineStation {
  id?: string
  label: string
  sub?: string
  tone?: IsoTone | LegacyTone
}

export interface IsoPipelineProps {
  stations: PipelineStation[]
  /** Index of the station working now, or -1. */
  active?: number
  /** Draw each station's `sub` under its label. */
  sublabels?: boolean
  /** Residual connections as [from, to] station indexes, drawn as dashed arcs marked "skip". */
  skips?: [number, number][]
  /** Where the data packet sits, as a fractional station index. Omit to hide it. */
  packet?: number
  /** Stations from this index on are drawn faded ("not built yet"). */
  dimFrom?: number
  /** Distance from one station to the next, and the side of a station, in grid units. */
  gap?: number
  size?: number
  /** Pixels per grid unit. Leave out to fit the row into `width`. */
  unit?: number
  /** Figure width in px, 680 by default. Leave out with a `unit` to size the figure to the row. */
  width?: number
  height?: number
  origin?: [number, number]
  label: string
}

const H = 1
const COS30 = Math.cos(Math.PI / 6)

/**
 * A row of isometric stations joined by arrows: a pipeline, or one encoder
 * block. Data enters at the left and passes through each station in turn.
 * Moving +x and -y by the same amount moves straight right on screen, so the
 * stations sit in a row.
 */
export function IsoPipeline({ stations, active = -1, sublabels = false, skips = [], packet, dimFrom, gap = 3.1, size = 2.6, unit, width, height = 200, origin = [42, 105], label }: IsoPipelineProps) {
  const n = stations.length
  const w = width ?? (unit === undefined ? 680 : Math.round(110 + (n - 1) * gap * unit * 2 * COS30 + 60))
  const u = unit ?? (w - 80) / ((n - 1) * gap * 2 * COS30 + size * 2 * COS30)
  const at = (i: number) => [i * gap, -i * gap] as const
  const p = packet === undefined ? null : Math.max(0, Math.min(n - 1, packet))
  return (
    <IsoStage width={w} height={height} unit={u} origin={origin} label={label}>
      {stations.slice(1).map((_, i) => {
        const [x0, y0] = at(i)
        const [x1, y1] = at(i + 1)
        return <IsoArrow key={i} from={[x0 + size, y0 + 0.3, 0.5]} to={[x1 + 0.3, y1 + size, 0.5]} active={i + 1 === active} />
      })}
      {stations.map((s, i) => {
        const [x, y] = at(i)
        return (
          <IsoBlock
            key={s.id ?? s.label}
            x={x}
            y={y}
            w={size}
            d={size}
            h={H}
            label={s.label}
            sublabel={sublabels ? s.sub : undefined}
            active={i === active}
            dim={dimFrom !== undefined && i >= dimFrom}
            tone={s.tone ?? 'paper'}
          />
        )
      })}
      {skips.map(([a, b]) => {
        const [x0, y0] = at(a)
        const [x1, y1] = at(b)
        const lift = H + 1.5
        return (
          <g key={`${a}-${b}`}>
            <IsoArrow from={[x0 + size / 2, y0 + size / 2, H]} to={[x0 + size / 2, y0 + size / 2, lift]} dashed />
            <IsoArrow from={[x0 + size / 2, y0 + size / 2, lift]} to={[x1 + size / 2, y1 + size / 2, lift]} dashed active={b === active} />
            <IsoArrow from={[x1 + size / 2, y1 + size / 2, lift]} to={[x1 + size / 2, y1 + size / 2, H + 0.15]} dashed active={b === active} />
            <IsoLabel at={[(x0 + x1) / 2 + size / 2, (y0 + y1) / 2 + size / 2, lift + 0.35]}>skip</IsoLabel>
          </g>
        )
      })}
      {p !== null && <IsoBlock x={p * gap + 0.15} y={-p * gap + 0.15} z={H + 0.05} w={0.7} d={0.7} h={0.45} tone="accent" />}
    </IsoStage>
  )
}
