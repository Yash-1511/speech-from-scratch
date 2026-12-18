import { Check, Database, Gauge, Lock, Network, Repeat, Sigma, SlidersHorizontal, Spline, TrendingDown } from 'lucide-react'
import { useContext, type ReactNode } from 'react'
import { IsoBadge, IsoBlock, IsoBox, IsoCylinder, IsoModel, IsoPlatform, IsoSpecTile, IsoStage, IsoTokenTray, IsoWire, Packets, Pill, TextScale, boxAnchor, readable, useIso, type IsoTone, type Point3 } from '../../../ui'
import type { Net } from './mlp'

/**
 * Layers run left to right on screen (+x, -y); the neurons of one layer stand in
 * a row that runs back to front (+x, +y). `A` is the step between layers, `G`
 * between neurons.
 */
const A = 2.2
const cube = (l: number, last: number) => (l === 0 || l === last ? 0.62 : 0.4)

function place(l: number, j: number, n: number, gap: number): [number, number] {
  const k = j - (n - 1) / 2
  return [l * A + k * gap, -l * A + k * gap]
}

/** Blue for "blue" (a positive value), pink for "pink" (a negative one). */
export const signTone = (v: number): IsoTone => (v >= 0 ? 'blue' : 'pink')

export interface NetMachineProps {
  net: Net
  /** Node values to colour and print, one array per layer (from `forward(...).acts`). */
  acts?: Float64Array[]
  /** Per-weight values to draw instead of the weights, e.g. gradients. */
  edges?: Float64Array[]
  /** Which weight layer is lit; the others fade back. */
  activeLayer?: number
  /** The bend after each hidden layer, shown in a pill above it. */
  bend?: string
  inputLabels?: string[]
  outputLabel?: string
  /** Packets running from the inputs to the output. */
  playing: boolean
  stepKey: unknown
  /** Packets run backwards: the error going from the output to the inputs. */
  backward?: boolean
  width?: number
  height?: number
  label: string
}

/**
 * A small network as a machine on the bench: every neuron is a cube, every weight
 * a line on the floor (blue pushes up, pink pushes down, thicker is bigger), and
 * packets carry the numbers from the inputs on the left to the output on the right.
 */
export function NetMachine({ width = 640, height = 300, label, ...rest }: NetMachineProps) {
  return (
    <IsoStage width={width} height={height} unit={19} fit pad={12} label={label}>
      <NetScene {...rest} />
    </IsoStage>
  )
}

