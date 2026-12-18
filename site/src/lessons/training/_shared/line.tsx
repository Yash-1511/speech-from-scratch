import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { IsoBadge, IsoBlock, IsoBounds, IsoCylinder, IsoDocument, IsoGauge, IsoGpu, IsoModel, IsoServer, IsoSpecTile, IsoStage, IsoTokenTray, IsoWire, Packets, boxAnchor, type AnchorSide, type IsoTone, type Point3 } from '../../../ui'

export type StationKind = 'block' | 'cyl' | 'model' | 'spec' | 'gpu' | 'server' | 'doc' | 'tray'

export interface Station {
  kind: StationKind
  label?: string
  tone?: IsoTone
  icon?: LucideIcon
  caption?: string
  /** Lifted and glowing: the station working in this step. */
  on?: boolean
  /** Faded: bypassed or not reached yet. */
  dim?: boolean
  /** A value pill over the station. */
  badge?: string
  badgeTone?: IsoTone
  /** A bar pill over the station, 0..1 (drawn above the badge when both are set). */
  gauge?: number
  gaugeTone?: IsoTone
  gaugeText?: string
  /** Cylinder fill, 0..1. */
  level?: number
  /** Spectrogram tile data, [time][frequency] 0..1. */
  data?: number[][]
  layers?: number
  /** Which model layer is lit. */
  active?: number
  busy?: boolean
  spin?: number
  /** Block or tile size in grid units. */
  w?: number
  d?: number
  h?: number
  /** Token tray: the tokens, and the one lifted in green. */
  tokens?: string[]
  /** Where the station's centre stands, instead of its place in the row. */
  at?: [number, number]
}

export interface Leg {
  tone?: IsoTone
  /** Packets on this wire: true for 3, or a count. */
  packets?: boolean | number
  shape?: 'dot' | 'square'
  dim?: boolean
  dashed?: boolean
  label?: string
  /** Which stations it joins; the next one in the row by default. */
  from?: number
  to?: number
  elbow?: 'x' | 'y'
  reverse?: boolean
}

interface Placed {
  s: Station
  box: { x: number; y: number; z: number; w: number; d: number; h: number }
  anchor: (side: AnchorSide) => Point3
}

function place(s: Station, cx: number, cy: number): Placed {
  switch (s.kind) {
    case 'cyl': {
      const r = (s.w ?? 1.7) / 2
      const h = s.h ?? 1.3
      return { s, box: { x: cx - r, y: cy - r, z: 0, w: 2 * r, d: 2 * r, h }, anchor: side => IsoCylinder.anchor({ x: cx, y: cy, r, h }, side) }
    }
    case 'model': {
      const w = s.w ?? 2
      const d = s.d ?? 2
      const p = { x: cx - w / 2, y: cy - d / 2, layers: s.layers ?? 3, w, d }
      const H = p.layers * 0.5 - 0.16
      return { s, box: { x: p.x, y: p.y, z: 0, w, d, h: H }, anchor: side => IsoModel.anchor(p, side) }
    }
    case 'spec': {
      const w = s.w ?? 2.6
      const d = s.d ?? 1.4
      const p = { x: cx - w / 2, y: cy - d / 2, w, d }
      return { s, box: { ...p, z: 0, h: 0.18 }, anchor: side => IsoSpecTile.anchor(p, side) }
    }
    case 'gpu': {
      const p = { x: cx - 1.15, y: cy - 0.19 }
      return { s, box: { ...p, z: 0, w: 2.3, d: 0.38, h: 0.9 }, anchor: side => IsoGpu.anchor(p, side) }
    }
    case 'server': {
      const p = { x: cx - 0.62, y: cy - 0.58 }
      return { s, box: { ...p, z: 0, w: 1.25, d: 1.15, h: 2.1 }, anchor: side => IsoServer.anchor(p, side) }
    }
    case 'tray': {
      const tokens = s.tokens ?? []
      const w = tokens.length * 0.95 + 0.35
      const p = { x: cx - w / 2, y: cy - 0.6, tokens }
      return { s, box: { x: p.x, y: p.y, z: 0, w, d: 1.2, h: 0.6 }, anchor: side => IsoTokenTray.anchor(p, side) }
    }
    case 'doc': {
      const p = { x: cx - 0.75, y: cy - 0.55 }
      return { s, box: { ...p, z: 0, w: 1.5, d: 1.1, h: 0.05 }, anchor: side => IsoDocument.anchor(p, side) }
    }
    default: {
      const w = s.w ?? 1.5
      const d = s.d ?? 1.5
      const box = { x: cx - w / 2, y: cy - d / 2, z: s.on ? 0.15 : 0, w, d, h: s.h ?? 0.9 }
      return { s, box, anchor: (side: AnchorSide) => boxAnchor(box, side) }
    }
  }
}

