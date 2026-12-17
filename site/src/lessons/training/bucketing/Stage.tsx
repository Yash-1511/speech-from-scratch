import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, Segmented, Slider, formatNumber, useReducedMotion, usePlayhead, CellGrid, Legend, Verdicts, type Cell } from '../../../ui'
import { clipPool, makeBatches, paddedSeconds, paddingFraction, type Strategy } from '../_shared/batching'
import '../../encoders/_shared/figures.css'
import './bucketing.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'waste', 'guess', 'try', 'myth', 'epochs', 'check-sort', 'seconds', 'case', 'check-seconds', 'recap'] as const
type Scene = (typeof SCENES)[number]

const POOL = 96
const SIZE = 8
// Cell size for the grids of 12 batches, small enough that all 12 fit the stage.
const SMALL = 5
// Batches drawn on the seconds step; the readouts still count all of them.
const SHOWN = 5
const STRATEGIES: { value: Strategy; label: string }[] = [
  { value: 'random', label: 'Random' },
  { value: 'sorted', label: 'Sorted' },
  { value: 'bucket', label: 'Buckets' },
]
// Buckets enter only after sorting fails, so the try step offers the first two.
const SORT_ONLY = STRATEGIES.slice(0, 2)

/** One batch as a grid: one row per clip, one cell per second, padding dashed. */
function batchCells(batch: number[], durations: number[], cols?: number): Cell[][] {
  const longest = Math.ceil(Math.max(...batch.map(i => durations[i])))
  return batch.map(i =>
    Array.from({ length: cols ?? longest }, (_, c): Cell => ({ tone: c < Math.ceil(durations[i]) ? 'data' : c < longest ? 'pad' : 'empty' })),
  )
}

function BatchGrid({ batch, durations, title, cellW = 8, cols }: { batch: number[]; durations: number[]; title: string; cellW?: number; cols?: number }) {
  const waste = paddingFraction([batch], durations)
  return (
    <Figure label={`${title} · ${Math.round(waste * 100)}% pad`}>
      <CellGrid cells={batchCells(batch, durations, cols)} cellW={cellW} cellH={cellW} gap={1} label={`${title}: ${batch.length} clips, ${Math.round(waste * 100)} percent padding.`} />
    </Figure>
  )
}

