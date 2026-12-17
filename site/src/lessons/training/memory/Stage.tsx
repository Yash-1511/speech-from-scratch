import { useEffect, useState, type ReactNode } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, IsoBadge, IsoBlock, IsoBounds, IsoGpu, IsoModel, IsoStage, IsoWire, Packets, Segmented, Slider, Toggle, formatNumber, toneClass, useIso, useReducedMotion, usePlayhead, CellGrid, StackBar, type BarPart, type Cell, type IsoTone } from '../../../ui'
import { formatParams } from '../../encoders/_shared/params'
import { GPUS, SIZES, fmtGb, gb, memory, type GpuName, type MemSize } from '../_shared/memory'
import '../_shared/training.css'
import './memory.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'weights', 'grads', 'optimizer', 'activations', 'check-biggest', 'try', 'guess', 'bf16', 'code', 'check-bf16', 'recap'] as const
type Scene = (typeof SCENES)[number]

const BUILD: Record<Scene, number> = { problem: 4, myth: 4, weights: 1, grads: 2, optimizer: 3, activations: 4, 'check-biggest': 4, try: 4, guess: 4, bf16: 4, code: 4, 'check-bf16': 4, recap: 4 }
const CLIP_S = 15

type Mem = ReturnType<typeof memory>

/** The four things on the GPU, bottom to top, with the same tone in the bar and in the column. */
const KINDS: { id: string; label: string; key: 'weights' | 'grads' | 'optimizer' | 'activations'; bar: BarPart['tone']; iso: IsoTone }[] = [
  { id: 'w', label: 'Weights', key: 'weights', bar: 'ink', iso: 'sand' },
  { id: 'g', label: 'Gradients', key: 'grads', bar: 'heat', iso: 'amber' },
  { id: 'o', label: 'AdamW state', key: 'optimizer', bar: 'data', iso: 'violet' },
  { id: 'a', label: 'Activations', key: 'activations', bar: 'accent', iso: 'blue' },
]

function parts(m: Mem, upTo = 4): BarPart[] {
  return KINDS.slice(0, upTo).map(k => ({ id: k.id, label: k.label, value: m[k.key], tone: k.bar }))
}

const MODEL = { x: 0, y: 0, layers: 4, w: 1.8, d: 1.8 }
const CARD = { x: 3.4, y: -3.8 }
/** The memory column stands on the card; the dashed frame is the card's capacity. */
const COL = { x: 3.6, y: -4.6, w: 1.9, d: 1.9 }
const CAP_H = 2.4
const MAX_H = 3.6

/** The dashed outline of the capacity, as a box frame around the column. */
function CapFrame({ over }: { over: boolean }) {
  const { project } = useIso()
  const { x, y, w, d } = COL
  const z0 = 0.95
  const z1 = z0 + CAP_H
  const ring = (z: number) => [[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]].map(p => project(p as [number, number, number]).join(',')).join(' ')
  const posts = [[x, y + d], [x + w, y + d], [x + w, y]].map(([a, b], i) => {
    const [x1, y1] = project([a, b, z0])
    const [x2, y2] = project([a, b, z1])
    return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
  })
  return (
    <g className={`mem-cap ${toneClass(over ? 'red' : 'green')}`}>
      <polygon points={ring(z1)} />
      {posts}
    </g>
  )
}

/**
 * The GPU as a machine: the model on the left sends its numbers over the wire
 * into the GPU's memory, drawn as a column of blocks on the card, one block per
 * kind of number, as tall as the gigabytes it needs. The dashed frame is the
 * card's capacity; whatever pokes above it is red and the run fails.
 */
