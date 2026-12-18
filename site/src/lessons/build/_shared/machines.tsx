import { AudioLines, Combine, Cpu, Database, FileText, Filter, HardDrive, Laptop, Lock, Merge, Server, type LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { IsoBadge, IsoBlock, IsoCylinder, IsoDocument, IsoGpu, IsoLaptop, IsoModel, IsoPlatform, IsoServer, IsoSpecTile, IsoStage, IsoTalker, IsoWire, Packets, boxAnchor, useIso, type IsoStageProps, type IsoTone, type Point3 } from '../../../ui'
import { useFitHeight } from '../../../ui/fit'
import './build.css'

/** An IsoStage that gives up height, like the kit's charts, when the lesson must shrink its figure to fit the window. */
export function FitStage({ height = 360, ...rest }: IsoStageProps) {
  return (
    <div data-fit>
      <IsoStage {...rest} height={useFitHeight(height)} />
    </div>
  )
}

/** An object on the left, its chart on the right; stacks on narrow screens. `lean` says which side is wider. */
export function Split({ left, children, lean = 'chart' }: { left: ReactNode; children: ReactNode; lean?: 'chart' | 'object' | 'even' }) {
  return (
    <div className={`bd-split is-${lean}`}>
      <div className="bd-split-part">{left}</div>
      <div className="bd-split-part">{children}</div>
    </div>
  )
}

/** One line per station under a recap machine; the lit one follows the machine. */
export function RecapCards({ items, active }: { items: { label: string; text: string }[]; active: number }) {
  return (
    <ol className="kit-recap-stations" style={{ '--n': items.length } as CSSProperties}>
      {items.map((s, i) => (
        <li key={s.label} className={i === active ? 'is-active' : ''}>
          <span className="label">{s.label}</span> {s.text}
        </li>
      ))}
    </ol>
  )
}

/** A little made-up log-mel picture: two bands that drift, enough to read as speech. */
export function melTile(cols: number, rows: number) {
  return Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, (_, r) => Math.max(0, Math.min(1, 0.12 + 0.8 * Math.exp(-(((r - 3 - (c % 3)) / 1.5) ** 2)) + 0.5 * Math.exp(-(((r - 8 + (c % 2)) / 1.3) ** 2))))))
}
const MEL = melTile(10, 12)

const DOC = { x: 0, y: 0 }
const SPEC = { x: 2.7, y: -2.2, w: 2.2, d: 1.3 }
const MODEL = { x: 6.2, y: -5.2, layers: 4, w: 1.7, d: 1.7, layerH: 0.3, gap: 0.14 }
const CTC = { x: 9.6, y: -8.2, w: 1.3, d: 1.3, h: 0.85 }
const CKPT = { x: 12.9, y: -10.9, r: 0.75, h: 1.1 }

/** The tones of the five stations: pink text, blue sound, sand weights, orange loss, green saved. */
export const RUN_TONES: IsoTone[] = ['pink', 'blue', 'sand', 'orange', 'green']

export interface RunMachineProps {
  /** The station lit now, 0 (manifest) to 4 (checkpoint); -1 lights none. */
  active?: number
  /** A value pinned above each station, in station order; leave a slot empty to skip it. */
  values?: (string | undefined)[]
  /** The model's layer lit now, for a moving pass through the blocks. */
  layer?: number
  playing: boolean
  stepKey: unknown
  height?: number
  /** Pixels per grid unit before `fit`: lower it in a small stage so the text keeps its size. */
  unit?: number
  label: string
}

/**
 * The sfs-tiny training run as a machine: the manifest sheet feeds the feature
 * tile, the features climb the Conformer stack, the CTC block scores the letters,
 * and the checkpoint drum keeps the weights.
 */
