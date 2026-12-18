import { Archive, Cpu, FileCode, FileText, Globe, History, Ruler, Server } from 'lucide-react'
import { FitStage } from '../../build/_shared/machines'
import { IsoBadge, IsoBlock, IsoBox, IsoCylinder, IsoDocument, IsoLaptop, IsoModel, IsoPhone, IsoPlatform, IsoServer, IsoTalker, IsoTokenTray, IsoWaveRibbon, IsoWire, Packets, boxAnchor, type IsoTone, type Point3 } from '../../../ui'

export { FitStage, RecapCards, Shelf, Split, type ShelfItem } from '../../build/_shared/machines'

/** A made-up tone word as a waveform: eight bursts, one per letter. */
const TONES = Array.from({ length: 96 }, (_, i) => {
  const k = i % 12
  return (k < 9 ? Math.sin((k / 9) * Math.PI) : 0) * (0.55 + 0.35 * Math.sin(i * 1.7))
})

const TALK = { x: 0, y: 0.4, size: 1.7 }
const RIBBON = { x: 2.6, y: -1.6, length: 4.2, depth: 1.8 }
const PAST = { x: 3, y: -4.2, r: 0.9, h: 1.3 }
const ENCODER = { x: 8, y: -6, layers: 5, w: 2.3, d: 2.3, layerH: 0.5, gap: 0.2 }
const OUT_TRAY = { x: 11.6, y: -9.6 }

export interface StreamMachineProps {
  /** How much of the recording has arrived, 0 to 1. */
  progress: number
  /** The letters written so far. */
  written: string
  /** Leave the settings out for the offline recogniser, which waits for the whole recording. */
  setting?: { chunk: number; lookahead: number; left: number }
  /** The wait before any text, pinned over the tray: the offline recogniser's delay. */
  wait?: string
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  unit?: number
  label: string
}

/**
 * A streaming recogniser as a machine: the speaker's tone word fills the
 * waveform strip as it arrives, each chunk (with its lookahead, and the left
 * context from the past drum) goes up the encoder, and the letters land on the
 * tray as soon as their chunk is done.
 */
export function StreamMachine({ progress, written, setting, wait, playing, stepKey, width = 640, height = 190, unit = 18, label }: StreamMachineProps) {
  const toRibbon = { from: IsoTalker.anchor(TALK, 'out'), to: IsoWaveRibbon.anchor(RIBBON, 'in'), elbow: 'x' as const }
  const toEncoder = { from: IsoWaveRibbon.anchor(RIBBON, 'out'), to: IsoModel.anchor(ENCODER, 'in'), elbow: 'x' as const }
  const tokens = written ? written.split('') : ['…']
  const toTray = { from: IsoModel.anchor(ENCODER, 'out'), to: IsoTokenTray.anchor({ ...OUT_TRAY, tokens }, 'in'), elbow: 'x' as const }
  const past = setting && setting.left > 0
  const toPast = { from: [PAST.x + PAST.r, PAST.y, 0.4] as Point3, to: IsoModel.anchor(ENCODER, 'back-in'), elbow: 'x' as const }
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoPlatform x={-1.2} y={-0.6} z={-0.2} w={3} d={3.2} h={0.2} tone="orange" />
      <IsoPlatform x={1.8} y={-2.8} z={-0.2} w={6} d={3.6} h={0.2} tone="blue" />
      <IsoPlatform x={7} y={-7} z={-0.2} w={4} d={4} h={0.2} tone="sand" />
      <IsoPlatform x={10.6} y={-10.8} z={-0.2} w={5.2} d={3.2} h={0.2} tone="pink" />
      {past && <IsoWire {...toPast} tone="sand" dashed />}
      {past && <IsoCylinder {...PAST} tone="sand" rings={2} level={0.7} icon={History} />}
      <IsoTalker {...TALK} speaking={playing && progress < 1} />
      <IsoWire {...toRibbon} tone="blue" />
      <IsoWaveRibbon {...RIBBON} samples={TONES} progress={progress} />
      <IsoWire {...toEncoder} tone="blue" />
      <IsoModel {...ENCODER} tone="sand" active={written ? 4 : -1} />
      <IsoWire {...toTray} tone="pink" />
      <IsoTokenTray {...OUT_TRAY} tokens={tokens} tone="pink" active={written ? tokens.length - 1 : -1} />
      <Packets {...toRibbon} tone="blue" count={2} size={4} playing={playing} stepKey={stepKey} duration={1400} />
      {(setting || progress >= 1) && <Packets {...toEncoder} tone="blue" shape="square" count={setting ? 3 : 1} size={4} playing={playing} stepKey={stepKey} duration={1400} />}
      {written && <Packets {...toTray} tone="pink" count={2} size={4} playing={playing} stepKey={stepKey} duration={1400} />}
      <IsoBadge at={[RIBBON.x + 0.4, RIBBON.y + 1, 0.1]} dy={28} value={setting ? `chunk ${setting.chunk} ms` : 'the whole recording'} tone="blue" size={12} />
      {setting && setting.lookahead > 0 && <IsoBadge at={[RIBBON.x + RIBBON.length, RIBBON.y + 0.5, 0.1]} dx={64} dy={28} value={`+${setting.lookahead} ms ahead`} tone="pink" size={12} />}
      {past && <IsoBadge at={[PAST.x, PAST.y, PAST.h]} dx={-8} dy={-26} value={`${setting.left} ms past`} size={12} />}
      {wait && <IsoBadge at={[OUT_TRAY.x + 1, OUT_TRAY.y + 0.6, 0.6]} dy={-30} value={`waits ${wait}`} tone="orange" size={12} />}
    </FitStage>
  )
}