function MemoryRig({ m, upTo = 4, cap, newest, playing, stepKey, width = 640, height = 200, empty = false, title }: { m: Mem; upTo?: number; cap: number; newest?: number; playing: boolean; stepKey: unknown; width?: number; height?: number; empty?: boolean; title: string }) {
  const kinds = empty ? [] : KINDS.slice(0, upTo)
  const total = kinds.reduce((s, k) => s + m[k.key], 0)
  // Far below the capacity the blocks would be slivers: magnify them and drop the capacity frame.
  const zoom = !empty && total < cap / 4
  const per = zoom ? (CAP_H * 0.7) / total : CAP_H / cap
  const over = total > cap
  let z = 0.95
  const blocks: ReactNode[] = []
  kinds.forEach((k, i) => {
    const want = Math.max(0.08, m[k.key] * per)
    const h = Math.min(want, 0.95 + MAX_H - z)
    if (h <= 0.02) return
    const top = 0.95 + CAP_H
    // The part of a block that fits keeps its colour; whatever pokes above the capacity turns red.
    const fits = Math.max(0, Math.min(h, top - z))
    if (fits > 0.02) blocks.push(<IsoBlock key={k.id} {...COL} z={z} h={fits} tone={k.iso} active={i === newest && fits === h} shadow={false} />)
    if (h - fits > 0.02) blocks.push(<IsoBlock key={`${k.id}-over`} {...COL} z={z + fits} h={h - fits} tone={k.iso} state="fail" shadow={false} />)
    z += h
  })
  const route = { from: IsoModel.anchor(MODEL, 'out'), to: IsoGpu.anchor(CARD, 'in'), elbow: 'x' as const }
  return (
    <IsoStage width={width} height={height} unit={20} fit pad={8} label={`${title}: ${kinds.map(k => `${k.label} ${fmtGb(m[k.key])}`).join(', ') || 'nothing yet'}, against ${fmtGb(cap)} of GPU memory.`}>
      <IsoBounds points={[[MODEL.x - 0.4, MODEL.y + MODEL.d, 0], [MODEL.x, MODEL.y, 3], [COL.x + COL.w, COL.y, 0.95 + MAX_H + 0.9], [CARD.x + 2.3, CARD.y + 0.4, 0], [COL.x + COL.w + 1.6, COL.y + COL.d, 0]]} pad={12} />
      <IsoModel {...MODEL} tone="sand" active={playing && !empty ? 3 : -1} label={title} />
      <IsoWire {...route} tone="blue" />
      {!empty && <Packets {...route} tone="blue" shape="square" count={3} size={4} playing={playing} stepKey={stepKey} duration={1500} />}
      <IsoGpu {...CARD} busy={!empty && !over} label={`${Math.round(gb(cap))} GB GPU`} />
      {blocks}
      {!zoom && <CapFrame over={over} />}
      <IsoBadge at={[COL.x + COL.w, COL.y, 0.95 + Math.min(z - 0.95, MAX_H)]} dx={34} dy={-6} value={empty ? 'empty' : over ? `${fmtGb(total)} · out of memory` : zoom ? `${fmtGb(total)} of ${fmtGb(cap)} · zoomed in` : `${fmtGb(total)} · fits`} tone={empty ? undefined : over ? 'red' : 'green'} />
    </IsoStage>
  )
}