export function RunMachine({ active = -1, values = [], layer, playing, stepKey, height = 170, unit = 26, label }: RunMachineProps) {
  const routes = [
    { from: IsoDocument.anchor(DOC, 'out'), to: IsoSpecTile.anchor(SPEC, 'in'), elbow: 'x' as const },
    { from: IsoSpecTile.anchor(SPEC, 'out'), to: IsoModel.anchor(MODEL, 'in'), elbow: 'x' as const },
    { from: IsoModel.anchor(MODEL, 'out'), to: [CTC.x, CTC.y + CTC.d, 0.45] as Point3, elbow: 'x' as const },
    { from: [CTC.x + CTC.w, CTC.y + CTC.d / 2, 0.45] as Point3, to: IsoCylinder.anchor(CKPT, 'in'), elbow: 'x' as const },
  ]
  const tones: IsoTone[] = ['pink', 'blue', 'orange', 'green']
  const tops: Point3[] = [
    [DOC.x + 0.75, DOC.y + 0.55, 0.1],
    [SPEC.x + SPEC.w / 2, SPEC.y + SPEC.d / 2, 0.15],
    [MODEL.x + MODEL.w / 2, MODEL.y + MODEL.w / 2, 4 * 0.44],
    [CTC.x + CTC.w / 2, CTC.y + CTC.d / 2, CTC.h],
    [CKPT.x, CKPT.y, CKPT.h],
  ]
  const lit = (i: number) => active === i
  return (
    <FitStage width={640} height={height} unit={unit} fit pad={10} label={label}>
      <IsoDocument {...DOC} tone="pink" lines={5} highlight={lit(0) ? [1, 2] : [1]} label="manifest" labelIcon={FileText} />
      {routes.map((r, i) => (
        <IsoWire key={i} {...r} tone={tones[i]} active={active === i || active === i + 1} />
      ))}
      <IsoSpecTile {...SPEC} data={MEL} />
      <IsoBadge at={[SPEC.x + SPEC.w / 2, SPEC.y + SPEC.d, 0]} dy={44} leader value="features" icon={AudioLines} size={12} />
      <IsoModel {...MODEL} tone="sand" active={lit(2) ? (layer ?? 3) : -1} label="Conformer" />
      <IsoBlock {...CTC} tone="orange" icon={Merge} active={lit(3)} sublabel="CTC loss" />
      <IsoCylinder {...CKPT} tone="green" rings={2} level={0.7} icon={HardDrive} glow={lit(4)} label="best.pt" labelIcon={Database} />
      {routes.map((r, i) => (
        <Packets key={i} {...r} tone={tones[i]} shape={i === 0 ? 'square' : 'dot'} count={2} size={3.8} playing={playing} stepKey={stepKey} duration={1500} />
      ))}
      {values.map((v, i) => (v ? <IsoBadge key={i} at={tops[i]} dy={-26} value={v} tone={RUN_TONES[i] === 'sand' ? (lit(i) ? 'green' : undefined) : RUN_TONES[i]} size={12} /> : null))}
    </FitStage>
  )
}

const STORE = { x: 0, y: 0, r: 0.95, h: 1.3 }
const LAPTOP = { x: 3.5, y: -3.5, size: 1.5 }
const CARD = { x: 3, y: -2.6, size: 1.2 }
const RACK = { x: 3.8, y: -3.6, size: 1.3 }
const OUT = { x: 8.6, y: -6.8, r: 0.7, h: 1 }

export interface BenchMachineProps {
  device: 'laptop' | 'gpu' | 'rack'
  /** Caption and value of the data drum, the device and the output drum. */
  store: string
  deviceLabel: string
  out?: string
  values?: [string?, string?, string?]
  /** The device is working: packets run, the GPU glows and its fans turn. */
  busy?: boolean
  /** Fan angle for the GPU, 0 to 1. */
  spin?: number
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  unit?: number
  label: string
}