function Draw({ p }: { p: Placed }) {
  const { s, box } = p
  const tone = s.tone ?? 'sand'
  switch (s.kind) {
    case 'cyl':
      return <IsoCylinder x={box.x + box.w / 2} y={box.y + box.d / 2} r={box.w / 2} h={box.h} tone={tone} level={s.level} icon={s.icon} label={s.label} glow={s.on} dim={s.dim} rings={2} />
    case 'model':
      return (
        <g opacity={s.dim ? 0.4 : 1}>
          <IsoModel x={box.x} y={box.y} w={box.w} d={box.d} layers={s.layers ?? 3} tone={tone} active={s.active ?? (s.on ? (s.layers ?? 3) - 1 : -1)} label={s.label} />
        </g>
      )
    case 'spec':
      return (
        <g opacity={s.dim ? 0.4 : 1}>
          <IsoSpecTile x={box.x} y={box.y} w={box.w} d={box.d} data={s.data} label={s.label} />
        </g>
      )
    case 'gpu':
      return (
        <g opacity={s.dim ? 0.4 : 1}>
          <IsoGpu x={box.x} y={box.y} tone={tone} busy={s.busy ?? s.on} spin={s.spin} label={s.label} />
        </g>
      )
    case 'server':
      return (
        <g opacity={s.dim ? 0.4 : 1}>
          <IsoServer x={box.x} y={box.y} tone={tone} busy={s.busy ?? s.on} label={s.label} />
        </g>
      )
    case 'tray':
      return (
        <g opacity={s.dim ? 0.4 : 1}>
          <IsoTokenTray x={box.x} y={box.y} tokens={s.tokens ?? []} tone={tone} active={s.active} label={s.label} />
        </g>
      )
    case 'doc':
      return (
        <g opacity={s.dim ? 0.4 : 1}>
          <IsoDocument x={box.x} y={box.y} tone={tone} label={s.label} highlight={s.on ? [1, 3] : []} />
        </g>
      )
    default:
      return <IsoBlock {...box} tone={tone} icon={s.icon} caption={s.caption} active={s.on} dim={s.dim} />
  }
}

export interface LineMachineProps {
  stations: Station[]
  /** One per gap in the row (or with explicit from/to). Missing legs are plain wires. */
  legs?: (Leg | undefined)[]
  /** Grid units between station centres along the row. */
  step?: number
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  unit?: number
  label: string
  /** Extra grid points to keep in the frame, e.g. room for badges that come and go. */
  frame?: Point3[]
  /** Anything else to draw on top, in the same grid. */
  children?: ReactNode
}

/**
 * A machine as a row of stations that reads left to right on screen, joined by
 * wires that carry packets. Stations sit on the row unless they give their own
 * `at`; legs join neighbours unless they name `from` and `to`.
 */