export function MemoryStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [size, setSize] = useState<MemSize>('base')
  const [gpu, setGpu] = useState<GpuName>('rtx4090')
  const [batchSeconds, setBatchSeconds] = useState(360)
  const [clipSeconds, setClipSeconds] = useState(15)
  const [bf16, setBf16] = useState(false)
  const [started, setStarted] = useState(false)
  const [clips, setClips] = useState(24)

  const building = scene === 'weights' || scene === 'grads' || scene === 'optimizer'
  const input =
    scene === 'try' || scene === 'recap'
      ? { size, batchSeconds, clipSeconds, bf16 }
      : building
        ? { size, batchSeconds: 360, clipSeconds: CLIP_S, bf16: false }
        : scene === 'activations' || scene === 'check-biggest'
          ? { size: 'base' as MemSize, batchSeconds: clips * CLIP_S, clipSeconds: CLIP_S, bf16: false }
          : { size: 'base' as MemSize, batchSeconds: 360, clipSeconds: CLIP_S, bf16: scene === 'bf16' ? bf16 : false }
  const m = memory(input)
  const shown = parts(m, BUILD[scene])
  const total = shown.reduce((s, p) => s + p.value, 0)
  const cap = GPUS[scene === 'try' || scene === 'recap' ? gpu : 'rtx4090'].gb * 1e9
  useEffect(() => setReadouts({ params: formatParams(m.params), total: fmtGb(total), gpu: `${Math.round(gb(cap))} GB` }), [m.params, total, cap, setReadouts])

  const bar = (
    <StackBar parts={shown} capacity={cap} format={fmtGb} capacityLabel={`${Math.round(gb(cap))} GB GPU`} label={`GPU memory: ${shown.map(p => `${p.label} ${fmtGb(p.value)}`).join(', ')}.`} />
  )
  const rig = { m, cap, playing, stepKey: stepIndex }

  // The myth leans on the out-of-memory bar: a big model must be what overflows.
  if (scene === 'problem' || scene === 'myth') return <Problem rig={rig} bar={bar} total={total} started={started || scene === 'myth'} onStart={() => setStarted(true)} />
  if (building)
    return (
      <div className="tr-scene">
        <div className="tr-split">
          <MemoryRig {...rig} upTo={BUILD[scene]} newest={BUILD[scene] - 1} title={`sfs ${size} · ${formatParams(m.params)}`} width={360} height={200} />
          <Controls>
            <Segmented label="Model" value={size} onChange={setSize} options={(Object.keys(SIZES) as MemSize[]).map(k => ({ value: k, label: k }))} />
          </Controls>
        </div>
        <Figure label={`${formatNumber(m.params)} parameters × ${BUILD[scene] === 1 ? 4 : BUILD[scene] === 2 ? 8 : 16} bytes = ${fmtGb(total)}`}>{bar}</Figure>
      </div>
    )
  if (scene === 'activations' || scene === 'check-biggest' || scene === 'guess')
    return (
      <div className="tr-scene">
        <div className="tr-split">
          <MemoryRig {...rig} newest={3} title={`sfs base · ${m.clips} clips`} width={360} height={200} />
          {scene !== 'guess' && (
            <Controls>
              <Slider label={`Clips of ${CLIP_S} s`} min={1} max={40} value={clips} onChange={setClips} />
            </Controls>
          )}
        </div>
        <Figure label={`sfs base · ${m.clips} clips of ${CLIP_S} s · ${m.frames} frames each · fp32`}>{bar}</Figure>
      </div>
    )
  if (scene === 'try')
    return (
      <div className="tr-scene">
        <div className="tr-split is-even">
          <MemoryRig {...rig} title={`sfs ${size} · ${m.clips} × ${clipSeconds} s`} width={340} height={130} />
          <Controls>
            <Segmented label="Model" value={size} onChange={setSize} options={(Object.keys(SIZES) as MemSize[]).map(k => ({ value: k, label: k }))} />
            <Toggle label="bf16 mixed precision" checked={bf16} onChange={setBf16} />
          </Controls>
        </div>
        <div className="tr-tight">
          <Controls>
            <Segmented label="GPU" value={gpu} onChange={setGpu} options={(Object.keys(GPUS) as GpuName[]).map(k => ({ value: k, label: `${GPUS[k].gb} GB` }))} />
            <Slider label="Audio per batch" min={30} max={600} step={30} value={batchSeconds} onChange={setBatchSeconds} unit="s" />
            <Slider label="Clip length" min={5} max={30} value={clipSeconds} onChange={setClipSeconds} unit="s" />
          </Controls>
        </div>
        <Figure label={`sfs ${size} · ${formatParams(m.params)} parameters · ${bf16 ? 'bf16 mixed precision' : 'fp32'}`}>{bar}</Figure>
      </div>
    )
  if (scene === 'bf16') return <Bf16 rig={rig} bar={bar} bf16={bf16} setBf16={setBf16} />
  if (scene === 'code' || scene === 'check-bf16') return <Code />
  return <Recap stepIndex={stepIndex} playing={playing} />
}

interface Rig {
  m: Mem
  cap: number
  playing: boolean
  stepKey: unknown
}

function Problem({ rig, bar, total, started, onStart }: { rig: Rig; bar: ReactNode; total: number; started: boolean; onStart: () => void }) {
  const title = 'sfs base · 6 min per batch'
  if (!started)
    return (
      <div className="tr-scene">
        <MemoryRig {...rig} empty title={title} height={170} />
        <div className="tr-side">
          <pre className="mem-error is-idle">$ python train.py --model base --batch-seconds 360</pre>
          <button type="button" className="kit-btn" onClick={onStart}>
            Start training
          </button>
        </div>
      </div>
    )
  return (
    <div className="tr-scene">
      <MemoryRig {...rig} title={title} height={135} />
      <pre className="mem-error">torch.OutOfMemoryError: CUDA out of memory. Needed {fmtGb(total)}, the RTX 4090 has {fmtGb(rig.cap)}.</pre>
      {bar}
    </div>
  )
}

