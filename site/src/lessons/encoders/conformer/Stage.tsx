import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, FrameStrip, IsoBadge, IsoBounds, IsoBox, IsoModel, IsoPlatform, Matrix, Segmented, Slider, formatNumber, useReducedMotion, usePlayhead, type PipelineStation } from '../../../ui'
import { attentionWeights, encoderFrames, frameLabel } from '../_shared/attention'
import { BlockExplorer, type ExplorerStation } from '../_shared/BlockExplorer'
import { AttentionRow, BlockMachine, FitStage, WindowRow } from '../_shared/machines'
import {
  MODEL_SIZES,
  blockTotal,
  conformerBlockParams,
  conformerEncoderParams,
  conformerFfParams,
  convModuleParams,
  formatParams,
  relAttentionParams,
  subsamplingParams,
  transformerBlockParams,
  transformerEncoderParams,
  type SizeName,
} from '../_shared/params'
import '../_shared/figures.css'
import './conformer.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'conv', 'module', 'check-kernel', 'macaron', 'myth', 'predict', 'explore', 'check-weights', 'relpos', 'compare', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

const shapeT = (c: { d: number }) => `[T/4, ${c.d}]`

const STATIONS: ExplorerStation[] = [
  { id: 'in', label: 'Input', sub: 'Frames in', what: 'Frames from subsampling, 25 a second, each a vector of d_model numbers.', shape: shapeT, params: () => 0, tone: 'data' },
  { id: 'ff1', label: 'FF ½', sub: 'Half feed-forward', what: 'Layer norm, widen 4×, Swish, squeeze back. Its output is multiplied by ½ and added to the input.', shape: shapeT, params: c => conformerFfParams(c.d, c.ffMult) },
  { id: 'att', label: 'Attend', sub: 'Self-attention', what: 'Layer norm, then attention with relative positions. Every frame borrows from the whole utterance. The result is added to the input.', shape: shapeT, params: c => 2 * c.d + relAttentionParams(c.d) },
  { id: 'conv', label: 'Conv', sub: 'Convolution module', what: 'Each frame mixes with its 30 nearest neighbours through a 31-frame kernel. This finds short, local patterns. Added to the input.', shape: shapeT, params: c => convModuleParams(c.d, c.kernel) },
  { id: 'ff2', label: 'FF ½', sub: 'Second half feed-forward', what: 'A second feed-forward with its own weights, again scaled by ½ and added.', shape: shapeT, params: c => conformerFfParams(c.d, c.ffMult) },
  { id: 'norm', label: 'Norm', sub: 'Final layer norm', what: 'One layer norm on the way out, so every block hands on numbers in the same range.', shape: shapeT, params: c => 2 * c.d },
  { id: 'out', label: 'Output', sub: 'Frames out', what: 'Same shape as the input. Each frame now knows both its neighbourhood and the whole utterance.', shape: shapeT, params: () => 0, tone: 'accent' },
]
const SKIPS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
]

const CONV_STATIONS: PipelineStation[] = [
  { id: 'n', label: 'Norm', sub: 'layer norm' },
  { id: 'pw1', label: 'Point', sub: 'd → 2d' },
  { id: 'glu', label: 'GLU', sub: '2d → d' },
  { id: 'dw', label: 'Depth', sub: '31 frames' },
  { id: 'bn', label: 'Batch', sub: 'batch norm' },
  { id: 'sw', label: 'Swish', sub: 'bend' },
  { id: 'pw2', label: 'Point', sub: 'd → d' },
]

const CONV_TEXT = [
  'Rescale each frame.',
  'A 1 × 1 convolution: mixes the numbers inside each frame, doubling them.',
  'GLU: one half of the numbers scales the other half by 0 to 1, so the layer can let a feature through or hold it back.',
  'Depthwise convolution over time: each of the d channels slides its own 31-frame kernel.',
  'Normalise each channel across the batch.',
  'A smooth bend, like ReLU without the sharp corner.',
  'A second 1 × 1 convolution mixes the channels again.',
]

