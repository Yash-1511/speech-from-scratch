import { BookOpen, type LucideIcon } from 'lucide-react'
import { useContext, type ReactNode } from 'react'
import { IsoBlock, IsoBounds, IsoBox, IsoModel, IsoSpecTile, IsoStage, IsoTokenTray, IsoWire, Packets, Pill, TextScale, boxAnchor, readable, toneClass, useIso, type IsoTone, type Point3 } from '../../../ui'
import { useFitHeight } from '../../../ui/fit'
import { BLANK } from './ctc'

/** Frames run left to right on screen (+x, -y); the letters stand on a parallel track in front. */
const S = 0.4
const SIDE = 0.42
const FRONT = 2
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
  const { project, unit, textScale } = useIso()
  const frameFs = readable(S * unit * 1.15, textScale)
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
      <IsoBounds points={[[0, 0, 0.9], [(n - 1) * S + SIDE, -(n - 1) * S, 0.9], [FRONT - 0.3, FRONT + LETTER, 0], [lastX + LETTER, lastY + LETTER, 0]]} pad={14} />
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
          <text key={t} x={px} y={py - 3} textAnchor="middle" className="al-frame-label" style={{ fontSize: frameFs }}>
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
            <IsoBox x={x} y={y} z={on ? 0.25 : 0} w={LETTER} d={LETTER} h={0.6} tone={on ? 'green' : 'pink'} round={4} />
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

const TS = 0.78
const TSIDE = 0.73
const DROP = 2.7

