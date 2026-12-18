import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Figure, Matrix, Toggle, Controls, formatNumber, useReducedMotion, usePlayhead, CellGrid, StackBar } from '../../../ui'
import { attentionWeights, encoderFrames, frameLabel, seeded, sinusoidal } from '../_shared/attention'
import { BlockExplorer, type ExplorerStation } from '../_shared/BlockExplorer'
import { crop, toCells } from '../_shared/grids'
import { AttentionRow, BlockMachine, EncoderStack, FrontEnd, shrink } from '../_shared/machines'
import { MODEL_SIZES, attentionParams, blockTotal, formatParams, subsamplingParams, transformerBlockParams, transformerEncoderParams, transformerFfParams, type SizeName } from '../_shared/params'
import '../_shared/figures.css'
import './transformer.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'predict', 'position', 'check-order', 'attention', 'block', 'ff', 'residual', 'check-skip', 'explore', 'stack', 'check-weights', 'recap'] as const
type Scene = (typeof SCENES)[number]

const shapeT = (c: { d: number }) => `[T/4, ${c.d}]`

export const STATIONS: ExplorerStation[] = [
  { id: 'in', label: 'Input', sub: 'Frames in', what: 'Frames from the subsampling layers, 25 a second. Each is one vector of d_model numbers.', shape: shapeT, params: () => 0, tone: 'data' },
  { id: 'n1', label: 'Norm', sub: 'Layer norm', what: 'Rescale each frame to mean 0 and spread 1, then apply a learned scale and shift. This keeps numbers in a steady range.', shape: shapeT, params: c => 2 * c.d },
  { id: 'att', label: 'Attend', sub: 'Self-attention', what: 'Every frame asks every other frame how relevant it is, then takes a weighted average of what they hold.', shape: shapeT, params: c => attentionParams(c.d) },
  { id: 'add1', label: '+', sub: 'Add the input back', what: 'Add the block input to the attention output. The original frame is never lost.', shape: shapeT, params: () => 0 },
  { id: 'n2', label: 'Norm', sub: 'Layer norm', what: 'Normalise again before the next sub-block.', shape: shapeT, params: c => 2 * c.d },
  { id: 'ff', label: 'FF', sub: 'Feed-forward', what: 'Each frame on its own: widen to 4 × d_model, apply a bend (ReLU), and squeeze back.', shape: c => `[T/4, ${c.d}] → [T/4, ${4 * c.d}] → [T/4, ${c.d}]`, params: c => transformerFfParams(c.d, c.ffMult) },
  { id: 'add2', label: '+', sub: 'Add again', what: 'Add the input of the feed-forward back to its output.', shape: shapeT, params: () => 0 },
  { id: 'out', label: 'Output', sub: 'Frames out', what: 'Same shape as the input. Each frame now carries information borrowed from the whole utterance.', shape: shapeT, params: () => 0, tone: 'accent' },
]
export const SKIPS: [number, number][] = [
  [0, 3],
  [3, 6],
]

export function TransformerStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [size, setSize] = useState<SizeName>('tiny')
  const [layers, setLayers] = useState(MODEL_SIZES.tiny.layers)
  const [at, setAt] = useState(0)
  const c = MODEL_SIZES[size]
  const encoder = transformerEncoderParams({ ...c, layers })
  const block = blockTotal(transformerBlockParams(c))
  useEffect(() => setReadouts({ width: c.d, block, total: encoder }), [c.d, block, encoder, setReadouts])

  if (scene === 'problem') return <Problem stepIndex={stepIndex} playing={playing} />
  if (scene === 'block') return <Flow stepIndex={stepIndex} playing={playing} />
  if (scene === 'attention' || scene === 'myth') return <Attention stepIndex={stepIndex} playing={playing} />
  if (scene === 'ff') return <FeedForward stepIndex={stepIndex} playing={playing} />
  if (scene === 'residual' || scene === 'check-skip') return <Residual stepIndex={stepIndex} playing={playing} />
  if (scene === 'predict' || scene === 'position' || scene === 'check-order') return <Positions stepIndex={stepIndex} playing={playing} />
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
        label="One Transformer block. The orange parcel of frames sits at the chosen station."
      />
    )
  if (scene === 'stack' || scene === 'check-weights') return <Stack size={size} layers={layers} stepIndex={stepIndex} playing={playing} />
  return <Recap stepIndex={stepIndex} playing={playing} />
}

const T0 = 2
const N = 18