export function ConformerStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [size, setSize] = useState<SizeName>('tiny')
  const [layers, setLayers] = useState(MODEL_SIZES.tiny.layers)
  const [at, setAt] = useState(0)
  const c = MODEL_SIZES[size]
  const block = blockTotal(conformerBlockParams(c))
  const encoder = conformerEncoderParams({ ...c, layers })
  useEffect(() => setReadouts({ width: c.d, block, total: encoder }), [c.d, block, encoder, setReadouts])
  const live = { stepIndex, playing }

  if (scene === 'problem') return <Problem {...live} />
  if (scene === 'conv' || scene === 'check-kernel') return <ConvWindow {...live} />
  if (scene === 'module') return <ConvModule {...live} />
  if (scene === 'macaron') return <Macaron {...live} />
  if (scene === 'myth' || scene === 'predict' || scene === 'check-weights') return <Macaron stepIndex={stepIndex} playing={playing} still />
  if (scene === 'explore')
    return (
      <BlockExplorer
        stations={STATIONS}
        skips={SKIPS}
        at={at}
        setAt={setAt}
        size={size}
        setSize={s => {
          setSize(s)
          setLayers(MODEL_SIZES[s].layers)
        }}
        layers={layers}
        setLayers={setLayers}
        playing={playing}
        stepKey={stepIndex}
        stack
        label="One Conformer block. The orange parcel of frames sits at the chosen station."
      />
    )
  if (scene === 'compare') return <Compare size={size} setSize={setSize} layers={layers} setLayers={setLayers} />
  if (scene === 'relpos') return <RelPos {...live} />
  if (scene === 'case') return <Case />
  return <Recap {...live} />
}

const T0 = 2
const N = 30

function useFrames() {
  return useMemo(() => {
    const { grid, syllables } = encoderFrames()
    const frames = grid.slice(T0, T0 + N)
    return { frames, labels: frames.map((_, i) => frameLabel(T0 + i, syllables)) }
  }, [])
}

interface Live {
  stepIndex: number
  playing: boolean
}

function Problem({ stepIndex, playing }: Live) {
  const { frames, labels } = useFrames()
  const weights = useMemo(() => attentionWeights(frames), [frames])
  const click = labels.indexOf('t')
  const row = weights[click]
  const near = row.slice(Math.max(0, click - 2), click + 3).reduce((a, b) => a + b, 0)
  return (
    <div className="fx-scene">
      <AttentionRow labels={labels} weights={row} focus={click} top={4} playing={playing} stepKey={stepIndex} height={240} label={`Attention from the click frame ${click + 1}: pink wires reach look-alike frames anywhere in the clip.`} />
      <Figure label={`Frame ${click + 1} is the click “t” · tinted: a convolution's fixed window`} caption={`Attention puts only ${Math.round(near * 100)}% of its weight on the 5 nearest frames. The convolution reads those neighbours and nothing else.`}>
        <FrameStrip frames={labels.map(l => ({ label: l }))} active={click} range={[Math.max(0, click - 3), click + 3]} cellWidth={16} label="Thirty encoder frames labelled with their sounds, a short convolution window tinted around the click." />
      </Figure>
    </div>
  )
}

function ConvWindow({ stepIndex, playing }: Live) {
  const { labels } = useFrames()
  const [kernel, setKernel] = useState(31)
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 7000, loop: true })
  const centre = reduced ? 14 : Math.min(N - 1, Math.floor(t * N))
  const half = (kernel - 1) / 2
  const d = MODEL_SIZES.tiny.d
  return (
    <div className="fx-scene">
      <WindowRow n={N} centre={centre} half={half} badge={`${kernel} frames · ${((kernel * 40) / 1000).toFixed(2)} s`} playing={playing} stepKey={stepIndex} height={200} label={`A ${kernel}-frame convolution window, teal, slides along the frames and writes the orange one.`} />
      <Figure label={`A ${kernel}-frame kernel · ${half} frames each side · ${kernel} × 40 ms of context`} caption={`Each of the ${d} channels has its own ${kernel} weights: ${formatNumber(d * kernel + d)} parameters in sfs tiny's depthwise layer.`}>
        <FrameStrip frames={labels.map(l => ({ label: l }))} active={centre} range={[Math.max(0, centre - half), Math.min(N - 1, centre + half)]} cellWidth={16} label="Encoder frames with the convolution window tinted around the current frame." />
      </Figure>
      <Controls>
        <Slider label="Kernel size" min={3} max={31} step={2} value={kernel} onChange={setKernel} unit="frames" hint="sfs uses 31 for every size." />
      </Controls>
    </div>
  )
}

