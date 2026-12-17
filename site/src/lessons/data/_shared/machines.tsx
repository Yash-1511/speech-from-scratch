import type { LucideIcon } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoBounds, IsoStage, IsoCylinder, IsoDocument, IsoGpu, IsoMicrophone, IsoTalker, IsoWaveRibbon, IsoWire, Packets, boxAnchor, type IsoTone, type Point3, type IsoStageProps } from '../../../ui'
import { useFitHeight } from '../../../ui/fit'


/**
 * Strips are drawn this much taller than the height a step asks for, so their
 * labels stay readable; on a short window the stage shrinks them (`data-fit`)
 * along with the charts.
 */
const ROOM = 1.6

/** An IsoStage the lesson stage can shrink to fit the window. */
export function FitStage({ height = 200, ...rest }: IsoStageProps) {
  const h = useFitHeight(Math.round(height * ROOM))
  return (
    <div data-fit>
      <IsoStage {...rest} height={h} />
    </div>
  )
}

/**
 * The data module's machines. Teal is the module's tone: raw audio and data
 * travel as teal dots, labels as pink squares, what a filter keeps is green
 * and what it drops is orange.
 */

export type StationKind = 'block' | 'cylinder' | 'doc' | 'gpu' | 'talker' | 'mic' | 'ribbon'

export interface LineStation {
  kind: StationKind
  label?: string
  tone?: IsoTone
  icon?: LucideIcon
  /** A value pinned above the station. */
  badge?: string
  badgeTone?: IsoTone
  /** For a cylinder: how full, 0..1. For a ribbon: how much is printed. */
  level?: number
  /** For a cylinder: its height, to scale with what it holds. */
  h?: number
  /** For a ribbon: the waveform. */
  samples?: number[]
  /** For a document: lines drawn in the tone's ink. */
  highlight?: number[]
  dim?: boolean
}

export interface LineLink {
  tone?: IsoTone
  shape?: 'dot' | 'square'
  count?: number
  dashed?: boolean
}

export interface StationLineProps {
  stations: LineStation[]
  /** One entry per gap between stations; the default is teal dots. */
  links?: LineLink[]
  /** The station working now, or -1. */
  active?: number
  /** A bin in front of station `at` that catches what it drops. */
  drop?: { at: number; label: string; count?: number; badge?: string }
  gap?: number
  /** A short strip above a chart: only the working station keeps its name (the legend names the rest), so the values stay readable. */
  compact?: boolean
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}

const SIZE: Record<StationKind, number> = { block: 1.3, cylinder: 1.6, doc: 1.5, gpu: 1.5, talker: 1, mic: 1, ribbon: 3 }

function anchorOf(s: LineStation, x: number, y: number, side: 'in' | 'out'): Point3 {
  switch (s.kind) {
    case 'cylinder':
      return IsoCylinder.anchor({ x: x + 0.8, y: y + 0.8, r: 0.8, h: s.h ?? 1.3 }, side, 0.35)
    case 'doc':
      return IsoDocument.anchor({ x, y }, side)
    case 'gpu':
      return IsoGpu.anchor({ x, y }, side)
    case 'talker':
      return IsoTalker.anchor({ x: x + 0.5, y: y + 0.5, size: 0.85 }, side)
    case 'mic':
      return IsoMicrophone.anchor({ x: x + 0.5, y: y + 0.5, size: 0.9 }, side)
    case 'ribbon':
      return IsoWaveRibbon.anchor({ x, y, length: 3, depth: 1 }, side)
    default:
      return boxAnchor({ x, y, w: 1.3, d: 1.3, h: 1 }, side, 0.4)
  }
}

function topOf(s: LineStation, x: number, y: number): Point3 {
  const half = SIZE[s.kind] / 2
  const h = s.kind === 'cylinder' ? (s.h ?? 1.3) : s.kind === 'block' ? 1 : s.kind === 'talker' ? 1.7 : s.kind === 'mic' ? 1.3 : s.kind === 'gpu' ? 0.9 : 0.2
  return s.kind === 'cylinder' ? [x + 0.8, y + 0.8, h] : [x + half, y + half, h]
}