/** One row of symbol tiles running left to right on screen, starting at grid point (x0, y0). */
function TokenLine({ tokens, x0, y0, tone, dim = false }: { tokens: string[]; x0: number; y0: number; tone: IsoTone; dim?: boolean }) {
  const { project, unit } = useIso()
  // Each letter stands on its tile, as big as the tile pitch allows, drawn after every tile so none covers it.
  const fs = TS * unit
  const at = (i: number) => [x0 + i * TS, y0 - i * TS]
  const h = (s: string) => (s === BLANK ? 0.08 : 0.16)
  return (
    <g opacity={dim ? 0.4 : 1}>
      {tokens.map((s, i) => {
        const [x, y] = at(i)
        return <IsoBox key={i} x={x} y={y} w={TSIDE} d={TSIDE} h={h(s)} tone={s === BLANK ? 'sand' : tone} round={2} shadow={false} />
      })}
      {tokens.map((s, i) => {
        const [x, y] = at(i)
        const [px, py] = project([x + TSIDE / 2, y + TSIDE / 2, h(s)])
        return (
          <text key={i} x={px} y={py - fs * 0.08} textAnchor="middle" className={`al-token-label ${toneClass(s === BLANK ? 'sand' : tone)}`} style={{ fontSize: fs }}>
            {s}
          </text>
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
  /** Draw this many times taller than `height`; a short window shrinks it again. */
  room?: number
  label: string
}

/**
 * The collapse rule as a machine with two presses: the frames' symbols on the top
 * line, the merge press squeezes runs of one symbol into one, the drop press
 * throws the blanks out, and the letters land on the bottom line in blue.
 */
export function CollapseMachine({ path, stage = 2, output, playing, stepKey, width = 640, height = 200, room = 1, label }: CollapseMachineProps) {
  const h = useFitHeight(Math.round(height * room))
  const merged = path.filter((s, i) => i === 0 || s !== path[i - 1])
  const out = merged.filter(s => s !== BLANK)
  const lines: [string[], IsoTone][] = [
    [path, 'orange'],
    [merged, 'orange'],
    [out, 'blue'],
  ]
  return (
    <IsoStage width={width} height={h} unit={30} fit pad={8} label={label}>
      <IsoBounds points={[[0, TSIDE, 0.9], [(path.length - 1) * TS + TSIDE, -(path.length - 1) * TS, 0.9], [2 * DROP, 2 * DROP + TSIDE, 0], [(path.length - 1) * TS + 2 * DROP + TSIDE, 2 * DROP - (path.length - 1) * TS, 0]]} pad={6} />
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
        <PressLabel key={k} at={[(k + 0.5) * DROP + TSIDE / 2, (k + 0.5) * DROP + TSIDE / 2, 0.1]} text={k === 0 ? '1 merge repeats' : '2 drop blanks'} on={stage > k} />
      ))}
      {output && <PressLabel at={[2 * DROP + TSIDE / 2, 2 * DROP + TSIDE / 2, 0]} text={output} on={false} />}
    </IsoStage>
  )
}

/** A pill just right of the wire between two rows. */
function PressLabel({ at, text, on }: { at: Point3; text: string; on: boolean }) {
  const { project } = useIso()
  const [x, y] = project(at)
  return <Pill x={x + 12} y={y} text={text} size={13} compact anchor="start" tone={on ? 'green' : undefined} />
}

const GRID = { x: 0, y: 0, w: 2.2, d: 1.6 }
const DECODER = { x: 3.4, y: -2.6, w: 1.4, d: 1.4, h: 0.9 }
const LM = { x: 3.65, y: -5.6, w: 0.9, d: 0.9, h: 0.6 }
const LANE = { x: 7.2, y: -4.6 }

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
  // Lanes fan out down the screen, centred on the decoder.
  const lane = (k: number): Point3 => [LANE.x + (k - (lanes.length - 1) / 2) * 0.95, LANE.y + (k - (lanes.length - 1) / 2) * 0.95, 0.3]
  const legs = lanes.map((_, k) => ({ from: boxAnchor(DECODER, 'out', 0.5), to: lane(k), elbow: 'x' as const }))
  return (
    <IsoStage width={width} height={height} unit={22} fit pad={8} label={label}>
      <IsoBounds points={[[GRID.x, GRID.y + GRID.d, 0], [GRID.x + GRID.w, GRID.y + GRID.d + 0.9, 0], lm ? [LM.x, LM.y, 1.4] : [DECODER.x, DECODER.y, 1.2], lane(0), [LANE.x + 4.5, LANE.y - 4.5, 0.3], lane(Math.max(1, lanes.length - 1))]} pad={10} />
      {lm && (
        <>
          <IsoBlock {...LM} tone="pink" icon={BookOpen} />
          <IsoWire {...lmWire} tone="pink" />
          <Packets {...lmWire} tone="pink" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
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
      {lm && <LanePill at={[LM.x + 0.45, LM.y + 0.45, LM.h + 0.4]} text={lm} tone="pink" />}
    </IsoStage>
  )
}

function LanePill({ at, text, tone, dim = false, left = false, row = 0 }: { at: Point3; text: string; tone?: IsoTone; dim?: boolean; left?: boolean; row?: number }) {
  const { project } = useIso()
  const [x, y] = project(at)
  // The kit pill's size: mono text plus 10 px each side, 12 px taller than its text.
  const fs = readable(13, useContext(TextScale) ?? 1)
  const w = text.length * fs * 0.6 + 20
  return (
    <g opacity={dim ? 0.45 : 1}>
      <Pill x={left ? x - 4 - w : x + 4} y={y - row * (fs + 16)} text={text} size={13} anchor="start" tone={tone} />
    </g>
  )
}

/**
 * The tray's slots hold one letter each, so word tokens fill their slot with a
 * dot and the written words go in the tray's pill instead.
 */
function trayOf(tokens: string[], written: number) {
  const words = tokens.some(t => t.length > 1)
  return {
    tokens: tokens.map((c, i) => (i >= written ? '·' : words ? '•' : c)),
    label: words && written > 0 ? `written: ${tokens.slice(0, written).join(' ')}` : 'written',
  }
}

type Footprint = { x: number; y: number; w: number; d: number }

/** Points under the tile, the encoder and the tray, so the pills below them stay in the frame. */
const UNDER = (spec: Footprint, enc: Footprint, out: { x: number; y: number }, tokens: number): Point3[] => [
  [spec.x + spec.w, spec.y + spec.d + 2.2, 0],
  [enc.x + enc.w, enc.y + enc.d + 2.2, 0],
  [out.x + tokens * 0.95 + 0.5, out.y + 3.2, 0],
]

const T_SPEC = { x: -1.4, y: 1.4, w: 1.8, d: 1.5 }
const T_ENC = { x: 2.8, y: -2.4, layers: 3, w: 1.8, d: 1.8 }
const T_JOINT = { x: 6.0, y: -5.2, w: 1.4, d: 1.4, h: 0.9 }
const T_PRED = { x: 6.6, y: -9.4, w: 1.4, d: 1.4, h: 0.8 }
const T_OUT = { x: 10.8, y: -7.0 }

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
  /** Leave out the frame count under the spectrogram, for a step drawn small that is not about frames. */
  hideFrame?: boolean
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  /** Draw this many times taller than `height`; a short window shrinks it again. */
  room?: number
  label: string
}

/**
 * A transducer as a machine: the spectrogram feeds the encoder, the encoder's frame
 * and the prediction network's memory meet in the blue joint network, and each
 * token it writes lands on the tray and loops back into the prediction network.
 */
export function TransducerMachine({ frame, frames, tokens, written, choice, memory = true, skip, hideFrame = false, playing, stepKey, width = 640, height = 200, room = 1, label }: TransducerMachineProps) {
  const h = useFitHeight(Math.round(height * room))
  const tray = trayOf(tokens, written)
  const audio = { from: IsoSpecTile.anchor(T_SPEC, 'out'), to: IsoModel.anchor(T_ENC, 'in'), elbow: 'x' as const }
  const enc = { from: IsoModel.anchor(T_ENC, 'out'), to: boxAnchor(T_JOINT, 'in', 0.5), elbow: 'x' as const }
  const mem = { from: boxAnchor(T_PRED, 'in', 0.5), to: boxAnchor(T_JOINT, 'back-out', 0.5) }
  const out = { from: boxAnchor(T_JOINT, 'out', 0.5), to: [T_OUT.x, T_OUT.y + 1.0, 0.3] as Point3, elbow: 'x' as const }
  const back = { from: [T_OUT.x + 0.4, T_OUT.y, 0.3] as Point3, to: boxAnchor(T_PRED, 'out', 0.5), elbow: 'y' as const }
  return (
    <IsoStage width={width} height={h} unit={22} fit pad={8} label={label}>
      <IsoBounds points={[[T_SPEC.x, T_SPEC.y + T_SPEC.d, 0], [T_PRED.x, T_PRED.y, skip ? 2 : 1.3], [T_OUT.x + tokens.length * 0.95 + 0.5, T_OUT.y, 0.6], [T_JOINT.x, T_JOINT.y + 1.4, 0], ...UNDER(T_SPEC, T_ENC, T_OUT, tokens.length)]} pad={12} />
      <IsoBlock {...T_PRED} tone="pink" sublabel="prediction" dim={!memory} />
      <IsoWire {...mem} tone="pink" dim={!memory} />
      {memory && <Packets {...mem} tone="pink" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />}
      <IsoWire {...back} tone="pink" dashed dim={!memory} />
      <IsoSpecTile {...T_SPEC} progress={frame / frames} label={hideFrame ? undefined : `frame ${frame}/${frames}`} />
      <IsoWire {...audio} tone="orange" />
      <Packets {...audio} tone="orange" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoModel {...T_ENC} tone="sand" active={2} label="encoder" />
      <IsoWire {...enc} tone="orange" />
      <Packets {...enc} tone="orange" shape="square" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoBlock {...T_JOINT} tone="blue" sublabel="joint" active />
      <IsoWire {...out} tone="blue" />
      <Packets {...out} tone="blue" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoTokenTray x={T_OUT.x} y={T_OUT.y} tokens={tray.tokens} tone="blue" active={written - 1} dimFrom={written} label={tray.label} />
      {choice && <LanePill at={[T_JOINT.x + 0.7, T_JOINT.y + 0.7, T_JOINT.h + 1.4]} text={choice} tone="blue" left />}
      {skip && <LanePill at={[T_JOINT.x + 0.7, T_JOINT.y + 0.7, T_JOINT.h + 1.4]} text={skip} tone="green" left row={1} />}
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
  const tray = trayOf(tokens, written)
  const audio = { from: IsoSpecTile.anchor(E_SPEC, 'out'), to: IsoModel.anchor(E_ENC, 'in'), elbow: 'x' as const }
  const cross = { from: IsoModel.anchor(E_ENC, 'out'), to: IsoModel.anchor(E_DEC, 'in'), elbow: 'x' as const }
  const out = { from: IsoModel.anchor(E_DEC, 'out'), to: [E_OUT.x, E_OUT.y + 1.0, 0.3] as Point3, elbow: 'x' as const }
  const back = { points: [[E_OUT.x + 0.4, E_OUT.y, 0.3], [E_OUT.x + 0.4, E_DEC.y - 0.8, 0.3], [E_DEC.x + 0.9, E_DEC.y - 0.8, 0.3], [E_DEC.x + 0.9, E_DEC.y, 0.3]] as Point3[] }
  const backRoute = { from: back.points[0], to: back.points[3], points: back.points }
  return (
    <IsoStage width={width} height={height} unit={22} fit pad={8} label={label}>
      <IsoBounds points={[[E_SPEC.x, E_SPEC.y + E_SPEC.d, 0], [E_DEC.x, E_DEC.y - 0.8, 2.2], [E_OUT.x + tokens.length * 0.95 + 0.5, E_OUT.y, 0.6], [E_ENC.x, E_ENC.y, 2.4], ...UNDER(E_SPEC, E_ENC, E_OUT, tokens.length)]} pad={12} />
      <IsoWire {...backRoute} tone="pink" dashed />
      <Packets {...backRoute} tone="pink" count={1} size={3.2} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoSpecTile {...E_SPEC} label="audio" />
      <IsoWire {...audio} tone="orange" />
      <Packets {...audio} tone="orange" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoModel {...E_ENC} tone="sand" active={3} label="encoder" />
      <IsoWire {...cross} tone="orange" label="cross-attention" />
      <Packets {...cross} tone="orange" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoModel {...E_DEC} tone="blue" label="decoder" />
      <IsoWire {...out} tone="blue" />
      <Packets {...out} tone="blue" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoTokenTray x={E_OUT.x} y={E_OUT.y} tokens={tray.tokens} tone="blue" active={written - 1} dimFrom={written} label={tray.label} />
      {choice && <LanePill at={[E_DEC.x + 0.9, E_DEC.y + 0.9, 2.2]} text={choice} tone="blue" />}
    </IsoStage>
  )
}