function ConvModule({ stepIndex, playing }: Live) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 9000, loop: true })
  const p = reduced ? 3 : t * (CONV_STATIONS.length - 1)
  const active = Math.round(p)
  const d = MODEL_SIZES.tiny.d
  return (
    <div className="fx-scene">
      <BlockMachine stack stations={CONV_STATIONS} active={active} packet={p} badge={CONV_STATIONS[active].sub} playing={playing} stepKey={stepIndex} height={280} label="The convolution module: layer norm, pointwise conv, GLU, depthwise conv, batch norm, Swish, pointwise conv. Only the teal depthwise step looks across time." />
      <p className="kit-hint" aria-live="polite">
        <span className="label">{CONV_STATIONS[active].label}</span> {CONV_TEXT[active]} Whole module, sfs tiny (d = {d}): {formatNumber(convModuleParams(d, 31))} parameters.
      </p>
    </div>
  )
}

function Macaron({ stepIndex, playing, still = false }: Live & { still?: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing: playing && !still, duration: 9000, loop: true })
  const p = reduced || still ? 2 : t * (STATIONS.length - 1)
  const active = Math.round(p)
  return (
    <div className="fx-scene">
      <BlockMachine stack stations={STATIONS} active={active} skips={SKIPS} packet={p} badge={STATIONS[active].sub} playing={playing} stepKey={stepIndex} height={280} label="A Conformer block: half feed-forward, attention, convolution, half feed-forward, layer norm. Two blue half feed-forwards are the bread, pink attention and teal convolution the filling." />
      <p className="kit-hint" aria-live="polite">
        <span className="label">{STATIONS[active].sub}</span> {STATIONS[active].what}
      </p>
    </div>
  )
}

function Compare({ size, setSize, layers, setLayers }: { size: SizeName; setSize: (s: SizeName) => void; layers: number; setLayers: (n: number) => void }) {
  const c = MODEL_SIZES[size]
  const cb = conformerBlockParams(c)
  const tb = transformerBlockParams(c)
  const conf = conformerEncoderParams({ ...c, layers })
  const trans = transformerEncoderParams({ ...c, layers })
  const sub = subsamplingParams(c.d, c.subsampling)
  return (
    <div className="fx-scene">
      <ParamTowers
        max={conf}
        towers={[
          {
            name: 'Transformer',
            total: trans,
            parts: [
              { label: 'Subsampling', value: sub, tone: 'sand' },
              { label: 'Attention', value: layers * (tb.attention + tb.norm1), tone: 'pink' },
              { label: 'Feed-forward', value: layers * (tb.ff + tb.norm2) + 2 * c.d, tone: 'blue' },
            ],
          },
          {
            name: 'Conformer',
            total: conf,
            parts: [
              { label: 'Subsampling', value: sub, tone: 'sand' },
              { label: 'Attention', value: layers * cb.attention, tone: 'pink' },
              { label: 'Feed-forward ×2', value: layers * (cb.ff1 + cb.ff2 + cb.norm), tone: 'blue' },
              { label: 'Convolution', value: layers * cb.conv, tone: 'teal' },
            ],
          },
        ]}
        label={`Two towers, heights to scale: a Transformer encoder of ${formatParams(trans)} and a Conformer encoder of ${formatParams(conf)} parameters, sfs ${size} with ${layers} blocks.`}
      />
      <div className="fx-row">
        <Segmented label="sfs size" value={size} onChange={setSize} options={(Object.keys(MODEL_SIZES) as SizeName[]).map(k => ({ value: k, label: k }))} />
        <Slider label="Blocks" min={1} max={24} value={layers} onChange={setLayers} />
      </div>
    </div>
  )
}

