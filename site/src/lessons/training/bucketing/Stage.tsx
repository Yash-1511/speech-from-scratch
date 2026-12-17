import { ArrowDownUp, Shuffle, Layers } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Bars, CellGrid, Controls, Figure, IsoBadge, IsoBlock, IsoBox, IsoBounds, IsoCylinder, IsoGauge, IsoGpu, IsoStage, IsoWire, Packets, Segmented, Slider, boxAnchor, formatNumber, useReducedMotion, usePlayhead, type Cell, type Point3 } from '../../../ui'
import { clipPool, makeBatches, paddedSeconds, paddingFraction, type Strategy } from '../_shared/batching'
import '../_shared/training.css'
import './bucketing.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'waste', 'guess', 'try', 'myth', 'epochs', 'check-sort', 'seconds', 'case', 'check-seconds', 'recap'] as const
type Scene = (typeof SCENES)[number]

const POOL = 96
const SIZE = 8
// Cell size for the grids of 12 batches, small enough that all 12 fit the stage.
const SMALL = 3
// Batches drawn on the seconds step; the readouts still count all of them.
const SHOWN = 5
const STRATEGIES: { value: Strategy; label: string }[] = [
  { value: 'random', label: 'Random' },
  { value: 'sorted', label: 'Sorted' },
  { value: 'bucket', label: 'Buckets' },
]
// Buckets enter only after sorting fails, so the try step offers the first two.
const SORT_ONLY = STRATEGIES.slice(0, 2)
const ICONS = { random: Shuffle, sorted: ArrowDownUp, bucket: Layers }

/** One batch as a grid: one row per clip, one cell per second, padding dashed. */
function batchCells(batch: number[], durations: number[], cols?: number): Cell[][] {
  const longest = Math.ceil(Math.max(...batch.map(i => durations[i])))
  return batch.map(i =>
    Array.from({ length: cols ?? longest }, (_, c): Cell => ({ tone: c < Math.ceil(durations[i]) ? 'accent' : c < longest ? 'pad' : 'empty' })),
  )
}

function BatchGrid({ batch, durations, title, cellW = 8, cols, active = false }: { batch: number[]; durations: number[]; title: string; cellW?: number; cols?: number; active?: boolean }) {
  const waste = paddingFraction([batch], durations)
  return (
    <div className={`tr-pick${active ? ' is-active' : ''}`}>
      <Figure label={`${title} · ${Math.round(waste * 100)}% pad`}>
        <CellGrid cells={batchCells(batch, durations, cols)} cellW={cellW} cellH={cellW} gap={1} label={`${title}: ${batch.length} clips, ${Math.round(waste * 100)} percent padding.`} />
      </Figure>
    </div>
  )
}

/** Grid units per second of audio on the tray. */
const K = 0.28
const ROW = 0.55
const PILE = { x: 0, y: 0, r: 0.8, h: 1.1 }
const SAMPLER = { x: 1.5, y: -2.5, w: 1.3, d: 1.3, h: 0.8 }
const TRAY = { x: 3.6, y: -1.0 }
const GPU = { x: 10.4, y: -7 }

/**
 * The batching machine: the pile of clips, the sampler that groups them, the
 * batch on its tray (blue bars are real audio, the bare sand around them is
 * padding up to the longest clip), and the GPU, whose gauge shows the useful share.
 */
