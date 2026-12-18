import { ArrowRightFromLine, AudioLines, Eye, Grid3x3, Layers, Plus, Rows3, SlidersHorizontal, Waves, Zap, type LucideIcon } from 'lucide-react'
import { useContext } from 'react'
import { IsoBadge, IsoBlock, IsoBounds, IsoStage, IsoBox, IsoModel, IsoSpecTile, IsoWire, Packets, TextScale, boxAnchor, readable, useIso, type IsoTone, type LegacyTone, type Point3, type IsoStageProps } from '../../../ui'
import { useFitHeight } from '../../../ui/fit'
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
 * The encoders module's machines. Blue squares are frames travelling along the
 * wires; the module colours stay the same in every lesson: pink attention,
 * blue feed-forward, teal convolution, sand norms, green skips (the input added back).
 */

/** A [time][feature] grid shrunk to `cols` × `rows` cells for an IsoSpecTile. */
export function shrink(grid: number[][], cols: number, rows: number) {
  const T = grid.length
  const F = grid[0]?.length ?? 0
  return Array.from({ length: cols }, (_, c) => {
    const t0 = Math.floor((c / cols) * T)
    const t1 = Math.max(t0 + 1, Math.floor(((c + 1) / cols) * T))
    return Array.from({ length: rows }, (_, r) => {
      const f0 = Math.floor((r / rows) * F)
      const f1 = Math.max(f0 + 1, Math.floor(((r + 1) / rows) * F))
      let m = 0
      for (let t = t0; t < t1; t++) for (let f = f0; f < f1; f++) m = Math.max(m, grid[t][f])
      return m
    })
  })
}

const fps = (f: number) => {
  const v = 100 / f
  return `${Number.isInteger(v) ? v : v.toFixed(1)}/s`
}

const TILE = { x: 0, y: 0, w: 2.6, d: 1.7 }
const CG = 3.1
const conv = (i: number) => ({ x: 4.2 + i * CG, y: -2.2 - i * CG, w: 1.3, d: 1.3, h: 1 })

export interface FrontEndProps {
  /** Spectrogram cells for the tile, [time][feature] 0..1. */
  tile: number[][]
  /** 1, 2, 4 or 8: how many of the three stride-2 layers are switched on. */
  factor: number
  /** Station lit now: 0 features, 1–3 the convolutions, 4 the linear layer, 5 the encoder. */
  active?: number
  /** Leave out the convolutions entirely (the raw 100 frames a second). */
  bare?: boolean
  /** A value pinned over the encoder, such as its attention pairs. */
  badge?: string
  badgeTone?: IsoTone
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}

/**
 * Features on the left, up to three stride-2 convolutions, a linear layer and
 * the encoder. Each switched-on convolution halves the frames, so fewer blue
 * squares leave it than enter it; pills give the frames a second after each.
 */
