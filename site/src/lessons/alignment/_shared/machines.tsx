import { BookOpen, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { IsoBlock, IsoBox, IsoModel, IsoSpecTile, IsoStage, IsoTokenTray, IsoWire, Packets, Pill, boxAnchor, useIso, type IsoTone, type Point3 } from '../../../ui'
import { BLANK } from './ctc'

/**
 * A transparent box around the scene, `pad` px beyond the given grid points. With
 * it the fitted stage frames this box rather than the text, whose measured bounds
 * shift a little with the zoom and could otherwise make the framing chase itself.
 */
export function Bounds({ points, pad = 28 }: { points: Point3[]; pad?: number }) {
  const { project } = useIso()
  const p = points.map(project)
  const xs = p.map(q => q[0])
  const ys = p.map(q => q[1])
  const x = Math.min(...xs) - pad
  const y = Math.min(...ys) - pad
  return <rect x={x} y={y} width={Math.max(...xs) + pad - x} height={Math.max(...ys) + pad - y} fill="none" stroke="none" />
}

/** Frames run left to right on screen (+x, -y); the letters stand on a parallel track in front. */
const S = 0.4
const SIDE = 0.42
const FRONT = 2.6
const LETTER = 0.86

const frameAt = (t: number): [number, number] => [t * S, -t * S]
const letterAt = (p: number): [number, number] => [p * S + FRONT, -p * S + FRONT]

export interface AlignMachineProps {
  /** What each frame is labelled with: a letter, the blank, or '' for not known yet. */
  frames: string[]
  letters: string[]
  /** For each frame, the letter it is wired to, or -1 for none. */
  links: number[]
  /** For each frame, whether its link is right: green when true, orange when false. Leave out for neutral wires. */
  right?: boolean[]
  /** Where each letter stands, in frames. Evenly spread when left out. */
  centres?: number[]
  /** The letter lit now: lifted, green, and its wires carry packets. */
  active?: number
  dashed?: boolean
  /** A pill over the frames, e.g. "31 frames of 40 ms". */
  note?: string
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  label: string
}

/**
 * An alignment as a machine: the frames of the recording on the back track, the
 * letters of the transcript on the front one, and a wire from every frame to the
 * letter it belongs to. Silence frames get no wire.
 */
export function AlignMachine({ width = 640, height = 170, label, ...rest }: AlignMachineProps) {
  return (
    <IsoStage width={width} height={height} unit={30} fit pad={8} label={label}>
      <AlignScene {...rest} />
    </IsoStage>
  )
}

function AlignScene({ frames, letters, links, right, centres, active = -1, dashed = false, note, playing, stepKey }: Omit<AlignMachineProps, 'width' | 'height' | 'label'>) {
  const { project } = useIso()
  const n = frames.length
  const where = centres ?? letters.map((_, k) => ((k + 0.5) * n) / letters.length - 0.5)
  const wire = (t: number, k: number) => {
    const [fx, fy] = frameAt(t)
    const [lx, ly] = letterAt(where[k])
    return { from: [fx + SIDE / 2, fy + SIDE, 0.05] as Point3, to: [lx + LETTER / 2, ly, 0.3] as Point3 }
  }
  const wires: ReactNode[] = []
  const packets: ReactNode[] = []
  links.forEach((k, t) => {
    if (k < 0) return
    const tone: IsoTone | undefined = right ? (right[t] ? 'green' : 'orange') : k === active ? 'green' : undefined
    wires.push(<IsoWire key={t} {...wire(t, k)} arrow="none" tone={tone} dashed={dashed} dim={active >= 0 && k !== active && !right} />)
    if (k === active && t % 2 === 0) packets.push(<Packets key={t} {...wire(t, k)} tone={tone ?? 'blue'} count={1} size={3} playing={playing} stepKey={stepKey} duration={1300} />)
  })
  const [lastX, lastY] = letterAt(Math.max(...where))
  return (
    <>
      <Bounds points={[[0, 0, 0.9], [(n - 1) * S + SIDE, -(n - 1) * S, 0.9], [FRONT - 0.3, FRONT + LETTER, 0], [lastX + LETTER, lastY + LETTER, 0]]} pad={14} />
      {frames.map((f, t) => {
        const [x, y] = frameAt(t)
        const tone: IsoTone = f === '' || f === BLANK ? 'sand' : 'blue'
        return (
          <g key={t} opacity={f === BLANK ? 0.55 : 1}>
            <IsoBox x={x} y={y} w={SIDE} d={SIDE} h={f === BLANK || f === '' ? 0.25 : 0.5} tone={tone} round={2} shadow={false} />
          </g>
        )
      })}
      {frames.map((f, t) => {
        if (!f) return null
        const [x, y] = frameAt(t)
        const [px, py] = project([x, y, f === BLANK ? 0.25 : 0.5])
        return (
          <text key={t} x={px} y={py - 4} textAnchor="middle" className="al-frame-label">
            {f}
          </text>
        )
      })}
      {wires}
      {packets}
      {letters.map((c, k) => {
        const [x, y] = letterAt(where[k])
        const on = k === active
        const [px, py] = project([x + LETTER / 2, y + LETTER / 2, on ? 0.85 : 0.6])
        return (
          <g key={k}>
            <IsoBox x={x} y={y} z={on ? 0.25 : 0} w={LETTER} d={LETTER} h={0.6} tone={on ? 'green' : 'violet'} round={4} />
            <text x={px} y={py + 5} textAnchor="middle" className="al-letter-label">
              {c}
            </text>
          </g>
        )
      })}
      {note && (() => {
        const [x, y] = frameAt(0)
        const [px, py] = project([x, y, 0.5])
        return <Pill x={px} y={py - 22} text={note} size={11} compact anchor="start" />
      })()}
    </>
  )
}

const TS = 0.5
const TSIDE = 0.44
const DROP = 1.9

/** One row of symbol tiles running left to right on screen, starting at grid point (x0, y0). */
function TokenLine({ tokens, x0, y0, tone, dim = false }: { tokens: string[]; x0: number; y0: number; tone: IsoTone; dim?: boolean }) {
  const { project } = useIso()
  return (
    <g opacity={dim ? 0.25 : 1}>
      {tokens.map((s, i) => {
        const x = x0 + i * TS
        const y = y0 - i * TS
        const blank = s === BLANK
        const [px, py] = project([x + TSIDE / 2, y + TSIDE / 2, blank ? 0.2 : 0.36])
        return (
          <g key={i}>
            <IsoBox x={x} y={y} w={TSIDE} d={TSIDE} h={blank ? 0.2 : 0.36} tone={blank ? 'sand' : tone} round={2} shadow={false} />
            <text x={px} y={py + 4} textAnchor="middle" className="al-token-label">
              {s}
            </text>
          </g>
        )
      })}
    </g>
  )
}

export interface CollapseMachineProps {
  /** One symbol per frame. */
  path: string[]
  /** How far the collapse has run: 0 frames only, 1 repeats merged, 2 blanks dropped. */
  stage?: number
  /** A pill on the output line, e.g. "?" before the reveal. */
  output?: string
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  label: string
}

/**
 * The collapse rule as a machine with two presses: the frames' symbols on the top
 * line, the merge press squeezes runs of one symbol into one, the drop press
 * throws the blanks out, and the letters land on the bottom line in blue.
 */
export function CollapseMachine({ path, stage = 2, output, playing, stepKey, width = 640, height = 200, label }: CollapseMachineProps) {
  const merged = path.filter((s, i) => i === 0 || s !== path[i - 1])
  const out = merged.filter(s => s !== BLANK)
  const lines: [string[], IsoTone][] = [
    [path, 'orange'],
    [merged, 'orange'],
    [out, 'blue'],
  ]
  return (
    <IsoStage width={width} height={height} unit={30} fit pad={8} label={label}>
      <Bounds points={[[0, 0, 0.8], [(path.length - 1) * TS + TSIDE, -(path.length - 1) * TS, 0.8], [2 * DROP - 2.4, 2 * DROP + 2.4, 0], [2 * DROP + 1, 2 * DROP + 1.4, 0]]} />
      {[0, 1].map(k => {
        const from: Point3 = [k * DROP + TSIDE / 2, k * DROP + TSIDE, 0.1]
        const to: Point3 = [(k + 1) * DROP + TSIDE / 2, (k + 1) * DROP, 0.1]
        const on = stage > k
        return (
          <g key={k}>
            <IsoWire from={from} to={to} tone={on ? (k === 1 ? 'blue' : 'orange') : undefined} dim={!on} />
            {on && <Packets from={from} to={to} tone={k === 1 ? 'blue' : 'orange'} count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />}
          </g>
        )
      })}
      {lines.map(([tokens, tone], k) => (
        <TokenLine key={k} tokens={tokens} x0={k * DROP} y0={k * DROP} tone={tone} dim={stage < k} />
      ))}
      {[0, 1].map(k => (
        <PressLabel key={k} at={[(k + 0.5) * DROP - 1.2, (k + 0.5) * DROP + 1.2, 0]} text={k === 0 ? '1 merge repeats' : '2 drop blanks'} on={stage > k} />
      ))}
      {output && <PressLabel at={[2 * DROP + 0.2, 2 * DROP + 0.8, 0]} text={output} on={false} below />}
    </IsoStage>
  )
}

function PressLabel({ at, text, on, below = false }: { at: Point3; text: string; on: boolean; below?: boolean }) {
  const { project } = useIso()
  const [x, y] = project(at)
  return <Pill x={x} y={y + (below ? 20 : 0)} text={text} size={11} compact tone={on ? 'green' : undefined} />
}

const GRID = { x: 0, y: 0, w: 2.2, d: 1.6 }
const DECODER = { x: 3.4, y: -2.6, w: 1.4, d: 1.4, h: 0.9 }
const LM = { x: 3.65, y: -5.6, w: 0.9, d: 0.9, h: 0.6 }
const LANE = { x: 7.4, y: -4.2 }

export interface Lane {
  text: string
  tone?: IsoTone
  /** Dropped: drawn faded with a dashed wire. */
  dim?: boolean
}

export interface DecoderMachineProps {
  /** The model's output, `[frame][symbol]` chances, drawn as the heat slab on the left. */
  probs: number[][]
  /** The decoder's name under its block: greedy, beam search... */
  name: string
  icon?: LucideIcon
  /** What comes out: one lane for greedy, one per kept prefix for beam search. */
  lanes: Lane[]
  /** A word language model feeding the decoder from behind. */
  lm?: string
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  label: string
}

/**
 * Decoding as a machine: the grid of chances goes into the decoder block, and the
 * texts it keeps come out on lanes to the right, the best one green. With `lm` a
 * language model block feeds word scores in from behind.
 */
export function DecoderMachine({ probs, name, icon, lanes, lm, playing, stepKey, width = 640, height = 150, label }: DecoderMachineProps) {
  const into = { from: IsoSpecTile.anchor(GRID, 'out'), to: boxAnchor(DECODER, 'in', 0.5), elbow: 'x' as const }
  const lmWire = { from: boxAnchor(LM, 'in', 0.5), to: boxAnchor(DECODER, 'back-out', 0.5) }
  const lane = (k: number): Point3 => [LANE.x + k * 0.75, LANE.y + k * 0.75, 0.3]
  const legs = lanes.map((_, k) => ({ from: boxAnchor(DECODER, 'out', 0.5), to: lane(k), elbow: 'x' as const }))
  return (
    <IsoStage width={width} height={height} unit={30} fit pad={8} label={label}>
      <Bounds points={[[GRID.x, GRID.y + GRID.d, 0], lm ? [LM.x, LM.y, 1.4] : [DECODER.x, DECODER.y, 1.2], lane(0), [LANE.x + 3, LANE.y, 0.3], lane(Math.max(1, lanes.length - 1))]} pad={22} />
      {lm && (
        <>
          <IsoBlock {...LM} tone="violet" icon={BookOpen} />
          <IsoWire {...lmWire} tone="violet" />
          <Packets {...lmWire} tone="violet" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
        </>
      )}
      <IsoSpecTile {...GRID} data={probs} label="chances" />
      <IsoWire {...into} tone="orange" />
      <Packets {...into} tone="orange" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoBlock {...DECODER} tone="orange" icon={icon} sublabel={name} active />
      {legs.map((leg, k) => (
        <IsoWire key={k} {...leg} tone={lanes[k].dim ? undefined : (lanes[k].tone ?? 'sand')} dashed={lanes[k].dim} dim={lanes[k].dim} />
      ))}
      {legs.map((leg, k) => (lanes[k].dim ? null : <Packets key={k} {...leg} tone={lanes[k].tone ?? 'sand'} count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />))}
      {lanes.map((l, k) => (
        <LanePill key={k} at={lane(k)} text={l.text} tone={l.dim ? undefined : l.tone} dim={l.dim} />
      ))}
      {lm && <LanePill at={[LM.x + 0.45, LM.y + 0.45, LM.h + 0.4]} text={lm} tone="violet" />}
    </IsoStage>
  )
}

function LanePill({ at, text, tone, dim = false }: { at: Point3; text: string; tone?: IsoTone; dim?: boolean }) {
  const { project } = useIso()
  const [x, y] = project(at)
  return (
    <g opacity={dim ? 0.45 : 1}>
      <Pill x={x + 4} y={y} text={text} size={12} anchor="start" tone={tone} />
    </g>
  )
}

const T_SPEC = { x: 0, y: 0, w: 1.8, d: 1.5 }
const T_ENC = { x: 2.8, y: -2.4, layers: 3, w: 1.8, d: 1.8 }
const T_JOINT = { x: 6.0, y: -5.2, w: 1.4, d: 1.4, h: 0.9 }
const T_PRED = { x: 6.0, y: -9.0, w: 1.4, d: 1.4, h: 0.8 }
const T_OUT = { x: 9.4, y: -7.2 }

export interface TransducerMachineProps {
  /** Frames heard so far, and how many there are. */
  frame: number
  frames: number
  tokens: string[]
  /** How many tokens are written. */
  written: number
  /** What the joint network picks now, e.g. 'write "c"' or 'blank →'. */
  choice?: string
  /** The prediction network feeds the joint; false draws it switched off, as in CTC. */
  memory?: boolean
  /** A second pill on the joint: TDT's frame skip. */
  skip?: string
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  label: string
}

/**
 * A transducer as a machine: the spectrogram feeds the encoder, the encoder's frame
 * and the prediction network's memory meet in the blue joint network, and each
 * token it writes lands on the tray and loops back into the prediction network.
 */
export function TransducerMachine({ frame, frames, tokens, written, choice, memory = true, skip, playing, stepKey, width = 640, height = 200, label }: TransducerMachineProps) {
  const tray = tokens.map((c, i) => (i < written ? c : '·'))
  const audio = { from: IsoSpecTile.anchor(T_SPEC, 'out'), to: IsoModel.anchor(T_ENC, 'in'), elbow: 'x' as const }
  const enc = { from: IsoModel.anchor(T_ENC, 'out'), to: boxAnchor(T_JOINT, 'in', 0.5), elbow: 'x' as const }
  const mem = { from: boxAnchor(T_PRED, 'in', 0.5), to: boxAnchor(T_JOINT, 'back-out', 0.5) }
  const out = { from: boxAnchor(T_JOINT, 'out', 0.5), to: [T_OUT.x, T_OUT.y + 1.0, 0.3] as Point3, elbow: 'x' as const }
  const back = { from: [T_OUT.x + 0.4, T_OUT.y, 0.3] as Point3, to: boxAnchor(T_PRED, 'out', 0.5), elbow: 'y' as const }
  return (
    <IsoStage width={width} height={height} unit={30} fit pad={8} label={label}>
      <Bounds points={[[T_SPEC.x, T_SPEC.y + T_SPEC.d, 0], [T_PRED.x, T_PRED.y, 2], [T_OUT.x + tokens.length * 0.95 + 0.5, T_OUT.y, 0.6], [T_JOINT.x, T_JOINT.y + 1.4, 0]]} pad={24} />
      <IsoBlock {...T_PRED} tone="violet" sublabel="prediction" dim={!memory} />
      <IsoWire {...mem} tone="violet" dim={!memory} />
      {memory && <Packets {...mem} tone="violet" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />}
      <IsoWire {...back} tone="violet" dashed dim={!memory} />
      <IsoSpecTile {...T_SPEC} progress={frame / frames} label={`frame ${frame} of ${frames}`} />
      <IsoWire {...audio} tone="orange" />
      <Packets {...audio} tone="orange" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoModel {...T_ENC} tone="sand" active={2} label="encoder" />
      <IsoWire {...enc} tone="orange" />
      <Packets {...enc} tone="orange" shape="square" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoBlock {...T_JOINT} tone="blue" sublabel="joint" active />
      <IsoWire {...out} tone="blue" />
      <Packets {...out} tone="blue" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoTokenTray x={T_OUT.x} y={T_OUT.y} tokens={tray} tone="blue" active={written - 1} dimFrom={written} label="written" />
      {choice && <LanePill at={[T_JOINT.x + 0.7, T_JOINT.y + 0.7, T_JOINT.h + 0.9]} text={choice} tone="blue" />}
      {skip && <LanePill at={[T_JOINT.x + 0.7, T_JOINT.y + 0.7, T_JOINT.h + 1.8]} text={skip} tone="green" />}
    </IsoStage>
  )
}

const E_SPEC = { x: 0, y: 0, w: 1.8, d: 1.5 }
const E_ENC = { x: 2.8, y: -2.4, layers: 4, w: 1.8, d: 1.8 }
const E_DEC = { x: 6.2, y: -5.4, layers: 3, w: 1.8, d: 1.8 }
const E_OUT = { x: 9.6, y: -7.6 }

/**
 * An encoder-decoder as a machine: the encoder reads the whole clip, the blue
 * decoder looks back at its frames through cross-attention and writes one token
 * at a time onto the tray, and each token is fed back into the decoder.
 */
export function EncDecMachine({ tokens, written, choice, playing, stepKey, width = 640, height = 200, label }: { tokens: string[]; written: number; choice?: string; playing: boolean; stepKey: unknown; width?: number; height?: number; label: string }) {
  const tray = tokens.map((c, i) => (i < written ? c : '·'))
  const audio = { from: IsoSpecTile.anchor(E_SPEC, 'out'), to: IsoModel.anchor(E_ENC, 'in'), elbow: 'x' as const }
  const cross = { from: IsoModel.anchor(E_ENC, 'out'), to: IsoModel.anchor(E_DEC, 'in'), elbow: 'x' as const }
  const out = { from: IsoModel.anchor(E_DEC, 'out'), to: [E_OUT.x, E_OUT.y + 1.0, 0.3] as Point3, elbow: 'x' as const }
  const back = { points: [[E_OUT.x + 0.4, E_OUT.y, 0.3], [E_OUT.x + 0.4, E_DEC.y - 0.8, 0.3], [E_DEC.x + 0.9, E_DEC.y - 0.8, 0.3], [E_DEC.x + 0.9, E_DEC.y, 0.3]] as Point3[] }
  const backRoute = { from: back.points[0], to: back.points[3], points: back.points }
  return (
    <IsoStage width={width} height={height} unit={30} fit pad={8} label={label}>
      <Bounds points={[[E_SPEC.x, E_SPEC.y + E_SPEC.d, 0], [E_DEC.x, E_DEC.y - 0.8, 2.2], [E_OUT.x + tokens.length * 0.95 + 0.5, E_OUT.y, 0.6], [E_ENC.x, E_ENC.y, 2.4]]} pad={24} />
      <IsoWire {...backRoute} tone="violet" dashed />
      <Packets {...backRoute} tone="violet" count={1} size={3.2} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoSpecTile {...E_SPEC} label="audio" />
      <IsoWire {...audio} tone="orange" />
      <Packets {...audio} tone="orange" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoModel {...E_ENC} tone="sand" active={3} label="encoder" />
      <IsoWire {...cross} tone="orange" label="cross-attention" />
      <Packets {...cross} tone="orange" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoModel {...E_DEC} tone="blue" label="decoder" />
      <IsoWire {...out} tone="blue" />
      <Packets {...out} tone="blue" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoTokenTray x={E_OUT.x} y={E_OUT.y} tokens={tray} tone="blue" active={written - 1} dimFrom={written} label="written" />
      {choice && <LanePill at={[E_DEC.x + 0.9, E_DEC.y + 0.9, 2.2]} text={choice} tone="blue" />}
    </IsoStage>
  )
}