function BatchMachine({ batch, durations, strategy, playing, stepKey, height = 150, note }: { batch: number[]; durations: number[]; strategy: Strategy; playing: boolean; stepKey: unknown; height?: number; note?: string }) {
  const n = Math.max(batch.length, 1)
  const longest = Math.max(...batch.map(i => durations[i]))
  const useful = 1 - paddingFraction([batch], durations)
  // Batches sized by seconds can hold many clips; squeeze the rows to keep the tray the same depth.
  const row = Math.min(ROW, (8 * ROW) / n)
  const depth = n * row
  // The tray is the padded rectangle itself: as long as the longest clip, one row per clip.
  const tray = { x: TRAY.x, y: TRAY.y - depth, w: longest * K, d: depth, h: 0.12 }
  const legs = [
    { from: IsoCylinder.anchor(PILE, 'out'), to: boxAnchor(SAMPLER, 'in'), elbow: 'x' as const },
    { from: boxAnchor(SAMPLER, 'out'), to: boxAnchor(tray, 'in', 1), elbow: 'x' as const },
    { from: boxAnchor(tray, 'out', 1), to: IsoGpu.anchor(GPU, 'in'), elbow: 'x' as const },
  ]
  const name = STRATEGIES.find(s => s.value === strategy)?.label ?? strategy
  const label = `${name} batching: ${n} clips, the longest ${longest} s, ${Math.round(useful * 100)}% of the GPU's work is real audio.`
  return (
    <IsoStage width={640} height={height} unit={20} fit pad={8} label={label}>
      <IsoBounds
        points={[
          [PILE.x - 1, PILE.y + 1, 0],
          [PILE.x - 1, PILE.y - 1, 2],
          [SAMPLER.x, SAMPLER.y, 2.4],
          [TRAY.x - 0.2, TRAY.y + 0.1, 0],
          [TRAY.x + 20 * K + 0.2, TRAY.y + 0.1, 0],
          [TRAY.x + 20 * K + 0.2, TRAY.y - 8 * ROW, 0],
          [GPU.x, GPU.y, 2.4],
          [GPU.x + 2.3, GPU.y + 0.4, 0],
          [GPU.x + 2.3, GPU.y, 2.4],
        ]}
        pad={10}
      />
      <IsoCylinder {...PILE} tone="violet" level={0.8} label={`${POOL} clips`} />
      <IsoBlock {...SAMPLER} tone="amber" icon={ICONS[strategy]} active />
      <IsoBox {...tray} tone="sand" round={3} />
      {batch
        .map((i, k) => ({ i, k }))
        .reverse()
        .map(({ i, k }) => (
          <IsoBox key={k} x={TRAY.x} y={TRAY.y - (k + 1) * row + row * 0.08} z={tray.h} w={durations[i] * K} d={row * 0.84} h={0.26} tone="blue" round={2} shadow={false} />
        ))}
      <IsoGpu {...GPU} busy={playing} label="GPU" />
      {legs.map((l, i) => (
        <IsoWire key={i} {...l} tone={i === 0 ? 'violet' : 'blue'} />
      ))}
      {legs.map((l, i) => (
        <Packets key={i} {...l} tone={i === 0 ? 'violet' : 'blue'} shape={i === 2 ? 'square' : 'dot'} count={2} size={4} playing={playing} stepKey={stepKey} duration={1600} />
      ))}
      <IsoGauge at={[GPU.x + 1.15, GPU.y + 0.2, 0.9] as Point3} dy={-20} value={useful} text={`${Math.round(useful * 100)}% real`} />
      <IsoBadge at={[SAMPLER.x + 0.65, SAMPLER.y + 0.65, SAMPLER.h]} dy={-18} value={note ? `${name} · ${note}` : name} tone="amber" />
    </IsoStage>
  )
}

/** Which batch is on the tray now: one after another, looping, every 1.2 s. */
function useCurrent(count: number, stepKey: unknown, playing: boolean) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: Math.max(1, count) * 1200, loop: true })
  return reduced ? 0 : Math.min(count - 1, Math.floor(t * count))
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
  // Step 1 draws only the first batch, so the readouts describe that batch alone.
  const counted = useMemo(() => (scene === 'problem' ? batches.slice(0, 1) : batches), [scene, batches])
  useEffect(
    () => setReadouts({ waste: Math.round(paddingFraction(counted, durations) * 100), batches: counted.length, compute: Math.round(paddedSeconds(counted, durations)) }),
    [counted, durations, setReadouts],
  )
  const current = useCurrent(scene === 'seconds' || scene === 'check-seconds' ? Math.min(SHOWN, batches.length) : batches.length, `${stepIndex}-${view.s}-${seed}`, playing)
  const line = { durations, playing, stepKey: stepIndex }

  if (scene === 'problem') return <Problem {...line} batch={batches[0]} />
  if (scene === 'waste' || scene === 'guess') return <Waste {...line} batches={batches} />
  // The myth shows the sorted batches at their best: almost no padding.
  if (scene === 'try' || scene === 'myth')
    return (
      <div className="tr-scene">
        <BatchMachine {...line} batch={batches[current]} strategy={view.s} note={`batch ${current + 1} of ${batches.length}`} height={132} />
        <Grids batches={batches} durations={durations} current={current} name="Batch" />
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
  if (scene === 'epochs' || scene === 'check-sort') return <Epochs durations={durations} playing={playing} stepKey={stepIndex} />
  if (scene === 'seconds' || scene === 'check-seconds')
    return (
      <div className="tr-scene">
        <BatchMachine {...line} batch={batches[current]} strategy="bucket" note={`${batches[current].length} clips · ≤ ${batchSeconds} s`} height={160} />
        <div className="bk-batches bk-few">
          {batches.slice(0, SHOWN).map((b, i) => (
            <BatchGrid key={i} batch={b} durations={durations} title={`${b.length} clips`} cellW={4} cols={20} active={i === current} />
          ))}
        </div>
        <Controls>
          <Slider label={`Seconds per batch · ${batches.length} batches`} min={30} max={160} step={10} value={batchSeconds} onChange={setBatchSeconds} unit="s" />
        </Controls>
      </div>
    )
  if (scene === 'case') return <Case durations={durations} />
  return <Recap {...line} />
}

function Grids({ batches, durations, current, name }: { batches: number[][]; durations: number[]; current: number; name: string }) {
  return (
    <div className="bk-batches">
      {batches.map((b, i) => (
        <BatchGrid key={i} batch={b} durations={durations} title={`${name.slice(0, 1)}${i + 1}`} cellW={SMALL} cols={20} active={i === current} />
      ))}
    </div>
  )
}