const BIG = { x: 0, y: 0, w: 2, d: 2 }
const ROUND = { x: 3.8, y: -3.2, w: 1.3, d: 1.3, h: 0.9 }
const SMALL = { x: 6.8, y: -6.4, w: 2, d: 2 }

/**
 * Quantisation as a machine: the float32 weight block, the rounder, and the
 * smaller block it leaves. Block heights are drawn to scale with the bits.
 */
export function QuantMachine({ bits, before, after, playing, stepKey, width = 640, height = 190, unit = 20, label }: { bits: number; before: string; after: string; playing: boolean; stepKey: unknown; width?: number; height?: number; unit?: number; label: string }) {
  const H = 2.4
  const h = Math.max(0.12, (H * bits) / 32)
  const toRound = { from: boxAnchor({ ...BIG, h: H }, 'out', 0.35), to: boxAnchor(ROUND, 'in'), elbow: 'x' as const }
  const toSmall = { from: boxAnchor(ROUND, 'out'), to: boxAnchor({ ...SMALL, h }, 'in', 0.5), elbow: 'x' as const }
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoBox {...BIG} h={H} tone="blue" />
      <IsoWire {...toRound} tone="blue" />
      <IsoBlock {...ROUND} tone="amber" icon={Ruler} sublabel="round" />
      <IsoWire {...toSmall} tone="green" />
      <IsoBox {...SMALL} h={h} tone="green" />
      <Packets {...toRound} tone="blue" count={3} size={4} playing={playing} stepKey={stepKey} duration={1400} />
      <Packets {...toSmall} tone="green" shape="square" count={3} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoBadge at={[BIG.x + 1, BIG.y + 1, H]} dy={-22} value={`32 bits · ${before}`} tone="blue" size={12} />
      <IsoBadge at={[SMALL.x + 1, SMALL.y + 1, h]} dy={-22} value={`${bits} bits · ${after}`} tone="green" size={12} />
    </FitStage>
  )
}

const PT = { x: 0, y: 0, layers: 3, w: 1.6, d: 1.6, layerH: 0.3, gap: 0.14 }
const EXPORT = { x: 3.4, y: -3, w: 1.2, d: 1.2, h: 0.8 }
const FILE = { x: 6.4, y: -5.6, size: 1.2 }
const RUNTIME = { x: 10.4, y: -9.4, size: 0.9 }

/** ONNX as a machine: the PyTorch model is traced once, the graph lands in one file, and onnxruntime runs that file. */
export function OnnxMachine({ active, playing, stepKey, width = 640, height = 180, unit = 20, label }: { active: number; playing: boolean; stepKey: unknown; width?: number; height?: number; unit?: number; label: string }) {
  const r1 = { from: IsoModel.anchor(PT, 'out'), to: boxAnchor(EXPORT, 'in'), elbow: 'x' as const }
  const r2 = { from: boxAnchor(EXPORT, 'out'), to: IsoDocument.anchor(FILE, 'in'), elbow: 'x' as const }
  const r3 = { from: IsoDocument.anchor(FILE, 'out'), to: IsoServer.anchor(RUNTIME, 'in'), elbow: 'x' as const }
  const routes = [r1, r2, r3]
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      <IsoModel {...PT} tone="sand" active={active === 0 ? 2 : -1} label="PyTorch" />
      {routes.map((r, i) => (
        <IsoWire key={i} {...r} tone={i === 0 ? 'blue' : 'pink'} active={active === i + 1} />
      ))}
      <IsoBlock {...EXPORT} tone="amber" icon={Archive} active={active === 1} sublabel="export" />
      <IsoDocument {...FILE} tone="pink" lines={5} highlight={active >= 2 ? [0, 1, 2] : []} label="model.onnx" labelIcon={FileCode} />
      <IsoServer {...RUNTIME} tone="green" busy={active >= 3} label="onnxruntime" labelIcon={Cpu} />
      {routes.map((r, i) => (
        <Packets key={i} {...r} tone={i === 0 ? 'blue' : 'pink'} shape="square" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      ))}
    </FitStage>
  )
}