export function FrontEnd({ tile, factor, active = -1, bare = false, badge, badgeTone, playing, stepKey, height = 160, label }: FrontEndProps) {
  const on = Math.round(Math.log2(factor))
  const convs = bare ? 0 : 3
  const lin = conv(convs)
  const enc = { x: conv(convs + 1).x, y: conv(convs + 1).y - 0.2, layers: 4, w: 1.7, d: 1.7, layerH: 0.26, gap: 0.12 }
  const stations = [...Array.from({ length: convs }, (_, i) => conv(i)), lin]
  const routes = [
    { from: IsoSpecTile.anchor(TILE, 'out'), to: boxAnchor(stations[0], 'in', 0.4) },
    ...stations.slice(1).map((s, i) => ({ from: boxAnchor(stations[i], 'out', 0.4), to: boxAnchor(s, 'in', 0.4) })),
    { from: boxAnchor(lin, 'out', 0.4), to: IsoModel.anchor(enc, 'in') },
  ]
  const passed = (j: number) => Math.min(j, on)
  const encTop: Point3 = [enc.x + enc.w / 2, enc.y + enc.d / 2, 1.6]
  return (
    <FitStage width={640} height={height} unit={20} fit pad={10} label={label}>
      <IsoBounds points={[[TILE.x, TILE.y + TILE.d, 0], [TILE.x, TILE.y, 1.2], [enc.x + enc.w + 1.4, enc.y - 1.4, badge ? 3.2 : 2.1], [enc.x + enc.w, enc.y + enc.d, 0]]} pad={18} />
      <IsoSpecTile {...TILE} data={tile} />
      <IsoBadge at={[TILE.x + TILE.w / 2, TILE.y + TILE.d / 2, 0.3]} dy={-22} value="log-mel · 100/s" />
      {Array.from({ length: convs }, (_, i) => (
        <IsoBlock key={i} {...conv(i)} tone="blue" icon={Grid3x3} sublabel="stride 2" dim={i >= on && active !== i + 1} active={active === i + 1} />
      ))}
      <IsoBlock {...lin} tone="sand" icon={Rows3} sublabel="linear" active={active === 4} />
      <IsoModel {...enc} tone="blue" active={active === 5 ? 1 : -1} label="encoder" />
      {routes.map((r, j) => (
        <g key={j}>
          <IsoWire {...r} elbow="x" tone="blue" />
          <Packets {...r} elbow="x" tone="blue" shape="square" size={3.6} count={Math.max(1, 8 >> passed(j))} playing={playing} stepKey={stepKey} duration={1800} />
        </g>
      ))}
      {Array.from({ length: convs }, (_, i) =>
        i < on ? <IsoBadge key={i} at={[conv(i).x + 0.65, conv(i).y + 0.65, 1]} dy={-22} value={fps(2 ** (i + 1))} tone={active === i + 1 ? 'green' : 'blue'} /> : null,
      )}
      {badge && <IsoBadge at={encTop} dy={-16} value={badge} tone={badgeTone} leader />}
    </FitStage>
  )
}

export interface BlockStation {
  id?: string
  label: string
  sub?: string
  tone?: IsoTone | LegacyTone
}

/** How each kind of station looks, by its id. */
function look(s: BlockStation): { icon: LucideIcon; tone: IsoTone } {
  const id = s.id ?? ''
  if (id.startsWith('att')) return { icon: Eye, tone: 'pink' }
  if (id.startsWith('ff')) return { icon: Zap, tone: 'blue' }
  if (id.startsWith('conv') || id === 'dw') return { icon: Waves, tone: 'teal' }
  if (id.startsWith('add')) return { icon: Plus, tone: 'green' }
  if (id.startsWith('n') || id === 'bn') return { icon: SlidersHorizontal, tone: 'sand' }
  if (id === 'in') return { icon: AudioLines, tone: 'blue' }
  if (id === 'out') return { icon: ArrowRightFromLine, tone: 'blue' }
  return { icon: Layers, tone: 'sand' }
}

export interface BlockMachineProps {
  stations: BlockStation[]
  /** Skip connections as [from, to] station indexes: a green wire carries the input over and adds it back. */
  skips?: [number, number][]
  /** The station working now, or -1. */
  active?: number
  /** Where the frames' parcel sits, as a fractional station index. Omit to hide it. */
  packet?: number
  /** A value pinned over the active station. */
  badge?: string
  /** Override a station's tone, for a lesson that marks one station out. */
  tones?: Partial<Record<number, IsoTone>>
  /** Draw the stations as a stack, bottom to top, instead of a row. */
  stack?: boolean
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}

const G = 3.1
const S = 1.45
const H = 0.85

const STACK_W = 10
const STACK_D = 3.6
const STACK_GAP = 0.55
const stackHeight = (s: BlockStation) => {
  const id = s.id ?? ''
  if (id.startsWith('att') || id.startsWith('conv') || id === 'dw') return 1.5
  if (id.startsWith('ff') || id.startsWith('pw') || id === 'glu') return 1.2
  return 0.95
}

/**
 * The same block as a tall stack of slabs: frames enter at the bottom and leave
 * at the top, and the skip connections bow out on the right.
 */