/** A training bench: a drum of clips feeds a laptop or a GPU, and the weights land in a second drum. */
export function BenchMachine({ device, store, deviceLabel, out, values = [], busy = true, spin = 0, playing, stepKey, width = 640, height = 200, unit = 28, label }: BenchMachineProps) {
  const inTo = device === 'laptop' ? IsoLaptop.anchor(LAPTOP, 'in') : device === 'rack' ? IsoServer.anchor(RACK, 'in') : IsoGpu.anchor(CARD, 'in')
  const outFrom = device === 'laptop' ? IsoLaptop.anchor(LAPTOP, 'out') : device === 'rack' ? IsoServer.anchor(RACK, 'out') : IsoGpu.anchor(CARD, 'out')
  const feed = { from: IsoCylinder.anchor(STORE, 'out'), to: inTo, elbow: 'x' as const }
  const save = { from: outFrom, to: IsoCylinder.anchor(OUT, 'in'), elbow: 'x' as const }
  const deviceTop: Point3 = device === 'laptop' ? [LAPTOP.x + 1, LAPTOP.y + 0.8, 1.4] : device === 'rack' ? [RACK.x + 0.8, RACK.y + 0.7, 2.7] : [CARD.x + 1.4, CARD.y + 0.2, 1.1]
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoCylinder {...STORE} tone="blue" rings={3} level={0.75} icon={AudioLines} label={store} />
      <IsoWire {...feed} tone="blue" active={busy} />
      {device === 'laptop' ? <IsoLaptop {...LAPTOP} tone="blue" label={deviceLabel} labelIcon={Laptop} /> : device === 'rack' ? <IsoServer {...RACK} tone="green" units={8} busy={busy} label={deviceLabel} labelIcon={Server} /> : <IsoGpu {...CARD} busy={busy} spin={spin} label={deviceLabel} labelIcon={Cpu} />}
      {out && <IsoWire {...save} tone="green" active={busy} />}
      {out && <IsoCylinder {...OUT} tone="green" rings={2} level={0.6} icon={HardDrive} label={out} />}
      {busy && <Packets {...feed} tone="blue" count={3} size={4} playing={playing} stepKey={stepKey} duration={1400} />}
      {busy && out && <Packets {...save} tone="green" count={2} size={4} playing={playing} stepKey={stepKey} duration={1400} />}
      {values[0] && <IsoBadge at={[STORE.x, STORE.y, STORE.h]} dx={-30} dy={-24} value={values[0]} tone="blue" />}
      {values[1] && <IsoBadge at={deviceTop} dy={-26} value={values[1]} tone="orange" />}
      {values[2] && <IsoBadge at={[OUT.x, OUT.y, OUT.h]} dy={-24} value={values[2]} tone="green" />}
    </FitStage>
  )
}

const YOU = { x: 0, y: 0, size: 1.2 }
const POD = { x: 3, y: -3.2, w: 5.2, d: 2.2, h: 0.3 }
const POD_GPU = { x: 4.9, y: -2.9, z: POD.h, size: 1.25 }
const DISK = { x: 3.3, y: -2.0, z: POD.h, w: 1.2, d: 0.9, h: 0.55 }
const VOLUME = { x: 11.5, y: -6.2, r: 1.05, h: 1.4 }

export interface PodMachineProps {
  /** Stopped: the GPU is released (faded), the container disk is wiped (red), the volume keeps its files. */
  stopped?: boolean
  /** Which way the files move: commands and data in to train, or the weights back home. */
  flow?: 'train' | 'home' | 'none'
  gpuLabel?: string
  /** Values pinned above the laptop, the GPU, the container disk and the volume. */
  values?: { you?: string; gpu?: string; disk?: string; volume?: string }
  /** The volume's caption. */
  volumeLabel?: string
  spin?: number
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  unit?: number
  label: string
}

/**
 * A rented pod as a machine: your laptop on the left sends commands to the pod
 * tray, which holds the GPU and its container disk, and the GPU writes to the
 * network volume drum on the right, which lives outside the pod.
 */
