import { useContext } from 'react'
import type { LucideIcon } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoBounds, IsoStage, IsoCylinder, IsoDocument, IsoGpu, IsoMicrophone, IsoTalker, IsoWaveRibbon, IsoWire, Packets, TextScale, boxAnchor, readable, type IsoTone, type Point3, type IsoStageProps } from '../../../ui'
import { useFitHeight } from '../../../ui/fit'
import { COS30 } from '../../../ui/Iso'
import { monoWidth } from '../../../ui/IsoParts'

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
 * The font size pills really get in this stage: the kit keeps them at 11 px or
 * more, so a stage drawn small has larger pills in its own units. Call it inside an IsoStage.
 */
export function usePillFont() {
  return readable(12, useContext(TextScale) ?? 1)
}

/** How far along a row (+x and −y together, straight right on screen) a pill of `text` reaches, in grid units. */
export const pillReach = (text: string, font: number, unit: number) => (monoWidth(text, font) + 24) / (2 * COS30 * unit)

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
      return <IsoBlock x={x} y={y} w={1.3} d={1.3} h={1} tone={s.tone ?? 'sand'} icon={s.icon} label={s.icon ? undefined : s.label} active={on} dim={s.dim} />
  }
}

/**
 * Stations in a row on the bench, left to right, joined by wires that carry
 * packets. Each station is a real object (a dataset cylinder, a GPU, a
 * transcript), and an optional bin in front of one of them catches what it drops.
 */
export function StationLine({ compact = false, height = 150, label, ...rest }: StationLineProps) {
  return (
    <FitStage width={640} height={height} unit={compact ? 12 : 18} fit pad={10} label={label}>
      <StationScene compact={compact} label={label} {...rest} />
    </FitStage>
  )
}

function StationScene({ stations, links = [], active = -1, drop, gap = 1.3, compact = false, playing, stepKey }: StationLineProps) {
  const font = usePillFont()
  const reach = (text: string) => pillReach(text, font, compact ? 12 : 18)
  // Each station's widest pill, its name or its badge.
  const wide = stations.map((s, i) => Math.max(s.label && !(compact && i !== active) ? reach(s.label) : 0, s.badge ? reach(s.badge) : 0))
  // Each station sits a fixed distance on from the last, measured along the row, or further when their pills need the room.
  const pos: { x: number; y: number }[] = [{ x: 0, y: 0 }]
  stations.slice(1).forEach((s, i) => {
    const a = SIZE[stations[i].kind]
    const b = SIZE[s.kind]
    const step = Math.max(a * 0.6 + gap + (compact ? 1 : 0) + b * 0.4, (wide[i] + wide[i + 1]) / 2 + 0.25 + (a - b) / 2)
    pos.push({ x: pos[i].x + step, y: pos[i].y - step })
  })
  const firstSize = SIZE[stations[0].kind]
  const over = (i: number) => Math.max(0, wide[i] / 2 - SIZE[stations[i].kind] / 2)
  const unit = compact ? 12 : 18
  // High enough for the tallest station's badge, which floats a pill's height above it.
  const roof = Math.max(compact ? 1.7 : 2.3, ...stations.map((s, i) => (s.badge ? (topOf(s, pos[i].x, pos[i].y)[2] ?? 0) + (font + 26) / unit : 0)))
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
    <>
      <IsoBounds points={[[0, lastSize, 0], [0, 0, roof], [last.x + lastSize, last.y, roof], [last.x + lastSize, last.y + lastSize, 0], [firstSize / 2 - over(0), firstSize / 2 + over(0), 0], [last.x + lastSize / 2 + over(pos.length - 1), last.y + lastSize / 2 - over(pos.length - 1), 0], ...(bin ? [[bin.x + 0.8, bin.y + 0.8, 0] as Point3, [bin.x, bin.y + bin.r, drop?.badge && compact ? -(font + 24) / unit : 0] as Point3] : [])]} pad={compact ? 8 : 14} />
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
          {/* A compact strip names no bin, so its count sits under the bin, clear of the station labels above. */}
          {drop.badge && (compact ? <IsoBadge at={[bin.x, bin.y, 0]} dy={font / 2 + 16} value={drop.badge} tone="orange" /> : <IsoBadge at={[bin.x, bin.y, bin.h]} dy={-14} dx={30} value={drop.badge} tone="orange" />)}
        </g>
      )}
      {stations.map((s, i) =>
        s.kind === 'block' && s.icon && s.label && !(compact && i !== active) ? <IsoBadge key={`n${i}`} at={topOf(s, pos[i].x, pos[i].y)} dy={-(font / 2 + 30)} value={s.label} /> : null,
      )}
      {stations.map((s, i) =>
        s.badge ? <IsoBadge key={`b${i}`} at={topOf(s, pos[i].x, pos[i].y)} dy={-(font / 2 + 12)} value={s.badge} tone={s.badgeTone ?? (i === active ? 'green' : undefined)} /> : null,
      )}
    </>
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
export function DatasetShelf({ height = 150, label, ...rest }: ShelfProps) {
  return (
    <FitStage width={640} height={height} unit={16} fit pad={10} label={label}>
      <ShelfScene label={label} {...rest} />
    </FitStage>
  )
}