function BlockStack({ stations, skips = [], active = -1, packet, badge, tones = {}, playing, stepKey, height = 190, label }: BlockMachineProps) {
  const hs = stations.map(stackHeight)
  const zs = hs.map((_, i) => hs.slice(0, i).reduce((a, h) => a + h + STACK_GAP, 0))
  const total = zs[zs.length - 1] + hs[hs.length - 1]
  const mid = (i: number) => zs[i] + hs[i] / 2
  const p = packet === undefined ? null : Math.max(0, Math.min(stations.length - 1, packet))
  const at = p === null ? 0 : Math.floor(p)
  const tops = zs.map((z, i) => z + hs[i])
  const pz = p === null ? 0 : tops[at] + (tops[Math.min(at + 1, tops.length - 1)] - tops[at]) * (p - at)
  const bw = badge ? monoWidth(badge, 12) / 2 + 40 : 0
  return (
    <FitStage width={640} height={height} unit={26} fit pad={10} label={label}>
      <IsoBounds points={[[0, STACK_D, 0], [0, 0, total + 0.6], [STACK_W + 1.9, 0, total + 0.6], [STACK_W + (badge ? 8 : 1.5), 0, 0], [STACK_W, STACK_D, 0], [-1, STACK_D + 4, 0]]} pad={14} />
      {stations.map((s, i) => {
        const l = look(s)
        return <IsoBlock key={s.id ?? i} x={0} y={0} z={zs[i]} w={STACK_W} d={STACK_D} h={hs[i]} tone={tones[i] ?? l.tone} icon={l.icon} face="top" active={i === active} />
      })}
      {stations.map((s, i) => (
        <IsoBadge key={`n${s.id ?? i}`} at={[0, STACK_D, mid(i)]} dx={-(monoWidth(s.label, 12) / 2 + 34)} value={s.label} tone={i === active ? look(s).tone : undefined} leader />
      ))}
      {skips.map(([a, b]) => {
        const points: Point3[] = [[STACK_W, STACK_D / 2, mid(a)], [STACK_W + 1.5, STACK_D / 2, mid(a)], [STACK_W + 1.5, STACK_D / 2, mid(b)], [STACK_W, STACK_D / 2, mid(b)]]
        return (
          <g key={`${a}-${b}`}>
            <IsoWire from={points[0]} to={points[3]} points={points} tone="green" dashed active={b === active} />
            <Packets from={points[0]} to={points[3]} points={points} tone="green" count={1} size={3.6} playing={playing} stepKey={stepKey} duration={2400} />
          </g>
        )
      })}
      {p !== null && <IsoBox x={STACK_W / 2 - 0.5} y={STACK_D / 2 - 0.5} z={pz + 0.04} w={1} d={1} h={0.4} tone="orange" round={2} />}
      {badge && active >= 0 && <IsoBadge at={[STACK_W, STACK_D / 2, zs[active] + hs[active]]} dx={bw + 36} dy={-8} value={badge} tone={look(stations[active]).tone} leader />}
    </FitStage>
  )
}

/**
 * One encoder block as a row of stations on the bench: frames enter on the
 * left, visit each station in turn and leave on the right. Green dashed wires
 * lift the input over a sub-block and add it back.
 */