export function PodMachine({ stopped = false, flow = 'train', gpuLabel = 'RTX 4090', values = {}, volumeLabel = '/workspace', spin = 0, playing, stepKey, width = 640, height = 200, unit = 26, label }: PodMachineProps) {
  const toPod = { from: IsoLaptop.anchor(YOU, 'out'), to: [POD.x + 0.6, POD.y + POD.d, POD.h / 2] as Point3, elbow: 'x' as const }
  const toVolume = { from: IsoGpu.anchor(POD_GPU, 'out'), to: IsoCylinder.anchor(VOLUME, 'in'), elbow: 'x' as const }
  const moving = !stopped && flow !== 'none'
  const home = flow === 'home'
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoPlatform {...POD} tone="sand">
        <IsoBlock {...DISK} tone={stopped ? 'red' : 'amber'} state={stopped ? 'fail' : undefined} icon={HardDrive} shadow={false} />
        <g opacity={stopped ? 0.4 : 1}>
          <IsoGpu {...POD_GPU} busy={!stopped && !home} spin={spin} />
        </g>
      </IsoPlatform>
      <IsoLaptop {...YOU} tone="blue" label="you" labelIcon={Laptop} />
      <IsoWire {...toPod} tone="blue" dashed={stopped} active={moving && !home} />
      <IsoWire {...toVolume} tone="green" dashed={stopped} active={moving} />
      <IsoCylinder {...VOLUME} tone="blue" rings={3} level={0.7} icon={Database} glow={stopped} label={volumeLabel} />
      {moving && <Packets {...toPod} tone={home ? 'green' : 'blue'} count={2} size={4} reverse={home} playing={playing} stepKey={stepKey} duration={1500} />}
      {moving && <Packets {...toVolume} tone="green" count={3} size={4} reverse={home} playing={playing} stepKey={stepKey} duration={1500} />}
      <IsoBadge at={[POD.x + POD.w / 2, POD.y + POD.d, 0]} dx={-40} dy={46} leader value={stopped ? 'pod stopped' : `pod · ${gpuLabel}`} icon={Server} tone={stopped ? undefined : 'green'} size={12} />
      {values.you && <IsoBadge at={[YOU.x + 0.7, YOU.y + 0.6, 1.2]} dx={-30} dy={-24} value={values.you} tone="blue" size={12} />}
      {values.gpu && <IsoBadge at={[POD_GPU.x + 1.45, POD_GPU.y + 0.25, POD.h + 1.1]} dy={-50} leader value={values.gpu} tone={stopped ? undefined : 'green'} size={12} />}
      {values.disk && <IsoBadge at={[DISK.x + DISK.w / 2, DISK.y + DISK.d / 2, DISK.z + DISK.h]} dx={-46} dy={-16} leader value={values.disk} tone={stopped ? 'red' : 'amber'} size={12} />}
      {values.volume && <IsoBadge at={[VOLUME.x, VOLUME.y, VOLUME.h]} dy={-24} value={values.volume} tone="blue" size={12} />}
    </FitStage>
  )
}

const TALKER = { x: 0, y: 0.4, size: 1.5 }
const ENC = { x: 2.9, y: -3.3, layers: 5, w: 2.6, d: 2.6, layerH: 0.5, gap: 0.2 }
const JOINT = { x: 6.9, y: -6.9, w: 2.2, d: 2.2, h: 1.6 }
const SHEET = { x: 10.6, y: -10.2, size: 1.6 }

export interface ParakeetMachineProps {
  /** The encoder stack: training, or frozen (faded, with a lock). */
  encoder?: 'train' | 'frozen'
  /** The joint block's tone: sand as Parakeet ships, blue once it has the new rows, orange when they break it. */
  jointTone?: IsoTone
  /** Values pinned above the speaker, the encoder, the joint and the transcript. */
  values?: { voice?: string; encoder?: string; joint?: string; out?: string }
  /** Tone of the transcript sheet and its badge: pink for Latin letters, blue for Devanagari, orange for a broken one. */
  outTone?: IsoTone
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  unit?: number
  label: string
}

/**
 * Parakeet as a machine: a speaker's Hindi goes up the encoder stack, the
 * decoder-and-joint block picks a piece from its vocabulary for each frame, and
 * the pieces land on the transcript sheet.
 */