function useFrames() {
  return useMemo(() => {
    const { grid, syllables } = encoderFrames()
    const frames = crop(grid, T0, N)
    return { frames, labels: frames.map((_, i) => frameLabel(T0 + i, syllables)) }
  }, [])
}

interface Live {
  stepIndex: number
  playing: boolean
}

function Problem({ stepIndex, playing }: Live) {
  const { frames, labels } = useFrames()
  const [pick, setPick] = useState(8)
  const tile = useMemo(() => shrink(frames, 18, 10), [frames])
  return (
    <div className="fx-scene">
      <FrontEnd tile={tile} factor={4} active={5} badge={`frame ${pick + 1} · 40 ms`} badgeTone="orange" playing={playing} stepKey={stepIndex} height={92} label={`Frames arrive at the encoder 25 a second. Frame ${pick + 1} holds 40 ms of sound.`} />
      <Figure label={`${N} encoder frames · 40 ms each · after 4× subsampling · click a frame`}>
        <CellGrid cells={toCells(frames)} cellW={30} cellH={5} gap={1} outline={[[0, pick, 20, 1]]} label="Encoder frames of the made-up utterance, one column per 40 milliseconds, with one column outlined." />
        <div className="tr-picks" role="group" aria-label="Pick a frame">
          {labels.map((l, i) => (
            <button key={i} type="button" className={`tr-pick${i === pick ? ' is-on' : ''}`} onClick={() => setPick(i)} aria-pressed={i === pick}>
              {i === pick ? '?' : l}
            </button>
          ))}
        </div>
      </Figure>
    </div>
  )
}

function Flow({ stepIndex, playing }: Live) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 8000, loop: true })
  const p = reduced ? STATIONS.length - 1 : t * (STATIONS.length - 1)
  const active = Math.round(p)
  return (
    <div className="fx-scene">
      <BlockMachine stations={STATIONS} active={active} skips={SKIPS} packet={p} badge={STATIONS[active].sub} playing={playing} stepKey={stepIndex} height={210} label="A Transformer block: layer norm, self-attention, add, layer norm, feed-forward, add. An orange parcel of frames moves through it." />
      <p className="kit-hint" aria-live="polite">
        <span className="label">{STATIONS[active].sub}</span> {STATIONS[active].what}
      </p>
    </div>
  )
}

function Attention({ stepIndex, playing }: Live) {
  const { frames, labels } = useFrames()
  const weights = useMemo(() => attentionWeights(frames), [frames])
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: N * 900, loop: true })
  const [hover, setHover] = useState<[number, number] | null>(null)
  const row = hover?.[0] ?? (reduced ? 9 : Math.min(N - 1, Math.floor(t * N)))
  const names = labels.map((l, i) => `${i + 1} ${l}`)
  return (
    <div className="fx-scene">
      <div className="tr-split">
        <Figure label="Attention weights · hover a row">
          <div className="fx-small-matrix">
          <Matrix data={weights} rowLabels={names} colLabels={labels} highlight={{ row }} cellSize={11} range={[0, Math.max(...weights.flat())]} format={v => v.toFixed(2)} onHover={setHover} label="An 18 by 18 grid of attention weights between encoder frames." />
          </div>
        </Figure>
        <Figure label={`Row ${row + 1} as wires · its weights add up to 1`}>
          <AttentionRow labels={labels} weights={weights[row]} focus={row} top={3} along="diag" width={340} height={300} playing={playing} stepKey={stepIndex} label={`Frame ${row + 1} (${labels[row]}) asks every frame; pink wires bring back the three it weighs most.`} />
        </Figure>
      </div>
    </div>
  )
}

const FF_IN = 20
const FF_HID = 80

