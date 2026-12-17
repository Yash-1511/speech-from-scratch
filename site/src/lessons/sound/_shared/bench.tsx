import { Cpu, Funnel, Mic, User, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { IsoBadge, IsoBlock, IsoMicrophone, IsoModel, IsoSpeaker, IsoSpecTile, IsoStage, IsoTalker, IsoWaveRibbon, IsoWire, Packets, boxAnchor, range, useIso, type IsoTone, type Point3, type SpectrogramData } from '../../../ui'

/** The loudest sample in each of `n` slices, for drawing a long recording on a small ribbon. */
export function peaks(x: ArrayLike<number>, n: number) {
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i / n) * x.length)
    const b = Math.max(a + 1, Math.floor(((i + 1) / n) * x.length))
    let m = 0
    for (let k = a; k < b; k++) m = Math.max(m, Math.abs(x[k]))
    out.push(m)
  }
  return out
}

const TALKER = { x: 0, y: 1.2, size: 0.85 }
const MIC = { x: 2.6, y: -0.5, size: 0.9 }
const ADC = { x: 4.2, y: -2.4, w: 1.3, d: 1.3, h: 0.9 }
const RIBBON = { x: 6.6, y: -4.6, length: 4.6, depth: 1.1 }

/**
 * The recording bench every sound lesson starts from: a talker, the microphone,
 * the sampler that measures it, and the waveform ribbon it prints. Amber packets
 * are sound in the air, blue squares are samples.
 */
export function RecordBench({ samples, progress = 1, playing, stepKey, rate = '16 000 / s', badge, badgeTone, height = 150, label }: {
  samples: ArrayLike<number>
  /** How much of the ribbon is printed, 0 to 1. */
  progress?: number
  playing: boolean
  stepKey: unknown
  /** The sampler's rate, shown in its pill. */
  rate?: string
  /** A question or value pinned above the ribbon. */
  badge?: string
  badgeTone?: IsoTone
  height?: number
  label: string
}) {
  const air = { from: IsoTalker.anchor(TALKER, 'out'), to: IsoMicrophone.anchor(MIC, 'in'), elbow: 'x' as const }
  const cable = { from: IsoMicrophone.anchor(MIC, 'out'), to: boxAnchor(ADC, 'in', 0.4), elbow: 'x' as const }
  const out = { from: boxAnchor(ADC, 'out', 0.4), to: IsoWaveRibbon.anchor(RIBBON, 'in'), elbow: 'x' as const }
  const top: Point3 = [RIBBON.x + RIBBON.length / 2, RIBBON.y + RIBBON.depth / 2, 0.2]
  return (
    <IsoStage width={640} height={height} unit={30} fit pad={10} label={label}>
      <IsoTalker {...TALKER} speaking={playing} label="you" labelIcon={User} />
      <IsoMicrophone {...MIC} live={playing} label="mic" labelIcon={Mic} />
      <IsoBlock {...ADC} tone="blue" icon={Cpu} sublabel={rate} />
      <IsoWaveRibbon {...RIBBON} samples={Array.from(samples)} progress={progress} label="waveform" />
      <IsoWire {...air} dashed tone="amber" />
      <Packets {...air} tone="amber" playing={playing} stepKey={stepKey} duration={1600} />
      <IsoWire {...cable} />
      <IsoWire {...out} tone="blue" />
      <Packets {...out} tone="blue" shape="square" count={4} size={3.6} playing={playing} stepKey={stepKey} duration={1600} />
      {badge && <IsoBadge at={top} dy={-26} value={badge} tone={badgeTone} leader />}
    </IsoStage>
  )
}

const SOURCE = { x: 0, y: 0, size: 0.9 }
const FILTER = { x: 2.3, y: -2.1, w: 1.2, d: 1.2, h: 0.75 }
const SAMPLER = { x: 4.6, y: -4.3, w: 1.3, d: 1.3, h: 0.9 }
const PLAYBACK = { x: 7.2, y: -6.7, size: 0.9 }

/**
 * A sound goes in on the left, through an optional low-pass filter, into the
 * sampler, and comes out of a speaker on the right. Pills carry the numbers: the
 * tone that went in, the sample rate and the tone that comes back out.
 */