interface ShelfProps {
  items: ShelfItem[]
  max: number
  min?: number
  scale?: 'log' | 'linear'
  selected?: string
  onSelect?: (name: string) => void
  height?: number
  label: string
}

function ShelfScene({ items, max, min = 1, scale = 'linear', selected, onSelect }: ShelfProps) {
  // A long shelf is wide, so its cylinders stand taller to use the stage's height.
  const H = items.length > 6 ? 6 : 3
  const tall = (v: number) => Math.max(0.12, scale === 'log' ? (H * Math.log10(Math.max(min, v) / min)) / Math.log10(max / min) : (H * v) / max)
  const n = items.length
  const font = usePillFont()
  // More than three cylinders put every other name and value on a second row, so each row has twice the room.
  const rows = n > 3 ? 2 : 1
  const widest = Math.max(...items.flatMap(it => [it.name, it.text]).map(s => pillReach(s, font, 16))) + 0.3
  const G = Math.max(2.3, widest / rows)
  const r = Math.min(1.3, Math.max(0.72, G * 0.2))
  const end = Math.max(r + 0.1, widest / 2)
  const lift = font + (n > 6 ? 30 : 16)
  const row = (i: number) => (rows > 1 ? i % 2 : 0)
  const spot = (i: number): [number, number] => [i * G, -i * G]
  return (
    <>
      <IsoBounds points={[[-end, end, 0], [-r, -r, H + (24 + rows * lift) / 16], [(n - 1) * G + end, -(n - 1) * G - end, 0], [r, r, -(r * 11 + 14 + rows * lift) / 16]]} pad={10} />
      {items.map((it, i) => (
        <g key={it.name} onClick={onSelect ? () => onSelect(it.name) : undefined} style={onSelect ? { cursor: 'pointer' } : undefined}>
          <title>{`${it.name}: ${it.text}`}</title>
          <IsoCylinder x={spot(i)[0]} y={spot(i)[1]} r={r} h={it.value === null ? 0.12 : tall(it.value)} tone={it.tone ?? 'teal'} rings={0} glow={selected === it.name} dim={it.value === null} />
        </g>
      ))}
      {items.map((it, i) => (
        <g key={`p${it.name}`}>
          <IsoBadge at={[...spot(i), 0]} dy={r * 11 + 8 + lift / 2 + row(i) * lift} value={it.name} leader={row(i) > 0} />
          <IsoBadge at={[...spot(i), it.value === null ? 0.12 : tall(it.value)]} dy={-6 - lift / 2 - row(i) * lift} value={it.text} tone={selected === it.name ? 'green' : it.tone} leader={row(i) > 0} />
        </g>
      ))}
    </>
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