function NetScene({ net, acts, edges, activeLayer, bend, inputLabels, outputLabel, playing, stepKey, backward = false }: Omit<NetMachineProps, 'label' | 'width' | 'height'>) {
  const { project } = useIso()
  // A compact pill's height, so the layer pills can take turns on two rows.
  const pillH = readable(12, useContext(TextScale) ?? 1) + 7
  const sizes = net.sizes
  const last = sizes.length - 1
  const gap = Math.min(0.78, 7.2 / Math.max(...sizes))
  const centre = (l: number, j: number): Point3 => {
    const [x, y] = place(l, j, sizes[l], l === 0 || l === last ? Math.max(gap, 1.1) : gap)
    return [x, y, cube(l, last) / 2]
  }
  const source = edges ?? net.W
  let maxAbs = 1e-9
  for (const w of source) for (const v of w) maxAbs = Math.max(maxAbs, Math.abs(v))

  const lines: ReactNode[] = []
  const strongest: { l: number; i: number; j: number; v: number }[] = []
  source.forEach((w, l) => {
    const nIn = sizes[l]
    const faded = activeLayer !== undefined && activeLayer !== l
    let best = { l, i: 0, j: 0, v: 0 }
    Array.from(w).forEach((v, k) => {
      const j = Math.floor(k / nIn)
      const i = k % nIn
      const t = Math.abs(v) / maxAbs
      if (Math.abs(v) > Math.abs(best.v)) best = { l, i, j, v }
      const [x1, y1] = project(centre(l, i))
      const [x2, y2] = project(centre(l + 1, j))
      lines.push(<line key={`${l}-${k}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={v >= 0 ? 'var(--data-1)' : 'var(--data-2)'} strokeWidth={0.4 + 3 * t} strokeOpacity={(faded ? 0.1 : 0.2) + (faded ? 0.15 : 0.7) * t} strokeLinecap="round" />)
    })
    strongest.push(best)
  })

  const cubes: { key: string; l: number; j: number; depth: number }[] = []
  sizes.forEach((n, l) => {
    for (let j = 0; j < n; j++) {
      const [x, y] = centre(l, j)
      cubes.push({ key: `${l}-${j}`, l, j, depth: x + y })
    }
  })
  cubes.sort((a, b) => a.depth - b.depth)

  return (
    <>
      <g>{lines}</g>
      {cubes.map(({ key, l, j }) => {
        const s = cube(l, last)
        const [x, y] = centre(l, j)
        const a = acts?.[l]?.[j]
        const tone: IsoTone = a === undefined ? 'sand' : signTone(l === last ? a - 0.5 : a)
        const strength = a === undefined ? 1 : Math.min(1, Math.abs(l === last ? (a - 0.5) * 2 : a))
        return (
          <g key={key} opacity={0.45 + 0.55 * strength}>
            <IsoBox x={x - s / 2} y={y - s / 2} z={0} w={s} d={s} h={s} tone={tone} round={2} shadow={false} />
          </g>
        )
      })}
      {strongest.map(({ l, i, j, v }) => {
        const from = centre(l, i)
        const to = centre(l + 1, j)
        const lifted = (p: Point3): Point3 => [p[0], p[1], cube(l, last) + 0.05]
        return <Packets key={l} from={lifted(from)} to={lifted(to)} tone={signTone(v)} count={2} size={3.6} playing={playing} stepKey={stepKey} duration={1500} reverse={backward} />
      })}
      {sizes.map((n, l) => {
        const [x, y] = centre(l, n - 1)
        const [px, py] = project([x + 0.5, y + 0.5, 0])
        const text = l === 0 ? 'input' : l === last ? 'output' : `layer ${l} · ${n}`
        return <Pill key={l} x={px} y={py + 18 + (l % 2) * (pillH + 4)} text={text} size={12} compact tone={activeLayer !== undefined && (activeLayer === l || activeLayer === l - 1) ? 'green' : undefined} />
      })}
      {bend &&
        sizes.slice(1, last).map((_, k) => {
          const [x, y] = centre(k + 1, 0)
          const [px, py] = project([x, y, 0.5])
          return <Pill key={k} x={px} y={py - 22} text={bend} size={12} compact tone="green" icon={Spline} />
        })}
      {inputLabels?.map((name, j) => {
        if (!name) return null
        const [x, y, z] = centre(0, j)
        const a = acts?.[0]?.[j]
        const [px, py] = project([x, y, z])
        return <Pill key={j} x={px - 30} y={py} text={a === undefined ? name : `${name} ${a.toFixed(2)}`} size={12} compact anchor="middle" />
      })}
      {sizes[last] === 1 && (
        <IsoBadge at={[centre(last, 0)[0], centre(last, 0)[1], cube(last, last)]} dx={34} dy={-18} leader value={acts ? `${outputLabel ?? 'out'} ${acts[last][0].toFixed(2)}` : (outputLabel ?? 'out')} tone={acts ? signTone(acts[last][0] - 0.5) : undefined} size={12} />
      )}
      {sizes[last] > 1 && outputLabel && (() => {
        const [x, y] = centre(last, 0)
        const [px, py] = project([x, y, 0.8])
        return <Pill x={px} y={py - 20} text={outputLabel} size={12} compact />
      })()}
    </>
  )
}

const X_IN = { x: 0, y: 0, w: 0.9, d: 0.9, h: 0.55 }
const Y_IN = { x: 2, y: 2, w: 0.9, d: 0.9, h: 0.55 }
const SUM = { x: 4.4, y: -1.2, w: 1.3, d: 1.3, h: 0.9 }
const BIAS = { x: 4.7, y: -0.9, z: 2.1, w: 0.7, d: 0.7, h: 0.42 }
const SQUASH = { x: 7.6, y: -4.4, w: 1.3, d: 1.3, h: 0.9 }
const OUT = { x: 10.4, y: -7.2, w: 1, d: 1, h: 0.7 }

/**
 * One neuron as a machine: x and y each go through their weight into the Σ block,
 * the bias drops in from above, the squash turns the sum into 0 to 1, and the
 * lamp on the right lights blue or pink.
 */
export function NeuronMachine({ w1, w2, b, x, y, playing, stepKey, width = 640, height = 230, label }: { w1: number; w2: number; b: number; x: number; y: number; playing: boolean; stepKey: unknown; width?: number; height?: number; label: string }) {
  const sum = w1 * x + w2 * y + b
  const p = 1 / (1 + Math.exp(-sum))
  const tone = signTone(sum)
  const mid = (box: { x: number; y: number; w: number; d: number }) => [box.x + box.w / 2, box.y + box.d / 2] as const
  const [bx, by] = mid(BIAS)
  const routes = {
    x: { from: boxAnchor(X_IN, 'out', 0.5), to: boxAnchor(SUM, 'in', 0.3), elbow: 'x' as const },
    y: { from: boxAnchor(Y_IN, 'out', 0.5), to: boxAnchor(SUM, 'in', 0.75), elbow: 'x' as const },
    b: { from: [bx, by, BIAS.z] as Point3, to: [bx, by, SUM.h] as Point3 },
    s: { from: boxAnchor(SUM, 'out', 0.5), to: boxAnchor(SQUASH, 'in', 0.5), elbow: 'x' as const },
    o: { from: boxAnchor(SQUASH, 'out', 0.5), to: boxAnchor(OUT, 'in', 0.5), elbow: 'x' as const },
  }
  const [sx, sy] = mid(SUM)
  const [qx, qy] = mid(SQUASH)
  return (
    <IsoStage width={width} height={height} unit={30} fit pad={10} label={label}>
      <IsoBlock {...X_IN} tone="sand" label="x" face="top" />
      <IsoBlock {...Y_IN} tone="sand" label="y" face="top" />
      <IsoWire {...routes.x} />
      <IsoWire {...routes.y} />
      <Packets {...routes.x} tone="sand" count={2} playing={playing} stepKey={stepKey} duration={1600} />
      <Packets {...routes.y} tone="sand" count={2} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoBlock {...SUM} tone="green" icon={Sigma} active />
      <IsoWire {...routes.b} tone="amber" />
      <Packets {...routes.b} tone="amber" count={1} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoBlock {...BIAS} tone="amber" label="b" face="top" shadow={false} />
      <IsoBlock {...SQUASH} tone="green" icon={Spline} />
      <IsoWire {...routes.s} tone={tone} />
      <IsoWire {...routes.o} tone={tone} />
      <Packets {...routes.s} tone={tone} count={2} playing={playing} stepKey={stepKey} duration={1600} />
      <Packets {...routes.o} tone={tone} count={2} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoBlock {...OUT} tone={tone} glow />
      <IsoBadge at={[X_IN.x, X_IN.y + 0.45, 0.3]} dx={-34} value={x.toFixed(2)} size={11} />
      <IsoBadge at={[Y_IN.x, Y_IN.y + 0.45, 0.3]} dx={-34} value={y.toFixed(2)} size={11} />
      <IsoBadge at={[bx, by, BIAS.z + BIAS.h]} dx={36} dy={-6} value={`+ ${b.toFixed(1)}`} tone="amber" size={11} />
      <IsoBadge at={[X_IN.x + 2.2, X_IN.y + 0.45, 0.3]} dy={-14} value={`× ${w1.toFixed(1)}`} size={11} />
      <IsoBadge at={[Y_IN.x + 1.9, Y_IN.y + 0.45, 0.3]} dy={-14} value={`× ${w2.toFixed(1)}`} size={11} />
      <IsoBadge at={[(sx + qx) / 2 + 0.3, (sy + qy) / 2 + 0.3, 0.45]} dy={-22} value={`sum ${sum.toFixed(2)}`} tone={tone} />
      <IsoBadge at={[qx + 1.5, qy - 0.9, 0.45]} dy={22} value={`squash ${p.toFixed(2)}`} tone={tone} />
      <IsoBadge at={[OUT.x + 0.5, OUT.y + 0.5, OUT.h]} dy={-24} value={sum >= 0 ? 'blue' : 'pink'} tone={tone} />
    </IsoStage>
  )
}

/** An object on the left, its chart on the right; stacks on narrow screens. `lean` says which side is wider. */
export function Split({ left, children, lean = 'chart' }: { left: ReactNode; children: ReactNode; lean?: 'chart' | 'object' | 'even' }) {
  return (
    <div className={`ln-split is-${lean}`}>
      <div className="ln-split-object">{left}</div>
      <div className="ln-split-chart">{children}</div>
    </div>
  )
}

const FRAME = { x: 0, y: 0, w: 1.4, d: 2.4 }
const MODEL = { x: 3.2, y: -2.6, layers: 4, w: 2.2, d: 2.2 }
const TRAY = { x: 6.6, y: -5.2, tokens: ['h', 'e', 'l', 'l', 'o'] }

/** A made-up spectrogram slice: a few bright bands that drift, enough to read as speech. */
function frames(cols: number, rows: number) {
  return Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, (_, r) => Math.max(0, Math.min(1, 0.15 + 0.8 * Math.exp(-(((r - 3 - (c % 3)) / 1.6) ** 2)) + 0.5 * Math.exp(-(((r - 9 + (c % 2)) / 1.4) ** 2))))))
}
const SPEC = frames(4, 12)

/**
 * The same machine at speech size: one frame of the spectrogram goes into a stack
 * of layers, and a score per letter comes out onto the tray. `active` lights the
 * layer working now.
 */
export function SpeechMachine({ playing, stepKey, active = -1, letter = 0, height = 210, label }: { playing: boolean; stepKey: unknown; active?: number; letter?: number; height?: number; label: string }) {
  const inRoute = { from: IsoSpecTile.anchor(FRAME, 'out'), to: IsoModel.anchor(MODEL, 'in'), elbow: 'x' as const }
  const outRoute = { from: IsoModel.anchor(MODEL, 'out'), to: IsoTokenTray.anchor(TRAY, 'in'), elbow: 'x' as const }
  return (
    <IsoStage width={640} height={height} unit={30} fit pad={10} label={label}>
      <IsoSpecTile {...FRAME} data={SPEC} label="one frame" />
      <IsoModel {...MODEL} tone="sand" active={active} label="sums + bends" />
      <IsoTokenTray {...TRAY} active={letter} label="letters" />
      <IsoWire {...inRoute} tone="blue" />
      <Packets {...inRoute} tone="blue" shape="square" count={3} size={3.6} playing={playing} stepKey={stepKey} duration={1500} />
      <IsoWire {...outRoute} tone="pink" />
      <Packets {...outRoute} tone="pink" count={3} size={3.6} playing={playing} stepKey={stepKey} duration={1500} />
      <IsoBadge at={[FRAME.x + FRAME.w / 2, FRAME.y + FRAME.d / 2, 0.3]} dy={-30} value="80 numbers" tone="blue" />
      <IsoBadge at={[TRAY.x + 4.4, TRAY.y, 0.6]} dx={30} dy={-34} value="a score per letter" tone="pink" />
    </IsoStage>
  )
}

const LOOP_STATIONS = [
  { name: '1 guess', icon: Network, tone: 'green' as IsoTone, x: 0, y: 0 },
  { name: '2 measure', icon: Gauge, tone: 'orange' as IsoTone, x: 4, y: 0 },
  { name: '3 slopes', icon: TrendingDown, tone: 'pink' as IsoTone, x: 4, y: 4 },
  { name: '4 nudge', icon: SlidersHorizontal, tone: 'blue' as IsoTone, x: 0, y: 4 },
]
const STATION = 1.4

export interface LoopMachineProps {
  /** The station working now, 0 to 3; -1 lights none. */
  active?: number
  /** Values pinned to the stations: what came out of each one. */
  loss?: string
  slope?: string
  rate?: string
  /** A pill in the middle of the loop: the step count or how the run went. */
  centre?: string
  centreTone?: IsoTone
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  label: string
}

/**
 * The training loop as four stations on a square track: the network guesses, the
 * loss measures, backpropagation finds the slopes, the optimiser nudges the
 * weights, and the packets go round again.
 */
export function LoopMachine({ active = -1, loss, slope, rate, centre, centreTone, playing, stepKey, width = 340, height = 260, label }: LoopMachineProps) {
  const c = STATION / 2
  const legs = LOOP_STATIONS.map((s, i) => {
    const n = LOOP_STATIONS[(i + 1) % 4]
    const from: Point3 = [s.x + c, s.y + c, 0.35]
    const to: Point3 = [n.x + c, n.y + c, 0.35]
    // Shorten each leg so it meets the block faces, not the centres.
    const dx = Math.sign(to[0] - from[0]) * c
    const dy = Math.sign(to[1] - from[1]) * c
    return { from: [from[0] + dx, from[1] + dy, 0.35] as Point3, to: [to[0] - dx, to[1] - dy, 0.35] as Point3, tone: s.tone }
  })
  const values = [undefined, loss, slope, rate]
  return (
    <IsoStage width={width} height={height} unit={24} fit pad={10} label={label}>
      <IsoPlatform x={1.6} y={1.6} w={2.2} d={2.2} h={0.2} tone="sand" />
      {legs.map((leg, i) => (
        <IsoWire key={i} from={leg.from} to={leg.to} tone={leg.tone} active={i === active} />
      ))}
      {legs.map((leg, i) => (
        <Packets key={i} from={leg.from} to={leg.to} tone={leg.tone} count={2} size={3.8} playing={playing} stepKey={stepKey} duration={1400} />
      ))}
      {[0, 1, 3, 2].map(i => {
        const s = LOOP_STATIONS[i]
        return <IsoBlock key={i} x={s.x} y={s.y} w={STATION} d={STATION} h={i === active ? 1.05 : 0.8} tone={s.tone} icon={s.icon} sublabel={s.name} active={i === active} />
      })}
      {values.map((v, i) => {
        if (!v) return null
        const s = LOOP_STATIONS[i]
        return <IsoBadge key={i} at={[s.x + c, s.y + c, 1.05]} dy={-24} value={v} tone={s.tone} size={11} />
      })}
      <IsoBadge at={[2.7, 2.7, 0.2]} dy={27} value={centre ?? 'repeat'} icon={Repeat} tone={centreTone} size={11} />
    </IsoStage>
  )
}

const TRAIN_STORE = { x: 0, y: 0, r: 0.95, h: 1.2 }
const LEARNER = { x: 2.8, y: -3.6, layers: 3, w: 1.8, d: 1.8 }
const CHECK_STORE = { x: 6.6, y: -6.2, r: 0.95, h: 1.2 }

/**
 * Training with a check: the training points teach the model (blue), and the
 * held-out points, which never reach the training wire, check its answers
 * (pink). Leave `check` out to show training alone.
 */
export function HoldoutMachine({ trainLabel, checkLabel, trainLoss, valLoss, playing, stepKey, width = 300, height = 250, label }: { trainLabel: string; checkLabel?: string; trainLoss?: string; valLoss?: string; playing: boolean; stepKey: unknown; width?: number; height?: number; label: string }) {
  const learn = { from: [TRAIN_STORE.x + TRAIN_STORE.r, TRAIN_STORE.y, 0.5] as Point3, to: IsoModel.anchor(LEARNER, 'in'), elbow: 'x' as const }
  const check = { from: IsoModel.anchor(LEARNER, 'out'), to: [CHECK_STORE.x, CHECK_STORE.y + CHECK_STORE.r, 0.5] as Point3, elbow: 'x' as const }
  return (
    <IsoStage width={width} height={height} unit={22} fit pad={10} label={label}>
      <IsoCylinder {...TRAIN_STORE} tone="blue" rings={2} level={0.7} icon={Database} label={trainLabel} />
      <IsoWire {...learn} tone="blue" />
      <Packets {...learn} tone="blue" count={3} size={3.8} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoModel {...LEARNER} tone="sand" active={2} label="model" />
      {checkLabel && (
        <>
          <IsoWire {...check} tone="pink" dashed />
          <Packets {...check} tone="pink" count={3} size={3.8} playing={playing} stepKey={stepKey} duration={1600} />
          <IsoCylinder {...CHECK_STORE} tone="pink" rings={2} level={0.7} icon={Lock} label={checkLabel} />
        </>
      )}
      {trainLoss && <IsoBadge at={[LEARNER.x + 0.9, LEARNER.y + 0.9, 1.4]} dy={-28} value={trainLoss} tone="blue" size={11} />}
      {valLoss && <IsoBadge at={[CHECK_STORE.x, CHECK_STORE.y, CHECK_STORE.h]} dy={-26} value={valLoss} tone="pink" size={11} />}
    </IsoStage>
  )
}

const ALL = { x: 0, y: 0, r: 1.2, h: 1.6 }
const PARTS = [
  { x: 3.8, y: -3.2, r: 1.05, h: 1.5, tone: 'blue' as IsoTone, icon: Database },
  { x: 6.6, y: -6.0, r: 0.6, h: 0.9, tone: 'pink' as IsoTone, icon: Check },
  { x: 8.8, y: -8.2, r: 0.6, h: 0.9, tone: 'sand' as IsoTone, icon: Lock },
]

/** One store of recordings poured into three: training, validation and a locked test set. */
export function SplitMachine({ names, playing, stepKey, width = 640, height = 240, label }: { names: [string, string, string]; playing: boolean; stepKey: unknown; width?: number; height?: number; label: string }) {
  const start: Point3 = [ALL.x + ALL.r * 0.7, ALL.y - ALL.r * 0.7, 0.4]
  // One bus leaves the source; each wire turns off it into the side of its store.
  const routes = PARTS.map(p => ({ from: start, to: [p.x - p.r, p.y, 0.4] as Point3, elbow: 'y' as const }))
  return (
    <IsoStage width={width} height={height} unit={30} fit pad={10} label={label}>
      <IsoCylinder {...ALL} tone="sand" rings={3} level={0.85} icon={Database} label="all recordings" />
      {routes.map((r, i) => (
        <IsoWire key={i} {...r} tone={PARTS[i].tone} />
      ))}
      {routes.map((r, i) => (
        <Packets key={i} {...r} tone={PARTS[i].tone} count={i === 0 ? 4 : 1} size={3.8} playing={playing} stepKey={stepKey} duration={1800} />
      ))}
      {[0, 1, 2].map(i => (
        <IsoCylinder key={i} {...PARTS[i]} rings={i === 0 ? 3 : 1} level={0.75} label={names[i]} />
      ))}
    </IsoStage>
  )
}