export function SamplerLine({ input, rate, output, outputTone = 'blue', filter, playing, stepKey, height = 100, label }: {
  input: string
  rate: string
  output: string
  /** Blue when the sound came back as it went in, violet when it turned into another one. */
  outputTone?: IsoTone
  /** Leave out for no filter; false draws it switched off. */
  filter?: boolean
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}) {
  const hasFilter = filter !== undefined
  const into = hasFilter ? boxAnchor(FILTER, 'in', 0.45) : boxAnchor(SAMPLER, 'in', 0.45)
  const air = { from: IsoSpeaker.anchor(SOURCE, 'out'), to: into, elbow: 'x' as const }
  const filtered = { from: boxAnchor(FILTER, 'out', 0.45), to: boxAnchor(SAMPLER, 'in', 0.45), elbow: 'x' as const }
  const out = { from: boxAnchor(SAMPLER, 'out', 0.45), to: IsoSpeaker.anchor(PLAYBACK, 'in'), elbow: 'x' as const }
  return (
    <IsoStage width={640} height={height} unit={30} fit pad={8} label={label}>
      <IsoSpeaker {...SOURCE} tone="amber" playing={playing} label="sound in" />
      {hasFilter && <IsoBlock {...FILTER} tone="teal" icon={Funnel} sublabel={filter ? 'low-pass on' : 'filter off'} dim={!filter} />}
      <IsoBlock {...SAMPLER} tone="blue" icon={Cpu} sublabel="sampler" active />
      <IsoSpeaker {...PLAYBACK} tone={outputTone} label="played back" />
      <IsoWire {...air} tone="amber" />
      <Packets {...air} tone="amber" playing={playing} stepKey={stepKey} duration={1500} />
      {hasFilter && <IsoWire {...filtered} tone="amber" />}
      {hasFilter && <Packets {...filtered} tone="amber" playing={playing} stepKey={stepKey} duration={1500} />}
      <IsoWire {...out} tone="blue" />
      <Packets {...out} tone="blue" shape="square" count={4} size={3.6} playing={playing} stepKey={stepKey} duration={1500} />
      <IsoBadge at={[SOURCE.x + 0.4, SOURCE.y + 0.4, 1.3]} dy={-22} value={input} />
      <IsoBadge at={[SAMPLER.x + 0.65, SAMPLER.y + 0.65, 0.9]} dx={-22} dy={-30} value={rate} tone="blue" />
      <IsoBadge at={[PLAYBACK.x + 0.4, PLAYBACK.y + 0.4, 1.3]} dx={24} dy={-20} value={output} tone={outputTone} />
    </IsoStage>
  )
}

/** A two-column step: an object on the left, its chart on the right. */
export function Split({ left, children }: { left: ReactNode; children: ReactNode }) {
  return (
    <div className="snd-split">
      <div className="snd-split-object">{left}</div>
      <div className="snd-split-chart">{children}</div>
    </div>
  )
}

/**
 * A spectrogram shrunk to `cols` × `rows` cells of 0 to 1, for an IsoSpecTile:
 * each cell is the loudest value it covers, scaled between the quietest and the
 * loudest in the whole picture. `maxBin` keeps only the bins below it.
 */
export function tileOf(spec: SpectrogramData, cols: number, rows: number, maxBin = spec.nBins) {
  const [lo, hi] = range(spec)
  const span = hi - lo || 1
  return Array.from({ length: cols }, (_, c) => {
    const f0 = Math.floor((c / cols) * spec.nFrames)
    const f1 = Math.max(f0 + 1, Math.floor(((c + 1) / cols) * spec.nFrames))
    return Array.from({ length: rows }, (_, r) => {
      const b0 = Math.floor((r / rows) * maxBin)
      const b1 = Math.max(b0 + 1, Math.floor(((r + 1) / rows) * maxBin))
      let m = -Infinity
      for (let f = f0; f < f1; f++) for (let b = b0; b < b1; b++) m = Math.max(m, spec.data[f][b])
      return Math.max(0, Math.min(1, (m - lo) / span))
    })
  })
}

/**
 * An invisible frame around grid points, `pad` px out. A fitted IsoStage frames
 * its content's bounds; when a text pill sits at the edge, its measured width
 * changes with the zoom and the framing never settles. A fixed frame keeps it still.
 */
