import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, FrameStrip, Matrix, Segmented, Slider, formatNumber, useReducedMotion } from '../../../ui'
import { attentionWeights, encoderFrames, frameLabel } from '../_shared/attention'
import { BlockExplorer, type ExplorerStation } from '../_shared/BlockExplorer'
import { BlockFlow, type Station } from '../_shared/BlockFlow'
import { StackBar, Verdicts } from '../_shared/charts'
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
import { usePlay } from '../_shared/play'
import '../_shared/figures.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'conv', 'module', 'macaron', 'explore', 'compare', 'relpos', 'case', 'recap'] as const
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

const CONV_STATIONS: Station[] = [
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

  if (scene === 'problem') return <Problem />
  if (scene === 'conv') return <ConvWindow stepIndex={stepIndex} playing={playing} />
  if (scene === 'module') return <ConvModule stepIndex={stepIndex} playing={playing} />
  if (scene === 'macaron') return <Macaron stepIndex={stepIndex} playing={playing} />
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
        label="One Conformer block. The data packet sits at the chosen station."
      />
    )
  if (scene === 'compare') return <Compare size={size} setSize={setSize} layers={layers} setLayers={setLayers} />
  if (scene === 'relpos') return <RelPos />
  if (scene === 'case') return <Case />
  return <Recap stepIndex={stepIndex} playing={playing} />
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

function Problem() {
  const { frames, labels } = useFrames()
  const weights = useMemo(() => attentionWeights(frames), [frames])
  const click = labels.indexOf('t')
  const row = weights[click]
  const max = Math.max(...row)
  const near = row.slice(Math.max(0, click - 2), click + 3).reduce((a, b) => a + b, 0)
  return (
    <div className="fx-scene">
      <Figure label={`Frame ${click + 1} is the click “t” · labels show which sound each frame is in`}>
        <FrameStrip frames={labels.map(l => ({ label: l }))} active={click} cellWidth={18} label="Thirty encoder frames labelled with their sounds." />
      </Figure>
      <Figure label="Where attention looks from the click, before any training" caption="Attention has no built-in sense of near or far. It finds look-alike frames anywhere, and has to learn locality from positions.">
        <FrameStrip frames={row.map(w => ({ value: w / max }))} active={click} cellWidth={18} label="Attention weights from the click frame to every frame." />
      </Figure>
      <Figure label="Where a convolution looks from the same frame" caption="A convolution only ever reads a fixed window of neighbours. Locality is built in.">
        <FrameStrip frames={labels.map(() => ({}))} active={click} range={[Math.max(0, click - 3), click + 3]} cellWidth={18} label="A short convolution window around the click frame." />
      </Figure>
      <Verdicts
        items={[
          { label: 'Attention on the 5 nearest frames', text: <span className="tabular">{Math.round(near * 100)}% of its weight</span> },
          { label: 'The fix', text: 'Give each block both: attention for the whole utterance, a convolution for the neighbourhood.' },
        ]}
      />
    </div>
  )
}