function FeedForward({ stepIndex, playing }: Live) {
  const { frames } = useFrames()
  const [relu, setRelu] = useState(true)
  const { x, h, y } = useMemo(() => {
    const rand = seeded(7)
    const W1 = Array.from({ length: FF_HID }, () => Array.from({ length: FF_IN }, () => rand() * 0.6))
    const W2 = Array.from({ length: FF_IN }, () => Array.from({ length: FF_HID }, () => rand() * 0.25))
    const x = frames[9].map(v => v - 0.5)
    const pre = W1.map(r => r.reduce((s, w, j) => s + w * x[j], 0))
    const h = pre.map(v => (relu ? Math.max(0, v) : v))
    const y = W2.map(r => r.reduce((s, w, j) => s + w * h[j], 0))
    return { x, h, y }
  }, [frames, relu])
  const cells = (v: number[]) => [v.map(a => ({ value: Math.min(1, Math.abs(a) * 1.2), tone: a === 0 ? ('pad' as const) : undefined }))]
  const zeros = h.filter(v => v === 0).length
  const c = MODEL_SIZES.tiny
  return (
    <div className="fx-scene">
      <BlockMachine stations={STATIONS} active={5} skips={SKIPS} packet={5} badge={relu ? `${FF_IN} → ${FF_HID} → ${FF_IN} · ReLU` : `${FF_IN} → ${FF_HID} → ${FF_IN} · no bend`} playing={playing} stepKey={stepIndex} height={98} label="The Transformer block with its feed-forward station lit." />
      <Figure label={`One frame in · ${FF_IN} numbers · a toy; sfs tiny is ${c.d} → ${4 * c.d} → ${c.d}, ${formatNumber(transformerFfParams(c.d, c.ffMult))} parameters`}>
        <CellGrid cells={cells(x)} cellW={24} cellH={16} label="The input frame as 20 cells." />
      </Figure>
      <Figure label={`Widened · ${FF_HID} numbers${relu ? ` · ${zeros} set to 0 by ReLU, dashed` : ''}`}>
        <CellGrid cells={cells(h)} cellW={6} cellH={16} gap={0.5} label="The widened hidden vector, 80 cells, with zeros dashed." />
      </Figure>
      <Figure label={`Squeezed back · ${FF_IN} numbers`}>
        <CellGrid cells={cells(y)} cellW={24} cellH={16} label="The output frame, 20 cells." />
      </Figure>
      <Controls>
        <Toggle label="ReLU bend" checked={relu} onChange={setRelu} />
      </Controls>
    </div>
  )
}

function Residual({ stepIndex, playing }: Live) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 4000, loop: true })
  const active = reduced || t < 0.5 ? 3 : 6
  return (
    <div className="fx-scene">
      <BlockMachine stations={STATIONS} active={active} skips={SKIPS} packet={active} badge="out = x + sublayer(norm(x))" playing={playing} stepKey={stepIndex} height={220} label="The Transformer block. Green dashed wires carry each sub-block's input around it and add it back." />
      <div className="fx-row">
        <p className="fx-panel">
          <span className="label">Skip, green</span> If a sub-block has nothing useful to add, it outputs near 0 and the frame passes through.
        </p>
        <p className="fx-panel">
          <span className="label">Layer norm, sand</span> Before each sub-block, every frame is rescaled to mean 0 and spread 1.
        </p>
      </div>
    </div>
  )
}

const SHUFFLE = [12, 4, 17, 9, 0, 15, 6, 2, 10, 14, 1, 7, 16, 3, 11, 5, 13, 8]
const WATCH = 9
const POS_SCALE = 0.5

/** Frame WATCH's attention weights and output when the frames sit in `order`, optionally with position encodings added. */
function attendFrom(frames: number[][], order: number[], withPos: boolean) {
  const pos = sinusoidal(order.length, frames[0].length)
  const x = order.map((f, slot) => frames[f].map((v, j) => v + (withPos ? POS_SCALE * pos[slot][j] : 0)))
  const row = attentionWeights(x)[order.indexOf(WATCH)]
  const out = x[0].map((_, j) => row.reduce((sum, w, k) => sum + w * x[k][j], 0))
  return { row, out }
}