export function ParakeetMachine({ encoder = 'train', jointTone = 'sand', values = {}, outTone = 'pink', playing, stepKey, width = 640, height = 200, unit = 18, label }: ParakeetMachineProps) {
  const frozen = encoder === 'frozen'
  // The joint's pill rises on a leader whenever the encoder carries one, so the two never touch.
  const jointText = values.joint ? `joint · ${values.joint}` : 'decoder + joint'
  const lift = !!values.encoder
  const toEnc = { from: IsoTalker.anchor(TALKER, 'out'), to: IsoModel.anchor(ENC, 'in'), elbow: 'x' as const }
  const toJoint = { from: IsoModel.anchor(ENC, 'out'), to: boxAnchor(JOINT, 'in'), elbow: 'x' as const }
  const toSheet = { from: boxAnchor(JOINT, 'out'), to: IsoDocument.anchor(SHEET, 'in'), elbow: 'x' as const }
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoPlatform x={-1.2} y={-0.6} z={-0.2} w={3} d={3.2} h={0.2} tone="orange" />
      <IsoPlatform x={2} y={-4.2} z={-0.2} w={4} d={4.4} h={0.2} tone={frozen ? 'teal' : 'pink'} />
      <IsoPlatform x={6} y={-7.8} z={-0.2} w={3.8} d={4} h={0.2} tone={jointTone} />
      <IsoPlatform x={9.8} y={-11.2} z={-0.2} w={3.6} d={3.4} h={0.2} tone={outTone} />
      <IsoTalker {...TALKER} speaking={playing} />
      <IsoWire {...toEnc} tone="orange" />
      <g opacity={frozen ? 0.85 : 1}>
        <IsoModel {...ENC} tone={frozen ? 'teal' : 'pink'} label="encoder" labelIcon={frozen ? Lock : undefined} />
      </g>
      <IsoWire {...toJoint} tone="pink" />
      <IsoBlock {...JOINT} tone={jointTone} icon={Combine} />
      <IsoWire {...toSheet} tone={outTone} />
      <IsoDocument {...SHEET} tone={outTone} lines={5} highlight={[0, 1]} label={values.out ?? 'transcript'} labelIcon={FileText} />
      <Packets {...toEnc} tone="orange" count={3} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <Packets {...toJoint} tone="pink" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <Packets {...toSheet} tone={outTone} shape="square" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      {values.voice && <IsoBadge at={[TALKER.x, TALKER.y, 0]} dx={-30} dy={26} value={values.voice} tone="orange" size={12} />}
      {values.encoder && <IsoBadge at={[ENC.x + ENC.w / 2, ENC.y + ENC.d / 2, 3.5]} dy={-24} value={values.encoder} tone={frozen ? undefined : 'pink'} icon={frozen ? Lock : undefined} size={12} />}
      <IsoBadge at={[JOINT.x + JOINT.w / 2, JOINT.y + JOINT.d / 2, JOINT.h]} dy={lift ? -84 : -26} leader={lift} value={jointText} tone={jointTone === 'sand' ? undefined : jointTone} size={12} />
    </FitStage>
  )
}

export interface MixSource {
  label: string
  /** Sizes the drum; leave it out to size the drum by its share. */
  hours?: number
  /** Share of the training clips drawn from it, 0 to 1. */
  share: number
  tone: IsoTone
}

const MIX_STEP = 3.2
const BUS = 1.9

/**
 * The data mix as a machine: one drum per source, sized by its hours, each
 * dropping clips onto a conveyor in proportion to its sampling share, and the
 * conveyor feeding the model.
 */
export function MixMachine({ sources, playing, stepKey, width = 640, height = 200, unit = 16, label }: { sources: MixSource[]; playing: boolean; stepKey: unknown; width?: number; height?: number; unit?: number; label: string }) {
  const most = Math.max(...sources.map(s => s.hours ?? 0))
  const end = sources.length * MIX_STEP + 0.4
  const model = { x: end - 0.9, y: -end + BUS - 1.8, layers: 3, w: 1.8, d: 1.8, layerH: 0.3, gap: 0.14 }
  const bus = { from: [0, BUS, 0.2] as Point3, to: [end, -end + BUS, 0.2] as Point3 }
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoWire {...bus} tone="green" />
      {sources.map((s, i) => {
        const r = 0.45 + 0.75 * Math.sqrt(s.hours === undefined ? s.share : s.hours / most)
        const x = i * MIX_STEP
        const y = -i * MIX_STEP
        const drop = { from: [x, y + r, 0.3] as Point3, to: [x, y + BUS, 0.3] as Point3 }
        return (
          <g key={s.label}>
            <IsoWire {...drop} tone={s.tone} arrow="none" />
            <IsoCylinder x={x} y={y} r={r} h={0.6 + r} tone={s.tone} rings={2} level={0.7} icon={Database} />
            <Packets {...drop} tone={s.tone} count={Math.max(1, Math.round(s.share * 8))} size={3.6} playing={playing} stepKey={stepKey} duration={1400} />
            <IsoBadge at={[x, y, 0.6 + r]} dy={i % 2 ? -54 : -20} leader={i % 2 === 1} value={`${s.label} ${(s.share * 100).toFixed(0)}%`} tone={s.tone === 'sand' ? undefined : s.tone} size={12} />
          </g>
        )
      })}
      <Packets {...bus} tone="green" count={6} size={3.6} playing={playing} stepKey={stepKey} duration={2600} />
      <IsoModel {...model} tone="blue" label="Parakeet" />
    </FitStage>
  )
}