function RelPos({ stepIndex, playing }: Live) {
  const n = 9
  const data = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i - j))
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 7000, loop: true })
  const asker = reduced ? 6 : 2 + Math.min(n - 3, Math.floor(t * (n - 2)))
  return (
    <div className="fx-scene">
      <div className="cf-split">
        <Figure label="Distance i − j · row asks, column is read">
          <div className="fx-small-matrix">
            <Matrix data={data} rowLabels={data.map((_, i) => `i=${i}`)} colLabels={data.map((_, j) => `j=${j}`)} showValues format={v => String(v)} cellSize={22} highlight={{ row: asker, cells: data.flatMap((_, i) => (i >= 2 ? [[i, i - 2] as [number, number]] : [])) }} label="A 9 by 9 grid of distances between frames. One diagonal, distance 2, is outlined." />
          </div>
        </Figure>
        <Figure label={`Frame ${asker} reads frame ${asker - 2}`} caption="Wherever the pair sits, the distance is 2, so it gets the same score term: one outlined diagonal.">
          <WindowRow n={n} centre={asker} half={2} side="back" badge="distance 2" playing={playing} stepKey={stepIndex} height={150} label={`Frame ${asker} reads the frame two back. Wherever it sits, the distance is 2 and gets the same score term.`} />
        </Figure>
      </div>
    </div>
  )
}

interface TowerPart {
  label: string
  value: number
  tone: 'sand' | 'pink' | 'blue' | 'teal'
}

/**
 * Parameter counts as towers on the bench, every slab to scale: sand
 * subsampling, pink attention, blue feed-forward, teal convolution. Hover a
 * slab for its count.
 */
function ParamTowers({ towers, max, label }: { towers: { name: string; total: number; parts: TowerPart[] }[]; max: number; label: string }) {
  const G = 7
  const H = 9.5
  const W = 3.6
  return (
    <FitStage width={640} height={290} unit={22} fit pad={10} label={label}>
      <IsoBounds points={[[-1, W + 1, 0], [-1, -1, H + 1.5], [(towers.length - 1) * G + W + 1, -(towers.length - 1) * G - 1, H + 1.5], [(towers.length - 1) * G + W + 4.6, -(towers.length - 1) * G + W + 1, 0]]} pad={16} />
      {towers.map((_, i) => (
        <IsoPlatform key={`f${i}`} x={i * G - 1} y={-i * G - 1} w={W + 2} d={W + 2} tone="sand" />
      ))}
      {towers.map((t, i) => {
        let z = 0.32
        return (
          <g key={t.name}>
            {t.parts.map(part => {
              const h = (part.value / max) * H
              const slab = (
                <g key={part.label}>
                  <title>{`${t.name} · ${part.label}: ${formatNumber(part.value)}`}</title>
                  <IsoBox x={i * G} y={-i * G} z={z} w={W} d={W} h={h} tone={part.tone} round={2} shadow={false} />
                </g>
              )
              z += h
              return slab
            })}
          </g>
        )
      })}
      {towers.map((t, i) => (
        <IsoBadge key={`t${t.name}`} at={[i * G + W / 2, -i * G + W / 2, (t.total / max) * H]} dy={-16} value={`${t.name} · ${formatParams(t.total)}`} tone={i === 1 ? 'blue' : undefined} leader />
      ))}
      <IsoBadge at={[G + W, -G + W / 2, ((towers[1]?.total ?? 0) / max) * H * 0.5]} dx={44} value={`${(towers[1].total / towers[0].total).toFixed(2)}×`} tone="green" />
    </FitStage>
  )
}

interface ShelfModel {
  name: string
  layers: number
  value: string
  tone: 'blue' | 'pink' | 'teal' | 'green'
}