function Problem({ durations, batch, playing, stepKey }: { durations: number[]; batch: number[]; playing: boolean; stepKey: unknown }) {
  return (
    <div className="tr-scene">
      <BatchMachine durations={durations} batch={batch} strategy="random" playing={playing} stepKey={stepKey} note={`longest ${Math.max(...batch.map(i => durations[i]))} s`} height={150} />
      <BatchGrid batch={batch} durations={durations} title={`One batch of 8 random clips: ${batch.map(i => durations[i]).join(', ')} s`} cellW={8} />
    </div>
  )
}

function Waste({ durations, batches, playing, stepKey }: { durations: number[]; batches: number[][]; playing: boolean; stepKey: unknown }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: 6000 })
  const shown = reduced ? batches.length : Math.max(1, Math.ceil(t * batches.length))
  const padded = paddedSeconds(batches.slice(0, shown), durations)
  const realShown = batches.slice(0, shown).flat().reduce((s, i) => s + durations[i], 0)
  return (
    <div className="tr-scene">
      <BatchMachine durations={durations} batch={batches[shown - 1]} strategy="random" playing={playing} stepKey={stepKey} note={`real ${formatNumber(Math.round(realShown))} s · padding ${formatNumber(Math.round(padded - realShown))} s`} height={160} />
      <div className="bk-batches">
        {batches.map((b, i) => (
          <div key={i} style={{ opacity: i < shown ? 1 : 0.2 }}>
            <BatchGrid batch={b} durations={durations} title={`B${i + 1}`} cellW={SMALL} cols={20} active={i === shown - 1} />
          </div>
        ))}
      </div>
    </div>
  )
}

function Epochs({ durations, playing, stepKey }: { durations: number[]; playing: boolean; stepKey: unknown }) {
  const [epoch, setEpoch] = useState(0)
  const sorted = makeBatches(durations, 'sorted', { size: SIZE })
  const bucket = makeBatches(durations, 'bucket', { size: SIZE, epoch })
  const current = useCurrent(bucket.length, `${String(stepKey)}-${epoch}`, playing)
  const mean = (b: number[]) => b.reduce((s, i) => s + durations[i], 0) / b.length
  const row = (bs: number[][]) => bs.map((b, i): Cell => ({ value: mean(b) / 20, text: `${Math.round(mean(b))}`, tone: i === current ? 'accent' : 'heat' }))
  return (
    <div className="tr-scene">
      <BatchMachine durations={durations} batch={bucket[current]} strategy="bucket" note={`epoch ${epoch + 1} · batch ${current + 1}`} playing={playing} stepKey={stepKey} height={150} />
      <Figure label={`Batch order in epoch ${epoch + 1} · number = average clip length in seconds`}>
        <div className="bk-order">
          <span className="label">Sorted</span>
          <CellGrid cells={[row(sorted)]} cellW={44} cellH={30} label="Sorted batches, shortest first, the same every epoch." />
          <span className="label">Buckets</span>
          <CellGrid cells={[row(bucket)]} cellW={44} cellH={30} label="Bucketed batches in a shuffled order." />
        </div>
      </Figure>
      <Controls>
        <button type="button" className="kit-btn" onClick={() => setEpoch(epoch + 1)}>
          Next epoch
        </button>
        <span className="kit-hint">Sorted: always short to long. Buckets: a new order every epoch.</span>
      </Controls>
    </div>
  )
}

function Case({ durations }: { durations: number[] }) {
  const rows = STRATEGIES.map(s => ({ ...s, waste: paddingFraction(makeBatches(durations, s.value, { size: SIZE }), durations) }))
  return (
    <div className="tr-scene">
      <Figure label="Padding for the same 96 clips, batches of 8">
        <Bars items={rows.map(r => ({ key: r.value, label: r.label, value: Math.round(r.waste * 100), tone: 'accent', text: `${Math.round(r.waste * 100)}%` }))} max={100} labelWidth={90} label="Padding share for random, sorted and bucketed batches." />
      </Figure>
      <p className="kit-hint">These numbers are computed in your browser with the same rule as sfs.data.padding_fraction.</p>
    </div>
  )
}

function Recap({ durations, playing, stepKey }: { durations: number[]; playing: boolean; stepKey: unknown }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: 7200, loop: true })
  const k = reduced ? 2 : Math.min(2, Math.floor(t * 3))
  const s = STRATEGIES[k]
  const batches = makeBatches(durations, s.value, { size: SIZE })
  const current = reduced ? 0 : Math.min(batches.length - 1, Math.floor(((t * 3) % 1) * batches.length))
  return (
    <div className="tr-scene">
      <BatchMachine durations={durations} batch={batches[current]} strategy={s.value} note={`${Math.round(paddingFraction(batches, durations) * 100)}% padding`} playing={playing} stepKey={stepKey} height={136} />
      <Grids batches={batches} durations={durations} current={current} name={s.label} />
      <ul className="tr-cards">
        {['Lots of padding', 'Tight, same order', 'Tight, new order'].map((text, i) => (
          <li key={i} className={i === k ? 'is-active' : ''}>
            <span className="label">{STRATEGIES[i].label}</span> {text}
          </li>
        ))}
      </ul>
    </div>
  )
}