const LAB_SET = { x: 0, y: 0, r: 0.95, h: 1.3 }
const LAB_MODEL = { x: 3.4, y: -3.3, w: 1.5, d: 1.5, h: 1.1 }
const LAB_NORM = { x: 7.4, y: -7.1, w: 1.3, d: 1.3, h: 0.8 }
const LAB_SHEET = { x: 11.2, y: -10.6, size: 1.2 }

export interface LabMachineProps {
  /** Caption of the test-set drum, the model block and the score sheet. */
  set: string
  model: string
  modelTone?: IsoTone
  /** The normaliser's rule, or undefined when the text is compared raw. */
  norm?: string
  score: string
  scoreTone?: IsoTone
  values?: { set?: string; model?: string }
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  unit?: number
  label: string
}

/**
 * Evaluation as a machine: the clips of a test set go through the model, the
 * transcripts and references go through the same normaliser, and the scorer
 * writes one corpus WER on the sheet.
 */
export function LabMachine({ set, model, modelTone = 'sand', norm, score, scoreTone = 'blue', values = {}, playing, stepKey, width = 640, height = 190, unit = 18, label }: LabMachineProps) {
  const toModel = { from: IsoCylinder.anchor(LAB_SET, 'out'), to: boxAnchor(LAB_MODEL, 'in'), elbow: 'x' as const }
  const toNorm = { from: boxAnchor(LAB_MODEL, 'out'), to: boxAnchor(LAB_NORM, 'in'), elbow: 'x' as const }
  const toSheet = { from: boxAnchor(LAB_NORM, 'out'), to: IsoDocument.anchor(LAB_SHEET, 'in'), elbow: 'x' as const }
  const modelText = values.model ? `${model} · ${values.model}` : model
  const normText = norm ?? 'no normaliser'
  // The normaliser's pill rises on a leader when it and the model's would touch.
  const lift = modelText.length + normText.length > 26
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoPlatform x={-1.9} y={-1.9} z={-0.2} w={3.8} d={3.8} h={0.2} tone="blue" />
      <IsoPlatform x={2.4} y={-4.3} z={-0.2} w={3.5} d={3.5} h={0.2} tone={modelTone} />
      <IsoPlatform x={6.5} y={-8} z={-0.2} w={3.1} d={3.1} h={0.2} tone={norm ? 'green' : 'sand'} />
      <IsoPlatform x={10.3} y={-11.5} z={-0.2} w={3.6} d={3.2} h={0.2} tone={scoreTone} />
      <IsoCylinder {...LAB_SET} tone="blue" rings={3} level={0.75} icon={AudioLines} label={set} />
      <IsoWire {...toModel} tone="blue" />
      <IsoBlock {...LAB_MODEL} tone={modelTone} icon={Cpu} />
      <IsoWire {...toNorm} tone="pink" />
      <g opacity={norm ? 1 : 0.45}>
        <IsoBlock {...LAB_NORM} tone={norm ? 'green' : 'sand'} icon={Filter} />
      </g>
      <IsoWire {...toSheet} tone={scoreTone} />
      <IsoDocument {...LAB_SHEET} tone={scoreTone} lines={4} highlight={[0]} label={score} labelIcon={FileText} />
      <Packets {...toModel} tone="blue" count={3} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <Packets {...toNorm} tone="pink" shape="square" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <Packets {...toSheet} tone={scoreTone} shape="square" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <IsoBadge at={[LAB_MODEL.x + 0.75, LAB_MODEL.y + 0.75, LAB_MODEL.h]} dy={-26} value={modelText} tone={modelTone === 'sand' ? undefined : modelTone} size={12} />
      <IsoBadge at={[LAB_NORM.x + 0.65, LAB_NORM.y + 0.65, LAB_NORM.h]} dy={lift ? -60 : -26} leader={lift} value={normText} tone={norm ? 'green' : undefined} size={12} />
      {values.set && <IsoBadge at={[LAB_SET.x, LAB_SET.y, LAB_SET.h]} dy={-24} value={values.set} tone="blue" size={12} />}
    </FitStage>
  )
}

export interface TrackStop {
  label: string
  /** The pill above the stop. */
  value?: string
  tone: IsoTone
  icon?: LucideIcon
  /** How full a drum is, 0 to 1. */
  level?: number
  active?: boolean
  dim?: boolean
}

const TRACK_STEP = 3.4
const STOP = { w: 1.4, d: 1.4, h: 0.9 }
const DRUM = { r: 0.75, h: 1.1 }