export function BucketingStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [seed, setSeed] = useState(4)
  const [strategy, setStrategy] = useState<Strategy>('random')
  const [batchSeconds, setBatchSeconds] = useState(60)
  const durations = useMemo(() => clipPool(POOL, seed), [seed])

  const view: { s: Strategy; opts: { size?: number; seconds?: number } } =
    scene === 'problem' || scene === 'waste' || scene === 'guess'
      ? { s: 'random', opts: { size: SIZE } }
      : scene === 'try'
        ? { s: strategy, opts: { size: SIZE } }
        : scene === 'myth'
          ? { s: 'sorted', opts: { size: SIZE } }
          : scene === 'seconds' || scene === 'check-seconds'
            ? { s: 'bucket', opts: { seconds: batchSeconds } }
            : { s: 'bucket', opts: { size: SIZE } }
  const batches = useMemo(() => makeBatches(durations, view.s, view.opts), [durations, view.s, view.opts.size, view.opts.seconds])
  const waste = paddingFraction(batches, durations)
  const real = durations.reduce((a, b) => a + b, 0)
  // Step 1 draws only the first batch, so the readouts describe that batch alone.
  const counted = useMemo(() => (scene === 'problem' ? batches.slice(0, 1) : batches), [scene, batches])
  useEffect(
    () => setReadouts({ waste: Math.round(paddingFraction(counted, durations) * 100), batches: counted.length, compute: Math.round(paddedSeconds(counted, durations)) }),
    [counted, durations, setReadouts],
  )

  if (scene === 'problem') return <Problem durations={durations} batch={batches[0]} />
  if (scene === 'waste' || scene === 'guess') return <Waste durations={durations} batches={batches} real={real} stepIndex={stepIndex} playing={playing} />
  // The myth shows the sorted batches at their best: almost no padding.
  if (scene === 'try' || scene === 'myth')
    return (
      <div className="fx-scene">
        <div className="bk-batches">
          {batches.map((b, i) => (
            <BatchGrid key={i} batch={b} durations={durations} title={`Batch ${i + 1}`} cellW={SMALL} cols={20} />
          ))}
        </div>
        <Legend items={[{ label: 'Real audio, 1 s per cell', tone: 'data' }, { label: 'Padding', tone: 'pad' }]} />
        <Verdicts
          items={[
            { label: 'Padding', text: <span className="fx-big is-accent">{Math.round(waste * 100)}%</span> },
            { label: 'Compute spent', text: <span className="tabular">{formatNumber(Math.round(paddedSeconds(batches, durations)))} s for {formatNumber(Math.round(real))} s of audio</span> },
          ]}
        />
        {scene === 'try' && (
          <Controls>
            <Segmented label="Batching" value={strategy} onChange={setStrategy} options={SORT_ONLY} />
            <button type="button" className="kit-btn" onClick={() => setSeed(seed + 1)}>
              New clips
            </button>
          </Controls>
        )}
      </div>
    )
  if (scene === 'epochs' || scene === 'check-sort') return <Epochs durations={durations} />
  if (scene === 'seconds' || scene === 'check-seconds')
    return (
      <div className="fx-scene">
        <div className="bk-batches bk-few">
          {batches.slice(0, SHOWN).map((b, i) => (
            <BatchGrid key={i} batch={b} durations={durations} title={`${b.length} clips`} cellW={4} cols={20} />
          ))}
        </div>
        <p className="kit-hint">
          The first {Math.min(SHOWN, batches.length)} of {batches.length} batches this epoch.
        </p>
        <Verdicts
          items={[
            { label: 'Batches', text: <span className="fx-big">{batches.length}</span> },
            { label: 'Clips per batch', text: `${Math.min(...batches.map(b => b.length))} to ${Math.max(...batches.map(b => b.length))}` },
            { label: 'Padding', text: <span className="fx-big is-accent">{Math.round(waste * 100)}%</span> },
          ]}
        />
        <Controls>
          <Slider label="Seconds per batch" min={30} max={160} step={10} value={batchSeconds} onChange={setBatchSeconds} unit="s" />
        </Controls>
      </div>
    )
  if (scene === 'case') return <Case durations={durations} />
  return <Recap durations={durations} stepIndex={stepIndex} playing={playing} />
}

function Problem({ durations, batch }: { durations: number[]; batch: number[] }) {
  return (
    <div className="fx-scene">
      <BatchGrid batch={batch} durations={durations} title="One batch of 8 random clips" cellW={22} />
      <Legend items={[{ label: 'Real audio, 1 s per cell', tone: 'data' }, { label: 'Padding up to the longest clip', tone: 'pad' }]} />
      <p className="kit-hint">
        A GPU works on a rectangle of numbers. Every clip is filled with silence up to the longest one. Lengths here: {batch.map(i => `${durations[i]} s`).join(', ')}.
      </p>
    </div>
  )
}

function Waste({ durations, batches, real, stepIndex, playing }: { durations: number[]; batches: number[][]; real: number; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000 })
  const shown = reduced ? batches.length : Math.max(1, Math.ceil(t * batches.length))
  const padded = paddedSeconds(batches.slice(0, shown), durations)
  const realShown = batches.slice(0, shown).flat().reduce((s, i) => s + durations[i], 0)
  return (
    <div className="fx-scene">
      <div className="bk-batches">
        {batches.map((b, i) => (
          <div key={i} style={{ opacity: i < shown ? 1 : 0.15 }}>
            <BatchGrid batch={b} durations={durations} title={`Batch ${i + 1}`} cellW={SMALL} cols={20} />
          </div>
        ))}
      </div>
      <Verdicts
        items={[
          { label: 'Real audio', text: <span className="tabular">{formatNumber(Math.round(realShown))} s</span> },
          { label: 'Padding computed', text: <span className="tabular">{formatNumber(Math.round(padded - realShown))} s</span> },
          { label: 'Whole epoch', text: `${formatNumber(Math.round(real))} s of audio in ${batches.length} batches` },
        ]}
      />
    </div>
  )
}