export function BlockMachine(props: BlockMachineProps) {
  if (props.stack) return <BlockStack {...props} />
  const { stations, skips = [], active = -1, packet, badge, tones = {}, playing, stepKey, height = 190, label } = props
  const box = (i: number) => ({ x: i * G, y: -i * G, w: S, d: S, h: H })
  const n = stations.length
  const top = (i: number, z: number): Point3 => [i * G + S / 2, -i * G + S / 2, z]
  const lift = H + 1.3
  const p = packet === undefined ? null : Math.max(0, Math.min(n - 1, packet))
  const last = box(n - 1)
  return (
    <FitStage width={640} height={height} unit={16} fit pad={10} label={label}>
      <IsoBounds points={[[0, S, 0], [0, 0, lift + 1.3], [last.x + S, last.y, lift + 1.3], [last.x + S, last.y + S, 0]]} pad={14} />
      {stations.map((s, i) => {
        const l = look(s)
        return <IsoBlock key={s.id ?? i} {...box(i)} tone={tones[i] ?? l.tone} icon={l.icon} sublabel={s.label} active={i === active} />
      })}
      {stations.slice(1).map((_, i) => {
        const r = { from: boxAnchor(box(i), 'out', 0.4), to: boxAnchor(box(i + 1), 'in', 0.4), elbow: 'x' as const }
        return (
          <g key={i}>
            <IsoWire {...r} tone="blue" active={i + 1 === active} />
            <Packets {...r} tone="blue" shape="square" size={3.4} count={2} playing={playing} stepKey={stepKey} duration={1500} />
          </g>
        )
      })}
      {skips.map(([a, b], k) => {
        const up = lift + (k % 2) * 0.55
        const points: Point3[] = [top(a, H), top(a, up), top(b, up), top(b, H + 0.05)]
        return (
          <g key={`${a}-${b}`}>
            <IsoWire from={points[0]} to={points[3]} points={points} tone="green" dashed active={b === active} />
            <Packets from={points[0]} to={points[3]} points={points} tone="green" count={1} size={3.6} playing={playing} stepKey={stepKey} duration={2400} />
          </g>
        )
      })}
      {p !== null && <IsoBox x={p * G + 0.38} y={-p * G + 0.38} z={H + 0.04} w={0.7} d={0.7} h={0.4} tone="orange" round={2} />}
      {badge && active >= 0 && <IsoBadge at={top(active, H)} dy={-34} value={badge} tone={look(stations[active]).tone} leader />}
    </FitStage>
  )
}

export interface EncoderStackProps {
  layers: number
  /** The layer lit now, 0 at the bottom, or -1. */
  active?: number
  /** Pinned beside the stack: the parameters, say. */
  badge?: string
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}

/** Frames climb a stack of identical blocks: in at the bottom, out at the top. */
export function EncoderStack({ layers, active = -1, badge, playing, stepKey, height = 200, label }: EncoderStackProps) {
  const span = 3.4
  const pitch = Math.min(0.5, span / layers)
  const model = { x: 4.4, y: -3.4, layers, w: 2.2, d: 2.2, layerH: pitch * 0.68, gap: pitch * 0.32 }
  const src = { x: 0, y: 0.2, w: 1.2, d: 1.2, h: 0.5 }
  const dst = { x: 10.2, y: -8.2, w: 1.2, d: 1.2, h: 0.5 }
  const into = { from: boxAnchor(src, 'out', 0.5), to: IsoModel.anchor(model, 'in'), elbow: 'x' as const }
  const outTop = IsoModel.anchor(model, 'out')
  const outRoute: Point3[] = [outTop, [dst.x + dst.w / 2, outTop[1], outTop[2]], [dst.x + dst.w / 2, outTop[1], dst.h], boxAnchor(dst, 'in', 0.5)]
  return (
    <FitStage width={640} height={height} unit={20} fit pad={10} label={label}>
      <IsoBounds points={[[0, 1.4, 0], [model.x, model.y, span + 1.2], [dst.x + dst.w, dst.y, 1.2], [dst.x + dst.w, dst.y + dst.d, 0]]} pad={16} />
      <IsoBlock {...src} tone="blue" icon={AudioLines} sublabel="frames in" />
      <IsoModel {...model} tone="blue" active={active} label={`${layers} blocks`} />
      <IsoBlock {...dst} tone="blue" icon={ArrowRightFromLine} sublabel="frames out" />
      <IsoWire {...into} tone="blue" />
      <Packets {...into} tone="blue" shape="square" size={3.4} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoWire from={outRoute[0]} to={outRoute[3]} points={outRoute} tone="blue" />
      <Packets from={outRoute[0]} to={outRoute[3]} points={outRoute} tone="blue" shape="square" size={3.4} playing={playing} stepKey={stepKey} duration={1600} />
      {badge && <IsoBadge at={[model.x + model.w, model.y + model.d / 2, span / 2]} dx={30} value={badge} tone="blue" />}
    </FitStage>
  )
}