/**
 * Stops in a row, left to right, as blocks or drums, joined by wires unless
 * `wires` is off. Each carries a value above it and its name at its foot; the
 * pills of neighbours alternate in height so they never touch.
 */
export function Track({ stops, drums = false, wires = true, playing, stepKey, width = 640, height = 200, unit = 20, label }: { stops: TrackStop[]; drums?: boolean; wires?: boolean; playing: boolean; stepKey: unknown; width?: number; height?: number; unit?: number; label: string }) {
  const at = (i: number) => ({ x: i * TRACK_STEP, y: -i * TRACK_STEP })
  const side = (i: number, s: 'in' | 'out') => (drums ? IsoCylinder.anchor({ ...at(i), ...DRUM }, s) : boxAnchor({ ...at(i), ...STOP }, s))
  const routes = stops.slice(1).map((_, i) => ({ from: side(i, 'out'), to: side(i + 1, 'in'), elbow: 'x' as const }))
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      {wires && routes.map((r, i) => <IsoWire key={i} {...r} tone={stops[i + 1].dim ? undefined : stops[i].tone} dashed={stops[i + 1].dim} />)}
      {stops.map((s, i) => {
        const { x, y } = at(i)
        const top: Point3 = drums ? [x, y, DRUM.h] : [x + STOP.w / 2, y + STOP.d / 2, STOP.h]
        const foot: Point3 = drums ? [x, y + DRUM.r, 0] : [x + STOP.w / 2, y + STOP.d, 0]
        const odd = i % 2 === 1
        return (
          <g key={s.label}>
            <g opacity={s.dim ? 0.5 : 1}>{drums ? <IsoCylinder {...at(i)} {...DRUM} tone={s.tone} rings={2} level={s.level ?? 0.7} icon={s.icon} glow={s.active} /> : <IsoBlock {...at(i)} {...STOP} tone={s.tone} icon={s.icon} active={s.active} />}</g>
            {s.value && <IsoBadge at={top} dy={odd ? -54 : -22} leader={odd} value={s.value} tone={s.tone === 'sand' ? undefined : s.tone} size={12} />}
            <IsoBadge at={foot} dy={odd ? 48 : 18} leader={odd} value={s.label} size={12} />
          </g>
        )
      })}
      {wires && routes.map((r, i) => (stops[i + 1].dim ? null : <Packets key={i} {...r} tone={stops[i].tone} count={2} size={3.8} playing={playing} stepKey={stepKey} duration={1500} />))}
    </FitStage>
  )
}

export interface TowerPart {
  label: string
  tone: IsoTone
}

const TOWER = { w: 3, d: 3, tall: 7, step: 7.5, floor: 0.1 }
const BAND_GAP = 30

/** Leader pills in a column right of the last tower, one per part, in tower order, never touching. */
function TowerLabels({ stack, towers, x, y, format }: { stack: { pieces: { z: number; h: number; part: TowerPart; v: number }[] }; towers: { values: number[] }[]; x: number; y: number; format: (v: number) => string }) {
  const { project } = useIso()
  const rows = stack.pieces.map((p, j) => ({ p, j, sy: project([x, y, p.z + p.h / 2])[1] })).sort((a, b) => a.sy - b.sy)
  let floor = -Infinity
  return (
    <>
      {rows.map(({ p, j, sy }) => {
        const at = Math.max(sy, floor + BAND_GAP)
        floor = at
        const low = towers[0].values[j]
        return <IsoBadge key={j} at={[x, y, p.z + p.h / 2]} dx={175} dy={at - sy} leader value={`${p.part.label} · ${format(low)} to ${format(p.v)}`} tone={p.part.tone === 'sand' ? undefined : p.part.tone} size={12} />
      })}
    </>
  )
}

/**
 * Stacked columns drawn to scale on one platform: each tower is the same
 * parts stacked in order and its total sits on top. Every part is named in a
 * pill beside the last tower with both of its ends, and a dashed line joins
 * the same part across the towers so you see it grow. The two thinnest parts
 * keep a floor of 0.1 so they stay visible.
 */
