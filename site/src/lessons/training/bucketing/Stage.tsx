import { ArrowDownUp, Shuffle, Layers } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Bars, CellGrid, Controls, Figure, IsoBadge, IsoBlock, IsoBox, IsoCylinder, IsoGauge, IsoGpu, IsoWire, Packets, Segmented, Slider, formatNumber, toneClass, useIso, useReducedMotion, usePlayhead, type Cell, type Point3 } from '../../../ui'
import { FitStage } from '../_shared/line'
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

/**
 * The scene is laid out in screen terms: D runs along the screen (one unit per
 * second of audio), Q runs down it. `grid(D, Q)` gives the iso grid point.
 */
const grid = (d: number, q: number): [number, number] => [(q + d) / 2, (q - d) / 2]
/** The tray always holds 20 s: the longest clip in the pool. */
const TRAY = 20
const TRAY_Q = 3
const ROW_Q = 0.85

/** The batch tray: a sand floor with a thick front edge, drawn in screen terms. */
function TrayFloor({ rows }: { rows: number }) {
  const { project } = useIso()
  const q1 = TRAY_Q + rows * ROW_Q + 0.5
  const corner = (d: number, q: number, z = 0) => project([...grid(d, q), z] as Point3)
  const poly = (ps: [number, number][]) => ps.map(p => p.join(',')).join(' ')
  const top = [corner(-0.6, TRAY_Q - 0.5), corner(TRAY + 0.6, TRAY_Q - 0.5), corner(TRAY + 0.6, q1), corner(-0.6, q1)]
  const lip = (a: [number, number], b: [number, number], dz: number): [number, number][] => [a, b, [b[0], b[1] + dz], [a[0], a[1] + dz]]
  return (
    <g className={toneClass('sand')}>
      <polygon points={poly(lip(top[3], top[2], 8))} className="bk-floor-side" />
      <polygon points={poly(lip(top[2], top[1], 8))} className="bk-floor-side" />
      <polygon points={poly(top)} className="bk-floor" />
    </g>
  )
}

/**
 * The batching machine: the pile of clips, the sampler that groups them, the
 * batch on its tray (one cube per second: blue cubes are real audio, flat sand
 * tiles are padding up to the longest clip, one row per clip) and the GPU, whose
 * gauge shows the useful share. The tray is the hero; the pile, sampler and GPU
 * stand along the back.
 */