export interface AttentionRowProps {
  /** One label per slot, in the order the frames sit now. */
  labels: string[]
  /** The attention weights of the watched frame, one per slot, adding up to 1. */
  weights: number[]
  /** The slot of the frame that is asking. */
  focus: number
  /** How many of the heaviest weights get a wire and a pill. */
  top?: number
  /** 'row' runs straight across the screen; 'diag' runs down to the right, for a narrow column. */
  along?: 'row' | 'diag'
  width?: number
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}

/**
 * The frames in a row on the bench. The asking frame is orange; pink wires
 * bring parts of the frames it attends to most, each pill giving its weight.
 */
export function AttentionRow({ labels, weights, focus, top = 4, along = 'row', width = 640, playing, stepKey, height = 130, label }: AttentionRowProps) {
  const step = 1
  const s = 0.72
  const n = labels.length
  const at = (i: number) => ({ x: i * step, y: along === 'row' ? -i * step : 0 })
  const ranked = weights.map((w, j) => ({ w, j })).filter(r => r.j !== focus).sort((a, b) => b.w - a.w).slice(0, top)
  const heavy = new Set(ranked.map(r => r.j))
  const lift = (d: number) => 2.9 + (3.6 * d) / n
  const maxW = Math.max(...weights)
  const roof = Math.max(1.6, ...ranked.map(r => lift(Math.abs(r.j - focus)))) + 0.7
  const centre = (i: number, z: number): Point3 => [at(i).x + s / 2, at(i).y + s / 2, z]
  const lastX = at(n - 1).x + s
  // Room above the roof for the row of pills.
  const sky = along === 'row' ? roof + 2.2 : roof
  return (
    <FitStage width={width} height={height} unit={20} fit pad={10} label={label}>
      <IsoBounds points={[[0, s, 0], [0, 0, sky], [lastX, at(n - 1).y, sky], [lastX, at(n - 1).y + s, 0]]} pad={14} />
      {labels.map((_, i) => {
        const h = 0.4 + 1.8 * (weights[i] / maxW)
        return <IsoBox key={i} {...at(i)} z={0} w={s} d={s} h={h} tone={i === focus ? 'orange' : heavy.has(i) ? 'pink' : 'sand'} round={2} shadow={false} />
      })}
      {ranked.map(({ j }) => {
        const up = lift(Math.abs(j - focus))
        const h = (i: number) => 0.4 + 1.8 * (weights[i] / maxW)
        const points: Point3[] = [centre(j, h(j)), centre(j, up), centre(focus, up), centre(focus, h(focus) + 0.05)]
        return (
          <g key={j}>
            <IsoWire from={points[0]} to={points[3]} points={points} tone="pink" />
            <Packets from={points[0]} to={points[3]} points={points} tone="pink" count={2} size={3.6} playing={playing} stepKey={stepKey} duration={1800} />
          </g>
        )
      })}
      <WeightPills along={along} ends={[[0, s, 0], [lastX, at(n - 1).y, 0]]} pills={ranked.map(({ j, w }) => ({ at: centre(j, lift(Math.abs(j - focus))), text: `${labels[j]} ${Math.round(w * 100)}%` }))} />
      <IsoBadge at={centre(focus, 0.4 + 1.8 * (weights[focus] / maxW))} dy={26} value={`asks: ${labels[focus]}`} tone="orange" />
    </FitStage>
  )
}

/**
 * Centres as close to `want` as they can be while keeping `size` apart plus
 * `gap`, in the same order: pushed apart left to right, then shifted back,
 * and kept between `lo` and `hi` when they fit.
 */
function spread(want: number[], size: number[], gap: number, lo = -Infinity, hi = Infinity) {
  const order = want.map((_, i) => i).sort((a, b) => want[a] - want[b])
  const pos = [...want]
  order.forEach((i, k) => {
    if (k > 0) pos[i] = Math.max(want[i], pos[order[k - 1]] + (size[order[k - 1]] + size[i]) / 2 + gap)
  })
  const back = want.reduce((sum, v, i) => sum + pos[i] - v, 0) / want.length
  const out = pos.map(p => p - back)
  const under = lo - Math.min(...out.map((p, i) => p - size[i] / 2))
  const over = Math.max(...out.map((p, i) => p + size[i] / 2)) - hi
  const shift = under > 0 ? under : over > 0 ? -over : 0
  return out.map(p => p + shift)
}