/** Encoders side by side on the bench, each a stack of its blocks with its size in a pill. */
function ModelShelf({ models, height, label }: { models: ShelfModel[]; height: number; label: string }) {
  const G = 6.2
  return (
    <FitStage width={640} height={height} unit={16} fit pad={10} label={label}>
      <IsoBounds points={[[0, 2.6, 0], [0, 0, 4.4], [(models.length - 1) * G + 2, -(models.length - 1) * G, 4.4], [(models.length - 1) * G + 2, -(models.length - 1) * G + 2, 0]]} pad={16} />
      {models.map((m, i) => {
        const pitch = Math.min(0.5, 3 / m.layers)
        return <IsoModel key={m.name} x={i * G} y={-i * G} layers={m.layers} w={1.8} d={1.8} layerH={pitch * 0.7} gap={pitch * 0.3} tone={m.tone} label={m.name} />
      })}
      {models.map((m, i) => (
        <IsoBadge key={`b${m.name}`} at={[i * G + 0.9, -i * G + 0.9, Math.min(0.5, 3 / m.layers) * m.layers]} dy={-16} value={m.value} tone={m.tone} />
      ))}
    </FitStage>
  )
}

const CASES: (ShelfModel & { text: string })[] = [
  { name: 'Parakeet', layers: 6, value: 'FastConformer · 600M', tone: 'blue', text: 'NVIDIA: a FastConformer encoder, a Conformer that downsamples 8×, with a CTC, RNN-T or TDT decoder. parakeet-tdt-0.6b-v3 has 600M parameters.' },
  { name: 'IndicConformer', layers: 6, value: 'Conformer · 600M', tone: 'teal', text: 'AI4Bharat: a hybrid CTC and RNN-T Conformer with 600M parameters, MIT licence, covering the 22 scheduled Indian languages.' },
  { name: 'nemotron streaming', layers: 24, value: '24 layers · 600M', tone: 'pink', text: 'nemotron-3.5-asr-streaming-0.6b: a cache-aware streaming FastConformer encoder with 24 layers and an RNN-T decoder.' },
]

function Case() {
  const [pick, setPick] = useState(0)
  return (
    <div className="fx-scene">
      <ModelShelf models={CASES.map((m, i) => ({ ...m, tone: i === pick ? m.tone : 'blue' }))} height={92} label="Three Conformer-family encoders side by side, each about 600 million parameters. The stacks are drawn, not counted." />
      <Segmented label="Model" value={String(pick)} onChange={v => setPick(Number(v))} options={CASES.map((m, i) => ({ value: String(i), label: m.name }))} />
      <p className="fx-panel" aria-live="polite">{CASES[pick].text}</p>
      <p className="kit-hint">
        Sources: <Cite bare to={['models:P1', 'models:A1']} />. sfs base, for scale, is {formatParams(conformerEncoderParams(MODEL_SIZES.base))} parameters.
      </p>
    </div>
  )
}

const RECAP = [
  { label: 'FF ½', text: 'Half a feed-forward step.', station: 1 },
  { label: 'Attention', text: 'Every frame looks at the whole utterance.', station: 2 },
  { label: 'Convolution', text: 'Every frame looks at its neighbours.', station: 3 },
  { label: 'FF ½', text: 'The other half.', station: 4 },
  { label: 'Norm', text: 'One layer norm on the way out.', station: 5 },
]

function Recap({ stepIndex, playing }: Live) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 8000, loop: true })
  const active = reduced ? -1 : Math.min(RECAP.length - 1, Math.floor(t * RECAP.length))
  const station = active < 0 ? STATIONS.length - 1 : RECAP[active].station
  return (
    <div className="fx-scene">
      <BlockMachine stack stations={STATIONS} active={station} skips={SKIPS} packet={station} playing={playing} stepKey={stepIndex} height={170} label="The Conformer block from input to output: attention for the whole clip, convolution for the neighbourhood." />
      <ol className="fx-steps">
        {RECAP.map((r, i) => (
          <li key={i} className={i === active ? 'is-active' : ''}>
            <span className="label">{r.label}</span> {r.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