function ConvWindow({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const { labels } = useFrames()
  const [kernel, setKernel] = useState(31)
  const reduced = useReducedMotion()
  const t = usePlay({ key: stepIndex, playing, duration: 7000, loop: true })
  const centre = reduced ? 14 : Math.min(N - 1, Math.floor(t * N))
  const half = (kernel - 1) / 2
  return (
    <div className="fx-scene">
      <Figure label={`A ${kernel}-frame kernel · ${kernel} × 40 ms = ${((kernel * 40) / 1000).toFixed(2)} s of context`} caption="The tinted frames feed the outlined one. The window slides along time with the same weights everywhere.">
        <FrameStrip frames={labels.map(l => ({ label: l }))} active={centre} range={[Math.max(0, centre - half), Math.min(N - 1, centre + half)]} cellWidth={18} label="Encoder frames with the convolution window tinted around the current frame." />
      </Figure>
      <Verdicts
        items={[
          { label: 'Kernel', text: `${kernel} frames: the frame itself and ${half} on each side` },
          { label: 'Weights per channel', text: `${kernel}. Each of the d_model channels has its own kernel.` },
          { label: 'Parameters, sfs tiny', text: <span className="tabular">{formatNumber(MODEL_SIZES.tiny.d * kernel + MODEL_SIZES.tiny.d)} for the depthwise layer</span> },
        ]}
      />
      <Controls>
        <Slider label="Kernel size" min={3} max={31} step={2} value={kernel} onChange={setKernel} unit="frames" hint="sfs uses 31 for every size." />
      </Controls>
    </div>
  )
}

function ConvModule({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlay({ key: stepIndex, playing, duration: 9000, loop: true })
  const p = reduced ? CONV_STATIONS.length - 1 : t * (CONV_STATIONS.length - 1)
  const active = reduced ? -1 : Math.round(p)
  const d = MODEL_SIZES.tiny.d
  return (
    <div className="fx-scene">
      <Figure label="Inside the convolution module" caption="Only the depthwise step looks across time. The rest work inside each frame.">
        <BlockFlow stations={CONV_STATIONS.map((s, i) => ({ ...s, tone: i === 3 ? 'accent' : 'paper' }))} active={active} packet={p} label="The convolution module: layer norm, pointwise conv, GLU, depthwise conv, batch norm, Swish, pointwise conv." />
      </Figure>
      <ol className="fx-steps">
        {CONV_STATIONS.map((s, i) => (
          <li key={s.id} className={i === active ? 'is-active' : ''}>
            <span className="label">{s.label}</span> {CONV_TEXT[i]}
          </li>
        ))}
      </ol>
      <p className="kit-hint">Parameters in sfs tiny (d = {d}): {formatNumber(convModuleParams(d, 31))} for the whole module.</p>
    </div>
  )
}

function Macaron({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlay({ key: stepIndex, playing, duration: 9000, loop: true })
  const p = reduced ? STATIONS.length - 1 : t * (STATIONS.length - 1)
  const active = Math.round(p)
  return (
    <div className="fx-scene">
      <Figure label="One Conformer block · the macaron sandwich" caption="Two half-size feed-forward steps are the bread. Attention and convolution are the filling.">
        <BlockFlow stations={STATIONS} active={active} skips={SKIPS} packet={p} label="A Conformer block: half feed-forward, attention, convolution, half feed-forward, layer norm." />
      </Figure>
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
      <Figure label={`Transformer encoder · sfs ${size} · ${layers} blocks`}>
        <StackBar
          capacity={conf}
          capacityLabel={formatParams(trans)}
          format={formatParams}
          parts={[
            { id: 's', label: 'Subsampling', value: sub, tone: 'mute' },
            { id: 'a', label: 'Attention', value: layers * (tb.attention + tb.norm1), tone: 'data' },
            { id: 'f', label: 'Feed-forward', value: layers * (tb.ff + tb.norm2) + 2 * c.d, tone: 'accent' },
          ]}
          label="Parameters of a Transformer encoder of the same size."
        />
      </Figure>
      <Figure label={`Conformer encoder · sfs ${size} · ${layers} blocks`}>
        <StackBar
          capacity={conf}
          capacityLabel={formatParams(conf)}
          format={formatParams}
          parts={[
            { id: 's', label: 'Subsampling', value: sub, tone: 'mute' },
            { id: 'a', label: 'Attention', value: layers * cb.attention, tone: 'data' },
            { id: 'f', label: 'Feed-forward ×2', value: layers * (cb.ff1 + cb.ff2 + cb.norm), tone: 'accent' },
            { id: 'c', label: 'Convolution', value: layers * cb.conv, tone: 'ink' },
          ]}
          label="Parameters of a Conformer encoder, split by part."
        />
      </Figure>
      <Verdicts
        items={[
          { label: 'Conformer ÷ Transformer', text: <span className="fx-big">{(conf / trans).toFixed(2)}×</span> },
          { label: 'Why', text: 'Two feed-forward layers per block instead of one, plus the convolution module.' },
        ]}
      />
      <Controls>
        <Segmented label="sfs size" value={size} onChange={setSize} options={(Object.keys(MODEL_SIZES) as SizeName[]).map(k => ({ value: k, label: k }))} />
        <Slider label="Blocks" min={1} max={24} value={layers} onChange={setLayers} />
      </Controls>
    </div>
  )
}

function RelPos() {
  const n = 9
  const data = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i - j))
  return (
    <div className="fx-scene">
      <Figure label="Distance i − j between the frame asking (row) and the frame read (column)" caption="Every cell on one diagonal has the same distance. The model learns one score per distance, so “two frames back” means the same thing everywhere.">
        <Matrix data={data} rowLabels={data.map((_, i) => `i=${i}`)} colLabels={data.map((_, j) => `j=${j}`)} showValues format={v => String(v)} cellSize={34} highlight={{ cells: data.flatMap((_, i) => (i >= 2 ? [[i, i - 2] as [number, number]] : [])) }} label="A 9 by 9 grid of distances between frames. One diagonal, distance 2, is outlined." />
      </Figure>
      <p className="kit-hint">The outlined diagonal is distance 2. A Transformer adds absolute positions once. A Conformer adds a distance score inside every attention layer.</p>
    </div>
  )
}

const CASES = [
  { name: 'Parakeet (NVIDIA)', text: 'A FastConformer encoder, a Conformer that downsamples 8×, with a CTC, RNN-T or TDT decoder. parakeet-tdt-0.6b-v3 has 600M parameters.' },
  { name: 'IndicConformer-600M (AI4Bharat)', text: 'A hybrid CTC and RNN-T Conformer with 600M parameters, MIT licence, covering the 22 scheduled Indian languages.' },
  { name: 'nemotron-3.5-asr-streaming-0.6b', text: 'A cache-aware streaming FastConformer encoder with 24 layers and an RNN-T decoder, 600M parameters.' },
]

function Case() {
  return (
    <div className="fx-scene">
      {CASES.map(m => (
        <div key={m.name} className="fx-panel">
          <h3>{m.name}</h3>
          <p>{m.text}</p>
        </div>
      ))}
      <p className="kit-hint">Source: docs/research/models.md. sfs base, for scale, is {formatParams(conformerEncoderParams(MODEL_SIZES.base))} parameters.</p>
    </div>
  )
}

const RECAP = [
  { label: 'FF ½', text: 'Half a feed-forward step.' },
  { label: 'Attention', text: 'Every frame looks at the whole utterance.' },
  { label: 'Convolution', text: 'Every frame looks at its neighbours.' },
  { label: 'FF ½', text: 'The other half.' },
  { label: 'Norm', text: 'One layer norm on the way out.' },
]

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlay({ key: stepIndex, playing, duration: 8000, loop: true })
  const p = reduced ? STATIONS.length - 1 : t * (STATIONS.length - 1)
  const active = reduced ? -1 : Math.min(RECAP.length - 1, Math.max(0, Math.round(p) - 1))
  return (
    <div className="fx-scene">
      <Figure label="The Conformer block" caption="Global context from attention, local detail from convolution, wrapped in two half feed-forward steps.">
        <BlockFlow stations={STATIONS} active={Math.round(p)} skips={SKIPS} packet={p} label="The Conformer block from input to output." />
      </Figure>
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