export function Towers({ parts, towers, format, width = 640, height = 240, unit = 20, label }: { parts: TowerPart[]; towers: { label: string; values: number[] }[]; format: (v: number) => string; width?: number; height?: number; unit?: number; label: string }) {
  const max = Math.max(...towers.map(t => t.values.reduce((s, v) => s + v, 0)))
  const h = (v: number) => (TOWER.tall * v) / max
  const stacks = towers.map((t, i) => {
    let z = 0
    return {
      x: i * TOWER.step,
      y: -i * TOWER.step,
      total: t.values.reduce((s, v) => s + v, 0),
      pieces: t.values.map((v, j) => {
        const piece = { z, h: Math.max(TOWER.floor, h(v)), part: parts[j], v }
        z += piece.h
        return piece
      }),
      top: 0,
    }
  })
  stacks.forEach(s => (s.top = s.pieces.reduce((m, p) => Math.max(m, p.z + p.h), 0)))
  const last = stacks[stacks.length - 1]
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoPlatform x={-1} y={-(towers.length - 1) * TOWER.step - 1} z={-0.2} w={(towers.length - 1) * TOWER.step + TOWER.w + 2} d={(towers.length - 1) * TOWER.step + TOWER.d + 2} h={0.2} tone="sand" />
      {stacks.slice(1).map((s, i) =>
        s.pieces.map((p, j) => {
          const a = stacks[i].pieces[j]
          return <IsoWire key={`${i}-${j}`} from={[stacks[i].x + TOWER.w, stacks[i].y + TOWER.d / 2, a.z + a.h]} to={[s.x, s.y + TOWER.d / 2, p.z + p.h]} arrow="none" dashed />
        }),
      )}
      {stacks.map((s, i) => (
        <g key={towers[i].label}>
          {s.pieces.map((p, j) => (
            <IsoBlock key={j} x={s.x} y={s.y} z={p.z} w={TOWER.w} d={TOWER.d} h={p.h} tone={p.part.tone} shadow={j === 0} />
          ))}
          <IsoBadge at={[s.x + TOWER.w / 2, s.y + TOWER.d / 2, s.top]} dy={-24} value={`${towers[i].label} · ${format(s.total)}`} size={12} />
        </g>
      ))}
      <TowerLabels stack={last} towers={towers} x={last.x + TOWER.w} y={last.y + TOWER.d / 2} format={format} />
    </FitStage>
  )
}

export interface ShelfItem {
  label: string
  /** Drawn to scale: the block's height, or ignored for sheets. */
  value: number
  /** The pill on top of the block or sheet. */
  text: string
  tone: IsoTone
  icon?: LucideIcon
}

const SHELF_STEP = 3.6
const SHELF_STEP_FEW = 5
const SHELF_W = 2.1

/**
 * A row of things, one per item, left to right: blocks whose
 * heights are drawn to scale, or flat transcript sheets when `sheets` is set.
 * Each carries its value on top and its name in a pill at its foot.
 */
export function Shelf({ items, max, sheets = false, width = 640, height = 200, unit = 22, label }: { items: ShelfItem[]; max?: number; sheets?: boolean; width?: number; height?: number; unit?: number; label: string }) {
  const top = max ?? Math.max(...items.map(i => i.value))
  const tall = 5
  const step = items.length <= 3 ? SHELF_STEP_FEW : SHELF_STEP
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      {items.map((it, i) => {
        const x = i * step
        const y = -i * step
        const h = Math.max(0.12, (tall * it.value) / top)
        return (
          <g key={it.label}>
            <IsoPlatform x={x - 0.6} y={y - 0.6} z={-0.2} w={SHELF_W + 1.2} d={SHELF_W + 1.2} h={0.2} tone={it.tone} />
            {sheets ? <IsoDocument x={x} y={y} size={1.05} tone={it.tone} lines={5} highlight={[0, 1, 2]} /> : <IsoBlock x={x} y={y} w={SHELF_W} d={SHELF_W} h={h} tone={it.tone} icon={it.icon} />}
            <IsoBadge at={[x + SHELF_W / 2, y + SHELF_W / 2, sheets ? 0.1 : h]} dy={i % 2 ? -46 : -22} leader={i % 2 === 1} value={it.text} tone={it.tone === 'sand' ? undefined : it.tone} size={12} />
            <IsoBadge at={[x + SHELF_W / 2, y + SHELF_W, 0]} dy={i % 2 ? 46 : 18} leader={i % 2 === 1} value={it.label} size={12} />
          </g>
        )
      })}
    </FitStage>
  )
}