function Station({ s, x, y, on }: { s: LineStation; x: number; y: number; on: boolean }) {
  switch (s.kind) {
    case 'cylinder':
      return <IsoCylinder x={x + 0.8} y={y + 0.8} r={0.8} h={s.h ?? 1.3} tone={s.tone ?? 'teal'} level={s.level} rings={2} icon={s.icon} label={s.label} glow={on} dim={s.dim} />
    case 'doc':
      return <IsoDocument x={x} y={y} tone={s.tone ?? 'pink'} lines={5} highlight={s.highlight} label={s.label} />
    case 'gpu':
      return <IsoGpu x={x} y={y} tone={s.tone ?? 'green'} busy={on} label={s.label} />
    case 'talker':
      return <IsoTalker x={x + 0.5} y={y + 0.5} size={0.85} tone={s.tone ?? 'orange'} label={s.label} />
    case 'mic':
      return <IsoMicrophone x={x + 0.5} y={y + 0.5} size={0.9} live={on} label={s.label} />
    case 'ribbon':
      return <IsoWaveRibbon x={x} y={y} length={3} depth={1} tone={s.tone ?? 'teal'} samples={s.samples} progress={s.level ?? 1} label={s.label} />
    default:
      return <IsoBlock x={x} y={y} w={1.3} d={1.3} h={1} tone={s.tone ?? 'sand'} icon={s.icon} label={s.icon ? undefined : s.label} sublabel={s.icon ? s.label : undefined} active={on} dim={s.dim} />
  }
}

/**
 * Stations in a row on the bench, left to right, joined by wires that carry
 * packets. Each station is a real object (a dataset cylinder, a GPU, a
 * transcript), and an optional bin in front of one of them catches what it drops.
 */
export function StationLine({ stations, links = [], active = -1, drop, gap = 1.3, compact = false, playing, stepKey, height = 150, label }: StationLineProps) {
  // Each station sits a fixed distance on from the last, measured along the row.
  const pos: { x: number; y: number }[] = [{ x: 0, y: 0 }]
  stations.slice(1).forEach((s, i) => {
    const step = SIZE[stations[i].kind] * 0.6 + gap + (compact ? 1 : 0) + SIZE[s.kind] * 0.4
    pos.push({ x: pos[i].x + step, y: pos[i].y - step })
  })
  const roof = compact ? 1.7 : 2.3
  const routes = stations.slice(1).map((s, i) => ({ from: anchorOf(stations[i], pos[i].x, pos[i].y, 'out'), to: anchorOf(s, pos[i + 1].x, pos[i + 1].y, 'in') }))
  const last = pos[pos.length - 1]
  const lastSize = SIZE[stations[stations.length - 1].kind]
  const bin = drop ? { x: pos[drop.at].x + 4, y: pos[drop.at].y + 3.4, r: 0.7, h: 0.8 } : null
  const binRoute: Point3[] | null =
    drop && bin
      ? (() => {
          const start = anchorOf(stations[drop.at], pos[drop.at].x, pos[drop.at].y, 'out')
          const z = Math.min(start[2] ?? 0, 0.4)
          return [[start[0], start[1], z], [bin.x, start[1], z], [bin.x, bin.y - bin.r, z]]
        })()
      : null
  return (
    <FitStage width={640} height={height} unit={compact ? 12 : 18} fit pad={10} label={label}>
      <IsoBounds points={[[0, lastSize, 0], [0, 0, roof], [last.x + lastSize, last.y, roof], [last.x + lastSize, last.y + lastSize, 0], ...(bin ? [[bin.x + 0.8, bin.y + 0.8, 0] as Point3] : [])]} pad={compact ? 8 : 14} />
      {stations.map((s, i) => (
        <Station key={i} s={compact && i !== active ? { ...s, label: undefined } : s} {...pos[i]} on={i === active} />
      ))}
      {routes.map((r, i) => {
        const l = links[i] ?? {}
        return (
          <g key={i}>
            <IsoWire {...r} elbow="x" tone={l.tone ?? 'teal'} dashed={l.dashed} active={i + 1 === active} />
            <Packets {...r} elbow="x" tone={l.tone ?? 'teal'} shape={l.shape ?? 'dot'} size={l.shape === 'square' ? 3.6 : 4} count={l.count ?? 3} playing={playing} stepKey={stepKey} duration={1800} />
          </g>
        )
      })}
      {drop && bin && binRoute && (
        <g>
          <IsoCylinder x={bin.x} y={bin.y} r={bin.r} h={bin.h} tone="orange" label={compact ? undefined : drop.label} />
          <IsoWire from={binRoute[0]} to={binRoute[2]} points={binRoute} tone="orange" dashed />
          {(drop.count ?? 1) > 0 && <Packets from={binRoute[0]} to={binRoute[2]} points={binRoute} tone="orange" count={drop.count ?? 1} playing={playing} stepKey={stepKey} duration={2000} />}
          {drop.badge && <IsoBadge at={[bin.x, bin.y, bin.h]} dy={-14} dx={30} value={drop.badge} tone="orange" />}
        </g>
      )}
      {stations.map((s, i) =>
        s.badge ? <IsoBadge key={`b${i}`} at={topOf(s, pos[i].x, pos[i].y)} dy={-16} value={s.badge} tone={s.badgeTone ?? (i === active ? 'green' : undefined)} /> : null,
      )}
    </FitStage>
  )
}