function Positions({ stepIndex, playing }: Live) {
  const { frames, labels } = useFrames()
  const [shuffled, setShuffled] = useState(false)
  const [withPos, setWithPos] = useState(false)
  const enc = useMemo(() => sinusoidal(8, 16), [])
  const order = shuffled ? SHUFFLE : frames.map((_, i) => i)
  const before = useMemo(() => attendFrom(frames, frames.map((_, i) => i), withPos), [frames, withPos])
  const now = useMemo(() => attendFrom(frames, order, withPos), [frames, order, withPos])
  const change = Math.max(...now.out.map((v, j) => Math.abs(v - before.out[j])))
  return (
    <div className="fx-scene">
      <AttentionRow labels={order.map(i => `${i + 1}`)} weights={now.row} focus={order.indexOf(WATCH)} top={3} playing={playing} stepKey={stepIndex} height={84} label={`The frames in their ${shuffled ? 'shuffled' : 'spoken'} order. Frame ${WATCH + 1}, orange, asks; pink wires bring back its three heaviest weights.`} />
      <div className="fx-small-matrix fx-row" style={{ gridTemplateColumns: 'auto minmax(0, 1fr)' }}>
        <Figure label="Position encodings">
          <Matrix data={enc} rowLabels={enc.map((_, i) => `pos ${i}`)} colLabels={enc[0].map((_, j) => (j % 2 ? '' : String(j)))} range={[-1, 1]} cellSize={9} format={v => v.toFixed(2)} label="An 8 by 16 grid of sine and cosine values, one row per position." />
        </Figure>
        <Figure label={`Frame ${WATCH + 1} (${labels[WATCH]}) gets back · bottom rows`}>
          <Matrix data={[before.out, now.out]} rowLabels={['in order', shuffled ? 'shuffled' : 'now']} colLabels={before.out.map((_, j) => (j % 2 ? '' : String(j)))} range={[Math.min(...before.out, ...now.out), Math.max(...before.out, ...now.out)]} cellSize={10} format={v => v.toFixed(3)} label={`Frame ${WATCH + 1}'s attention output before and after the change, one column per feature.`} />
        </Figure>
      </div>
      <Controls>
        <Toggle label="Shuffle the frames" checked={shuffled} onChange={setShuffled} />
        <Toggle label="Add position encodings" checked={withPos} onChange={setWithPos} />
      </Controls>
      <p className="kit-hint" aria-live="polite">
        {!shuffled
          ? 'Shuffle the frames and watch the bottom rows.'
          : change < 1e-9
            ? 'The weights moved with the frames, and the output is exactly the same. Without positions, attention cannot tell the order.'
            : `The output changed by up to ${change.toFixed(3)}. Each frame now carries its position, so the order matters.`}
      </p>
    </div>
  )
}

function Stack({ size, layers, stepIndex, playing }: Live & { size: SizeName; layers: number }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const c = MODEL_SIZES[size]
  const blk = transformerBlockParams(c)
  const lit = reduced ? -1 : Math.floor(t * (layers + 1)) - 1
  const parts = [
    { id: 'sub', label: 'Subsampling', value: subsamplingParams(c.d, c.subsampling), tone: 'mute' as const },
    { id: 'att', label: 'Attention', value: layers * blk.attention, tone: 'data' as const },
    { id: 'ff', label: 'Feed-forward', value: layers * blk.ff, tone: 'accent' as const },
    { id: 'norm', label: 'Norms', value: layers * (blk.norm1 + blk.norm2) + 2 * c.d, tone: 'ink' as const },
  ]
  const total = transformerEncoderParams({ ...c, layers })
  return (
    <div className="fx-scene">
      <EncoderStack layers={layers} active={lit} badge={`${layers} × ${formatParams(blockTotal(blk))}`} playing={playing} stepKey={stepIndex} height={150} label={`sfs ${size}: ${layers} identical encoder blocks. Frames climb through them one block at a time.`} />
      <StackBar parts={parts} capacity={total} format={v => formatParams(v)} capacityLabel={`total ${formatParams(total)}`} label="Where the encoder's parameters are." />
      <p className="kit-hint">Change the size and the number of blocks in the previous step. The feed-forward layers hold about two thirds of every block.</p>
    </div>
  )
}

const RECAP = [
  { label: 'Subsample', text: '100 frames a second become 25.', station: 0 },
  { label: 'Positions', text: 'Add a sine wave pattern so order is known.', station: 1 },
  { label: 'Attention', text: 'Each frame borrows from every other frame.', station: 2 },
  { label: 'Feed-forward', text: 'Each frame is processed on its own.', station: 5 },
  { label: 'Stack', text: 'Repeat the block, with skips and norms.', station: 7 },
]

function Recap({ stepIndex, playing }: Live) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 8000, loop: true })
  const active = reduced ? -1 : Math.min(RECAP.length - 1, Math.floor(t * RECAP.length))
  const station = active < 0 ? STATIONS.length - 1 : RECAP[active].station
  return (
    <div className="fx-scene">
      <BlockMachine stations={STATIONS} active={station} skips={SKIPS} packet={station} playing={playing} stepKey={stepIndex} height={170} label="The Transformer block from input to output." />
      <ol className="fx-steps">
        {RECAP.map((r, i) => (
          <li key={r.label} className={i === active ? 'is-active' : ''}>
            <span className="label">{r.label}</span> {r.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