const CLIENT = { x: 0, y: 0, size: 1.3 }
const API = { x: 4.4, y: -3.6, size: 1 }
const SERVED = { x: 8.6, y: -7.6, layers: 3, w: 1.6, d: 1.6, layerH: 0.3, gap: 0.14 }

export interface ServeMachineProps {
  /** How the audio travels: one file and one answer, or a stream both ways. 'none' draws the gap before there is an API. */
  mode: 'batch' | 'stream' | 'none'
  client?: 'phone' | 'browser'
  /** Values pinned above the app, the API server and the model. When the app's and the server's would touch, the server's rises above on a leader. */
  values?: { client?: string; api?: string; model?: string }
  apiTone?: IsoTone
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  unit?: number
  label: string
}

/**
 * Serving as a machine: the app on the left, the API server in the middle,
 * the model on the right. Blue packets are audio going in, pink ones text
 * coming back.
 */
export function ServeMachine({ mode, client = 'browser', values = {}, apiTone = 'green', playing, stepKey, width = 640, height = 190, unit = 20, label }: ServeMachineProps) {
  const from = client === 'phone' ? IsoPhone.anchor(CLIENT, 'out') : IsoLaptop.anchor(CLIENT, 'out')
  const toApi = { from, to: IsoServer.anchor(API, 'in'), elbow: 'x' as const }
  const toModel = { from: IsoServer.anchor(API, 'out'), to: IsoModel.anchor(SERVED, 'in'), elbow: 'x' as const }
  const none = mode === 'none'
  const audio = mode === 'stream' ? 4 : 1
  const lift = (values.client?.length ?? 0) + (values.api?.length ?? 0) > 30
  return (
    <FitStage width={width} height={height} unit={unit} fit pad={10} label={label}>
      {client === 'phone' ? <IsoPhone {...CLIENT} tone="blue" label="phone app" /> : <IsoLaptop {...CLIENT} tone="blue" label="browser" labelIcon={Globe} />}
      <IsoWire {...toApi} tone="blue" dashed={none} arrow="both" />
      <g opacity={none ? 0.4 : 1}>
        <IsoServer {...API} tone={apiTone} busy={!none} label={mode === 'stream' ? 'WebSocket /stream' : mode === 'batch' ? 'POST /transcribe' : 'no API yet'} labelIcon={Server} />
      </g>
      <IsoWire {...toModel} tone="pink" dashed={none} arrow="both" />
      <IsoModel {...SERVED} tone="sand" label="model" />
      {!none && <Packets {...toApi} tone="blue" shape="square" count={audio} size={mode === 'batch' ? 6 : 4} playing={playing} stepKey={stepKey} duration={1600} />}
      {!none && <Packets {...toApi} tone="pink" count={audio} size={4} reverse playing={playing} stepKey={`${String(stepKey)}-back`} duration={mode === 'batch' ? 2600 : 1600} />}
      {!none && <Packets {...toModel} tone="blue" shape="square" count={audio} size={4} playing={playing} stepKey={stepKey} duration={1600} />}
      {values.client && <IsoBadge at={[CLIENT.x + 0.8, CLIENT.y + 0.6, 1.3]} dy={-24} value={values.client} tone="blue" size={12} />}
      {values.api && <IsoBadge at={[API.x + 0.6, API.y + 0.6, 2.1]} dy={lift ? -58 : -24} leader={lift} value={values.api} tone={apiTone} size={12} />}
      {values.model && <IsoBadge at={[SERVED.x + 0.8, SERVED.y + 0.8, 1.3]} dy={-24} value={values.model} tone="pink" icon={FileText} size={12} />}
    </FitStage>
  )
}