const FORMATS = [
  { name: 'fp32', exp: 8, man: 23, max: '3.4 × 10³⁸' },
  { name: 'fp16', exp: 5, man: 10, max: '65 504' },
  { name: 'bf16', exp: 8, man: 7, max: '3.4 × 10³⁸' },
]

function Bf16({ rig, bar, bf16, setBf16 }: { rig: Rig; bar: ReactNode; bf16: boolean; setBf16: (b: boolean) => void }) {
  const row = (f: (typeof FORMATS)[number]): Cell[] => [
    { tone: 'accent' },
    ...Array.from({ length: f.exp }, (): Cell => ({ tone: 'data', text: 'e' })),
    ...Array.from({ length: f.man }, (): Cell => ({ value: 0.25, text: '' })),
  ]
  return (
    <div className="tr-scene">
      <div className="tr-split is-even">
        <MemoryRig {...rig} newest={3} title={bf16 ? 'bf16 mixed' : 'fp32'} width={340} height={150} />
        <Figure label="Bits · blue sign · violet exponent · plain mantissa">
          <div className="mem-formats">
            {FORMATS.map(f => (
              <div key={f.name} className="mem-format">
                <span className="label">{f.name}</span>
                <CellGrid cells={[row(f)]} cellW={6.5} cellH={13} label={`${f.name}: 1 sign bit, ${f.exp} exponent bits, ${f.man} mantissa bits. Largest ${f.max}.`} />
              </div>
            ))}
          </div>
          <Toggle label="bf16 mixed precision" checked={bf16} onChange={setBf16} />
        </Figure>
      </div>
      {bar}
    </div>
  )
}

function Code() {
  const rows: { size: MemSize; label: string }[] = [
    { size: 'tiny', label: 'tiny' },
    { size: 'small', label: 'small' },
    { size: 'base', label: 'base' },
    { size: 'large', label: 'large (≈ Parakeet size)' },
  ]
  return (
    <div className="tr-scene">
      <Figure label="2 minutes of audio per batch, 15 s clips · fp32 → bf16 mixed">
        <div className="mem-table">
          {rows.map(r => {
            const a = memory({ size: r.size, batchSeconds: 120, clipSeconds: 15, bf16: false })
            const b = memory({ size: r.size, batchSeconds: 120, clipSeconds: 15, bf16: true })
            const sum = (x: typeof a) => x.weights + x.grads + x.optimizer + x.activations
            return (
              <div key={r.size} className="mem-row">
                <span className="label">{r.label}</span>
                <span className="tabular">{formatParams(a.params)}</span>
                <span className="tabular">{fmtGb(sum(a))}</span>
                <span className="tabular">→ {fmtGb(sum(b))}</span>
              </div>
            )
          })}
        </div>
      </Figure>
      <p className="kit-hint">
        “large” is a bigger Conformer (d_model 1024, 24 blocks) added for comparison; sfs itself only has tiny, small and base. It has about as many parameters as Parakeet v3, which has 600M <Cite to={['models:P1']} />.
      </p>
    </div>
  )
}

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const on = reduced ? true : t > 0.5
  const m = memory({ size: 'base', batchSeconds: 360, clipSeconds: 15, bf16: on })
  return (
    <div className="tr-scene">
      <MemoryRig m={m} cap={24e9} newest={3} playing={playing} stepKey={stepIndex} title={on ? 'bf16 mixed' : 'fp32'} height={170} />
      <Figure label={`sfs base · 6 min of audio per batch · ${on ? 'bf16 mixed precision' : 'fp32'}`}>
        <StackBar parts={parts(m)} capacity={24e9} format={fmtGb} capacityLabel="24 GB GPU" label="GPU memory with and without bf16." />
      </Figure>
    </div>
  )
}