function BatchMachine({ batch, durations, strategy, playing, stepKey, height = 240, note }: { batch: number[]; durations: number[]; strategy: Strategy; playing: boolean; stepKey: unknown; height?: number; note?: string }) {
  const n = Math.max(batch.length, 1)
  const longest = Math.ceil(Math.max(...batch.map(i => durations[i])))
  const useful = 1 - paddingFraction([batch], durations)
  // Batches sized by seconds can hold many clips; squeeze the rows to keep the tray the same depth.
  const rq = Math.min(ROW_Q, (8 * ROW_Q) / n)
  const at = (sec: number, k: number): [number, number] => grid(sec, TRAY_Q + k * rq + rq / 2)
  const [px, py] = grid(2.5, -2)
  const [sx, sy] = grid(10, -2)
  const [gx, gy] = grid(22, -2)
  const pile = { x: px, y: py, r: 1, h: 1.3 }
  const sampler = { x: sx - 0.8, y: sy - 0.8, w: 1.6, d: 1.6, h: 1 }
  const gpu = { x: gx - 1.15 * 1.3, y: gy - 0.19 * 1.3 }
  const z = 0.4
  const mid = TRAY_Q + (8 * ROW_Q) / 2
  const legs: { from: Point3; to: Point3; points?: Point3[] }[] = [
    { from: [...grid(4, -2), z], to: [...grid(8, -2), z] },
    { from: [...grid(10, -0.8), z], to: [...grid(10, TRAY_Q - 0.3), z] },
    { from: [...grid(TRAY + 0.8, mid), z], to: [...grid(TRAY + 0.8, 0.4), z] },
  ]
  const cubes = batch.flatMap((i, k) =>
    Array.from({ length: longest }, (_, sec) => {
      const [x, y] = at(sec + 0.5, k)
      const real = sec < Math.ceil(durations[i])
      return <IsoBox key={`${k}-${sec}`} x={x - 0.23} y={y - 0.23} w={0.46} d={0.46} h={real ? 0.5 : 0.08} tone={real ? 'blue' : 'sand'} round={1.5} shadow={false} edge={false} />
    }),
  )
  const name = STRATEGIES.find(s => s.value === strategy)?.label ?? strategy
  const label = `${name} batching: ${n} clips, the longest ${longest} s, ${Math.round(useful * 100)}% of the GPU's work is real audio.`
  const bounds: Point3[] = [[...grid(-1, -3), 0], [...grid(-1, -3), 3.2], [...grid(TRAY + 3.5, -3), 3.2], [...grid(TRAY + 3.5, TRAY_Q + 8 * ROW_Q + 3.4), 0], [...grid(-1, TRAY_Q + 8 * ROW_Q + 3.4), 0]]
  return (
    <FitStage bounds={bounds} width={640} height={height} unit={26} label={label}>
      <IsoCylinder {...pile} tone="pink" level={0.8} />
      <IsoBlock {...sampler} tone="amber" icon={ICONS[strategy]} active />
      <IsoGpu {...gpu} size={1.3} busy={playing} />
      <TrayFloor rows={8} />
      {legs.map((l, i) => (
        <IsoWire key={i} {...l} tone={i === 0 ? 'pink' : 'blue'} />
      ))}
      {cubes}
      {legs.map((l, i) => (
        <Packets key={i} {...l} tone={i === 0 ? 'pink' : 'blue'} shape={i === 2 ? 'square' : 'dot'} count={2} size={4} playing={playing} stepKey={stepKey} duration={1600} />
      ))}
      <IsoBadge at={[px, py, 0]} dy={30} value={`${POOL} clips`} tone="pink" />
      <IsoBadge at={[sx, sy, sampler.h]} dy={-18} value={note ? `${name} · ${note}` : name} tone="amber" />
      <IsoGauge at={[gx, gy, 1.2]} dy={-20} value={useful} text={`GPU · ${Math.round(useful * 100)}% real`} />
      <IsoBadge at={[...grid(TRAY / 2, TRAY_Q + 8 * ROW_Q + 0.5), 0]} dy={24} value={`${Math.round(useful * 100)}% real · ${100 - Math.round(useful * 100)}% padding`} tone="amber" size={13} />
    </FitStage>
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
        <BatchMachine {...line} batch={batches[current]} strategy={view.s} note={`batch ${current + 1} of ${batches.length}`} height={230} />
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
        <BatchMachine {...line} batch={batches[current]} strategy="bucket" note={`${batches[current].length} clips · ≤ ${batchSeconds} s`} height={300} />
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
      <BatchMachine durations={durations} batch={batch} strategy="random" playing={playing} stepKey={stepKey} note={`longest ${Math.max(...batch.map(i => durations[i]))} s`} height={330} />
      <BatchGrid batch={batch} durations={durations} title={`One batch of 8 random clips: ${batch.map(i => durations[i]).join(', ')} s`} cellW={9} />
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
      <BatchMachine durations={durations} batch={batches[shown - 1]} strategy="random" playing={playing} stepKey={stepKey} note={`real ${formatNumber(Math.round(realShown))} s · padding ${formatNumber(Math.round(padded - realShown))} s`} height={215} />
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
      <BatchMachine durations={durations} batch={bucket[current]} strategy="bucket" note={`epoch ${epoch + 1} · batch ${current + 1}`} playing={playing} stepKey={stepKey} height={330} />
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
      <BatchMachine durations={durations} batch={batches[current]} strategy={s.value} note={`${Math.round(paddingFraction(batches, durations) * 100)}% padding`} playing={playing} stepKey={stepKey} height={210} />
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