function Epochs({ durations }: { durations: number[] }) {
  const [epoch, setEpoch] = useState(0)
  const sorted = makeBatches(durations, 'sorted', { size: SIZE })
  const bucket = makeBatches(durations, 'bucket', { size: SIZE, epoch })
  const mean = (b: number[]) => b.reduce((s, i) => s + durations[i], 0) / b.length
  const row = (bs: number[][]) => bs.map(b => ({ value: mean(b) / 20, text: `${Math.round(mean(b))}` }))
  return (
    <div className="fx-scene">
      <Figure label={`Batch order in epoch ${epoch + 1} · number = average clip length in seconds`}>
        <div className="bk-order">
          <span className="label">Sorted</span>
          <CellGrid cells={[row(sorted)]} cellW={46} cellH={34} label="Sorted batches, shortest first, the same every epoch." />
          <span className="label">Buckets</span>
          <CellGrid cells={[row(bucket)]} cellW={46} cellH={34} label="Bucketed batches in a shuffled order." />
        </div>
      </Figure>
      <Verdicts
        items={[
          { label: 'Sorted', text: 'Always short to long. Early steps only see short clips, and the order never changes.' },
          { label: 'Buckets', text: 'Similar lengths inside a batch, but the batch order and edges change every epoch.' },
        ]}
      />
      <Controls>
        <button type="button" className="kit-btn" onClick={() => setEpoch(epoch + 1)}>
          Next epoch
        </button>
      </Controls>
    </div>
  )
}

function Case({ durations }: { durations: number[] }) {
  const rows = STRATEGIES.map(s => {
    const b = makeBatches(durations, s.value, { size: SIZE })
    return { ...s, waste: paddingFraction(b, durations) }
  })
  return (
    <div className="fx-scene">
      <Figure label="Padding for the same 96 clips, batches of 8">
        <div className="bk-bars">
          {rows.map(r => (
            <div key={r.value} className="bk-bar">
              <span className="label">{r.label}</span>
              <span className="bk-bar-track">
                <span className="bk-bar-fill" style={{ width: `${r.waste * 100}%` }} />
              </span>
              <span className="tabular">{Math.round(r.waste * 100)}%</span>
            </div>
          ))}
        </div>
      </Figure>
      <p className="kit-hint">These numbers are computed in your browser with the same rule as sfs.data.padding_fraction.</p>
    </div>
  )
}

function Recap({ durations, stepIndex, playing }: { durations: number[]; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const s = STRATEGIES[reduced ? 2 : Math.min(2, Math.floor(t * 3))]
  const batches = makeBatches(durations, s.value, { size: SIZE })
  return (
    <div className="fx-scene">
      <div className="bk-batches">
        {batches.map((b, i) => (
          <BatchGrid key={i} batch={b} durations={durations} title={`${s.label} ${i + 1}`} cellW={SMALL} cols={20} />
        ))}
      </div>
      <ol className="fx-steps">
        {['Random batches waste a lot on padding.', 'Sorting puts similar lengths together.', 'Buckets add noise and shuffle, so every epoch differs.'].map((text, i) => (
          <li key={i} className={STRATEGIES[i] === s ? 'is-active' : ''}>
            <span className="label">{STRATEGIES[i].label}</span> {text}
          </li>
        ))}
      </ol>
    </div>
  )
}