/**
 * The weight pills of an attention row, laid out on screen so they never
 * touch: in a row above the frames, or in a column beside a diagonal strip,
 * each with a leader to its frame.
 */
function WeightPills({ pills, along, ends }: { pills: { at: Point3; text: string }[]; along: 'row' | 'diag'; ends: [Point3, Point3] }) {
  const { project } = useIso()
  const fs = readable(12, useContext(TextScale) ?? 1)
  const h = fs + 12
  const w = pills.map(p => p.text.length * fs * 0.6 + 20)
  const pts = pills.map(p => project(p.at))
  if (!pts.length) return null
  const place =
    along === 'row'
      ? (() => {
          const y = Math.min(...pts.map(p => p[1])) - 16 - h / 2
          const [lo, hi] = ends.map(e => project(e)[0]).sort((a, b) => a - b)
          const xs = spread(pts.map(p => p[0]), w, 6, lo, hi)
          return pts.map((_, i) => [xs[i], y])
        })()
      : (() => {
          const x = Math.max(...pts.map(p => p[0])) + 28 + Math.max(...w) / 2
          const ys = spread(pts.map(p => p[1]), w.map(() => h), 5)
          return pts.map((_, i) => [x, ys[i]])
        })()
  return (
    <>
      {pills.map((p, i) => (
        <IsoBadge key={i} at={p.at} dx={place[i][0] - pts[i][0]} dy={place[i][1] - pts[i][1]} value={p.text} tone="pink" leader />
      ))}
    </>
  )
}

export interface WindowRowProps {
  /** How many frames stand in the row. */
  n: number
  /** The frame being written now. */
  centre: number
  /** Frames each side that feed it: the convolution's reach. */
  half: number
  /** 'back' reads only the frames before it. */
  side?: 'both' | 'back'
  /** Pinned over the window. */
  badge?: string
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}

/**
 * A convolution window on the row of frames: the teal tray holds the frames
 * that feed the orange one, and teal packets slide in from both ends.
 */
export function WindowRow({ n, centre, half, side = 'both', badge, playing, stepKey, height = 120, label }: WindowRowProps) {
  const s = 0.62
  const at = (i: number) => ({ x: i * 0.8, y: -i * 0.8 })
  const a = Math.max(0, centre - half)
  const b = side === 'back' ? centre : Math.min(n - 1, centre + half)
  const mid = (i: number): Point3 => [at(i).x + s / 2, at(i).y + s / 2, 0.8]
  const last = at(n - 1)
  return (
    <FitStage width={640} height={height} unit={15} fit pad={10} label={label}>
      <IsoBounds points={[[0, s + 0.3, 0], [0, 0, 3.6], [last.x + s, last.y, 3.6], [last.x + s + 0.3, last.y + s, 0]]} pad={12} />
      {Array.from({ length: b - a + 1 }, (_, k) => (
        <IsoBox key={`t${k}`} x={at(a + k).x - 0.09} y={at(a + k).y - 0.09} z={0} w={s + 0.18} d={s + 0.18} h={0.12} tone="teal" round={2} shadow={false} />
      ))}
      {Array.from({ length: n }, (_, i) => (
        <IsoBox key={i} {...at(i)} z={0.12} w={s} d={s} h={i === centre ? 1.7 : 1.1} tone={i === centre ? 'orange' : i >= a && i <= b ? 'teal' : 'sand'} round={2} shadow={false} />
      ))}
      {a < centre && <Packets from={mid(a)} to={mid(centre)} tone="teal" count={2} size={3.6} playing={playing} stepKey={stepKey} duration={1400} />}
      {b > centre && <Packets from={mid(b)} to={mid(centre)} tone="teal" count={2} size={3.6} playing={playing} stepKey={stepKey} duration={1400} />}
      {badge && <IsoBadge at={[at(centre).x + s / 2, at(centre).y + s / 2, 0.55]} dy={-26} value={badge} tone="teal" leader />}
    </FitStage>
  )
}