export interface ShelfItem {
  name: string
  /** Hours (or any amount); null hides the cylinder behind a question mark. */
  value: number | null
  text: string
  tone?: IsoTone
}

/**
 * Datasets as cylinders on a shelf, their heights to scale with what they hold
 * (on a log scale when the amounts span powers of ten). Click one to pick it.
 */
export function DatasetShelf({ items, max, min = 1, scale = 'linear', selected, onSelect, height = 150, label }: { items: ShelfItem[]; max: number; min?: number; scale?: 'log' | 'linear'; selected?: string; onSelect?: (name: string) => void; height?: number; label: string }) {
  const H = 3
  const tall = (v: number) => Math.max(0.12, scale === 'log' ? (H * Math.log10(Math.max(min, v) / min)) / Math.log10(max / min) : (H * v) / max)
  const G = 2.3
  const n = items.length
  return (
    <FitStage width={640} height={height} unit={16} fit pad={10} label={label}>
      <IsoBounds points={[[-0.8, 0.8, 0], [-0.8, -0.8, H + 1.2], [(n - 1) * G + 0.8, -(n - 1) * G - 0.8, H + 1.2], [(n - 1) * G + 0.8, -(n - 1) * G + 0.8, 0]]} pad={18} />
      {items.map((it, i) => (
        <g key={it.name} onClick={onSelect ? () => onSelect(it.name) : undefined} style={onSelect ? { cursor: 'pointer' } : undefined}>
          <title>{`${it.name}: ${it.text}`}</title>
          <IsoCylinder x={i * G} y={-i * G} r={0.72} h={it.value === null ? 0.12 : tall(it.value)} tone={it.tone ?? 'teal'} rings={0} glow={selected === it.name} dim={it.value === null} label={it.name} />
        </g>
      ))}
      {items.map((it, i) => (
        <IsoBadge key={`b${it.name}`} at={[i * G, -i * G, it.value === null ? 0.12 : tall(it.value)]} dy={-14} value={it.text} tone={selected === it.name ? 'green' : it.tone} />
      ))}
    </FitStage>
  )
}

/** The loudest sample in each of `n` slices, for printing a recording on a small ribbon. */
export function peaks(x: ArrayLike<number>, n: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = Math.floor((i / n) * x.length)
    const b = Math.max(a + 1, Math.floor(((i + 1) / n) * x.length))
    let m = 0
    for (let k = a; k < b; k++) m = Math.max(m, Math.abs(x[k]))
    return m
  })
}