export function LineMachine({ stations, legs = [], step = 3.2, playing, stepKey, width = 640, height = 170, unit = 20, label, frame, children }: LineMachineProps) {
  const placed = stations.map((s, i) => place(s, s.at?.[0] ?? i * step, s.at?.[1] ?? -i * step))
  const routes = (legs.length ? legs : stations.slice(1).map(() => undefined)).map((leg, i) => {
    const a = placed[leg?.from ?? i]
    const b = placed[leg?.to ?? i + 1]
    if (!a || !b) return null
    return { leg: leg ?? {}, route: { from: a.anchor('out'), to: b.anchor('in'), elbow: leg?.elbow } }
  })
  const bounds: Point3[] = placed.flatMap(({ box }) => [
    [box.x, box.y + box.d, 0] as Point3,
    [box.x + box.w, box.y, box.h + 1.8] as Point3,
    [box.x + box.w, box.y + box.d, 0] as Point3,
    [box.x, box.y, box.h + 1.8] as Point3,
  ])
  return (
    <FitStage bounds={[...bounds, ...(frame ?? [])]} width={width} height={height} unit={unit} label={label}>
      {placed.map((p, i) => (
        <Draw key={i} p={p} />
      ))}
      {routes.map((r, i) => r && <IsoWire key={i} {...r.route} tone={r.leg.tone} dim={r.leg.dim} dashed={r.leg.dashed} label={r.leg.label} />)}
      {routes.map(
        (r, i) =>
          r &&
          r.leg.packets && <Packets key={i} {...r.route} tone={r.leg.tone ?? 'blue'} count={r.leg.packets === true ? 3 : r.leg.packets} shape={r.leg.shape} size={4} reverse={r.leg.reverse} playing={playing} stepKey={stepKey} duration={1800} />,
      )}
      {placed.map(({ s, box }, i) => {
        const top: Point3 = [box.x + box.w / 2, box.y + box.d / 2, box.h + (s.on ? 0.15 : 0)]
        // A block's name sits on top of it, the badge above that: wires run straight between the stations' sides, clear of both.
        const named = s.kind === 'block' && Boolean(s.label)
        const badgeDy = (named ? -44 : -18) - (s.gauge !== undefined ? 26 : 0) - (s.kind === 'tray' ? 34 : 0)
        return (
          <g key={i} opacity={s.kind === 'block' && s.dim ? 0.6 : 1}>
            {s.kind === 'block' && s.label && <IsoBadge at={top} dy={-18} value={s.label} size={12} />}
            {s.badge && <IsoBadge at={top} dy={badgeDy} value={s.badge} tone={s.badgeTone} />}
            {s.gauge !== undefined && <IsoGauge at={top} dy={named ? -44 : -18} value={s.gauge} tone={s.gaugeTone} text={s.gaugeText} />}
          </g>
        )
      })}
      {children}
    </FitStage>
  )
}

const COS30 = Math.cos(Math.PI / 6)

/** Screen px kept around a framed scene for the pills that hang off its objects. */
const FRAME_PAD = 34

/**
 * The stage height at which a scene framed by these grid points, plus the pad
 * for its pills, fills the stage's width. A fitted stage keeps its shape, so a
 * stage taller than its scene leaves empty canvas left and right.
 */
export function frameHeight(points: Point3[], width: number, maxHeight: number, unit: number) {
  const xs = points.map(([x, y]) => (x - y) * COS30 * unit)
  const ys = points.map(([x, y, z = 0]) => ((x + y) * 0.5 - z) * unit)
  const w = Math.max(...xs) - Math.min(...xs) + 2 * FRAME_PAD
  const h = Math.max(...ys) - Math.min(...ys) + 2 * FRAME_PAD
  return Math.min(maxHeight, Math.round((width * h) / w))
}

export interface FitStageProps {
  /** Grid points that frame the scene. */
  bounds: Point3[]
  width?: number
  /** The tallest the stage may be; it is shorter when the scene is wide. */
  height?: number
  unit?: number
  label: string
  children: ReactNode
}

/** An IsoStage framed on `bounds`, no taller than the scene needs, so the scene fills its width. */
export function FitStage({ bounds, width = 640, height = 200, unit = 20, label, children }: FitStageProps) {
  return (
    <IsoStage width={width} height={frameHeight(bounds, width, height, unit)} unit={unit} fit pad={0} label={label}>
      <IsoBounds points={bounds} pad={FRAME_PAD} />
      {children}
    </IsoStage>
  )
}