export function Bounds({ points, pad = 24 }: { points: Point3[]; pad?: number }) {
  const { project } = useIso()
  const p = points.map(project)
  const xs = p.map(q => q[0])
  const ys = p.map(q => q[1])
  const x0 = Math.min(...xs) - pad
  const y0 = Math.min(...ys) - pad
  return <rect x={x0} y={y0} width={Math.max(...xs) + pad - x0} height={Math.max(...ys) + pad - y0} fill="none" stroke="none" aria-hidden="true" />
}

export type ChainNode =
  | { kind: 'tile'; data?: number[][]; label: string; progress?: number; badge?: string; badgeTone?: IsoTone; w?: number; d?: number }
  | { kind: 'block'; tone: IsoTone; icon: LucideIcon; label: string; badge?: string; badgeTone?: IsoTone; active?: boolean }
  | { kind: 'ribbon'; samples: number[]; label: string; progress?: number; badge?: string; badgeTone?: IsoTone }
  | { kind: 'model'; label: string; active?: number; badge?: string; badgeTone?: IsoTone }

/** The wire into a node: its packets' tone and shape. */
export interface ChainLink {
  tone: IsoTone
  shape?: 'dot' | 'square'
}

const footprint = (n: ChainNode): [number, number] => (n.kind === 'tile' ? [n.w ?? 3, n.d ?? 2] : n.kind === 'block' ? [1.3, 1.3] : n.kind === 'ribbon' ? [3.4, 1] : [1.9, 1.9])

/**
 * A row of parts joined by wires, reading left to right: spectrogram tiles,
 * blocks, a ribbon or a model, with packets on each wire. `links[i]` is the wire
 * from node i to node i + 1.
 */
export function Chain({ nodes, links, playing, stepKey, height = 170, gap = 1.5, label }: { nodes: ChainNode[]; links: ChainLink[]; playing: boolean; stepKey: unknown; height?: number; gap?: number; label: string }) {
  let cursor = 0
  const placed = nodes.map(n => {
    const [w, d] = footprint(n)
    const at = { x: cursor, y: -cursor - d / 2, w, d, h: n.kind === 'block' ? 1 : n.kind === 'model' ? 1.8 : 0.18 }
    cursor += w + gap
    return { n, ...at }
  })
  const anchor = (p: (typeof placed)[number], side: 'in' | 'out'): Point3 => boxAnchor(p, side, p.n.kind === 'model' ? (side === 'in' ? 0.1 : 0.9) : 0.45)
  const routes = placed.slice(1).map((p, i) => ({ from: anchor(placed[i], 'out'), to: anchor(p, 'in'), elbow: 'x' as const }))
  const corners: Point3[] = placed.flatMap(p => [[p.x, p.y + p.d, 0], [p.x + p.w, p.y, p.h + 0.9]] as Point3[])
  return (
    <IsoStage width={640} height={height} unit={30} fit pad={8} label={label}>
      <Bounds points={corners} pad={26} />
      {placed.map(({ n, ...p }, i) => {
        if (n.kind === 'tile') return <IsoSpecTile key={i} x={p.x} y={p.y} w={p.w} d={p.d} data={n.data} progress={n.progress} label={n.label} />
        if (n.kind === 'block') return <IsoBlock key={i} {...p} tone={n.tone} icon={n.icon} sublabel={n.label} active={n.active} />
        if (n.kind === 'ribbon') return <IsoWaveRibbon key={i} x={p.x} y={p.y} length={p.w} depth={p.d} samples={n.samples} progress={n.progress} label={n.label} />
        return <IsoModel key={i} x={p.x} y={p.y} w={p.w} d={p.d} layers={4} tone="blue" active={n.active} label={n.label} />
      })}
      {routes.map((r, i) => (
        <g key={i}>
          <IsoWire {...r} tone={links[i].tone} />
          <Packets {...r} tone={links[i].tone} shape={links[i].shape ?? 'square'} count={2} size={3.8} playing={playing} stepKey={stepKey} duration={1500} />
        </g>
      ))}
      {placed.map(({ n, ...p }, i) => (n.badge ? <IsoBadge key={i} at={[p.x + p.w / 2, p.y + p.d / 2, p.h]} dy={-24} value={n.badge} tone={n.badgeTone} /> : null))}
    </IsoStage>
  )
}
