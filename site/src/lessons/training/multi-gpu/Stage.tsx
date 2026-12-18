import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Database } from 'lucide-react'
import type { ReactNode } from 'react'
import { Cite, Controls, Figure, IsoBadge, IsoBox, IsoCylinder, IsoGauge, IsoGpu, IsoWire, Packets, Slider, formatNumber, seededRandom, toneClass, useReducedMotion, usePlayhead, Legend, LinePlot, readable, useSvgScale, type IsoTone, type Point3 } from '../../../ui'
import { FitStage } from '../_shared/line'
import { MODEL_SIZES, conformerEncoderParams, formatParams } from '../../encoders/_shared/params'
import '../_shared/training.css'
import './multigpu.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'copies', 'split', 'grads', 'check-copies', 'myth', 'guess', 'average', 'check-average', 'try', 'case', 'code', 'check-link', 'recap'] as const
type Scene = (typeof SCENES)[number]

/**
 * The epoch-time model. Inputs marked as assumptions come from
 * docs/research/compute.md (sfs-tiny estimate): 100 h of data, and
 * 500 to 2 000 audio-hours per GPU-hour for a small model on an RTX 4090.
 */
const DATA_HOURS = 100
const THROUGHPUT = 1000
const PRICE = 0.34
const BATCH_SECONDS = 120
const PARAMS = conformerEncoderParams(MODEL_SIZES.small)
const GRAD_BYTES = PARAMS * 4

function epoch(n: number, linkGbps: number) {
  const compute = DATA_HOURS / THROUGHPUT / n
  const steps = (DATA_HOURS * 3600) / (BATCH_SECONDS * n)
  // Ring all-reduce: each GPU sends and receives 2 (n - 1) / n of the gradient.
  const perStep = n > 1 ? ((2 * (n - 1)) / n) * GRAD_BYTES / (linkGbps * 1e9) : 0
  const comm = (steps * perStep) / 3600
  const hours = compute + comm
  return { hours, compute, comm, steps, gpuHours: hours * n, cost: hours * n * PRICE }
}

const fmtTime = (h: number) => (h >= 1 ? `${h.toFixed(1)} h` : h * 60 >= 1 ? `${(h * 60).toFixed(1)} min` : `${Math.round(h * 3600)} s`)

/** A two-weight model y = w·x + b, so per-GPU gradients can be computed and shown exactly. */
function useToyData(seed: number) {
  return useMemo(() => {
    const rand = seededRandom(seed)
    const xs = Array.from({ length: 16 }, () => rand() * 4 - 2)
    const ys = xs.map(x => 1.5 * x + 0.5 + (rand() - 0.5) * 1.2)
    return { xs, ys }
  }, [seed])
}

/** Gradient of mean squared error at w = 0, b = 0, over the given points. */
function gradient(xs: number[], ys: number[]): [number, number] {
  let gw = 0
  let gb = 0
  xs.forEach((x, i) => {
    const err = 0 - ys[i]
    gw += 2 * err * x
    gb += 2 * err
  })
  return [gw / xs.length, gb / xs.length]
}

/** One tone per GPU, the same in the farm, the arrows and the table. */
const GPU_TONES: IsoTone[] = ['amber', 'teal', 'green', 'sand']

export function MultiGpuStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [gpus, setGpus] = useState(8)
  const [link, setLink] = useState(10)
  const [points, setPoints] = useState(9)
  const n = scene === 'problem' ? 1 : scene === 'try' || scene === 'check-link' || scene === 'recap' ? gpus : 4
  const e = epoch(n, link)
  useEffect(() => setReadouts({ gpus: n, epoch: fmtTime(e.hours), cost: `$${e.cost.toFixed(2)}` }), [n, e.hours, e.cost, setReadouts])

  if (scene === 'problem') return <Problem playing={playing} stepKey={stepIndex} />
  if (scene === 'copies' || scene === 'split' || scene === 'check-copies') return <Copies split={scene !== 'copies'} stepIndex={stepIndex} playing={playing} />
  // The myth leans on the four different arrows; the guess keeps the average hidden.
  if (scene === 'grads' || scene === 'myth' || scene === 'guess' || scene === 'average' || scene === 'check-average')
    return <Grads average={scene === 'average' || scene === 'check-average'} seed={points} onNew={scene === 'grads' || scene === 'average' ? () => setPoints(p => p + 1) : undefined} stepIndex={stepIndex} playing={playing} />
  if (scene === 'try' || scene === 'check-link') return <Try gpus={gpus} setGpus={setGpus} link={link} setLink={setLink} playing={playing} stepKey={stepIndex} />
  if (scene === 'case') return <Case />
  if (scene === 'code') return <Code playing={playing} stepKey={stepIndex} />
  return <Recap stepIndex={stepIndex} playing={playing} />
}


/** The four GPUs sit in a 2 x 2 square on a node; the data pile stands back-left and a bus runs between the rows. */
const SIZE = 1.5
const CARD = { w: 2.3 * SIZE, d: 0.38 * SIZE, h: 0.9 * SIZE }
const COLX = 5.6
const ROWY = 4.6
const BUS = (ROWY + CARD.d) / 2
const PILE = { x: -4.6, y: BUS, r: 1, h: 1.4 }
const SOLO = 2.2
const gpuAt = (i: number, n = 4) => (n === 1 ? { x: 0, y: BUS - (0.38 * SOLO) / 2 } : { x: (i % 2) * COLX, y: Math.floor(i / 2) * ROWY })

interface FarmProps {
  n: number
  /** Packets run from the data pile to every GPU: each gets its own slice. */
  feed?: boolean
  /** Packets run around the ring between neighbouring GPUs: the all-reduce. */
  ring?: boolean
  /** A value pill over each GPU, in its tone. */
  badge?: (i: number) => string | undefined
  /** A bar pill over each GPU: how busy it is, how big its slice. */
  gauge?: (i: number) => { value: number; text: string; tone?: IsoTone } | undefined
  /** A badge in the middle of the ring: what the all-reduce is doing. */
  centre?: string
  /** The GPU working now, or -1. */
  active?: number
  /** Tint each GPU's pill with its own tone. */
  tinted?: boolean
  note?: string
  /** Draw the batch pile and its bus (default true). */
  pile?: boolean
  /** Put the note in the middle of the square instead of under the pile. */
  noteInside?: boolean
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  label: string
}

/**
 * Data-parallel training as a machine: four big GPU cards on a node, the data
 * pile back-left feeding a bus that runs between the rows and drops into each
 * card, its slice of the batch. Arches between neighbours join them in a ring:
 * the all-reduce. What each GPU holds is in its own pill.
 */
function Farm({ n, feed = false, ring = false, badge, gauge, centre, active = -1, tinted = false, note, pile = true, noteInside = false, playing, stepKey, width = 640, height = 190, label }: FarmProps) {
  const shown = Math.min(n, 4)
  const size = shown === 1 ? SOLO : SIZE
  const card = { w: 2.3 * size, d: 0.38 * size, h: 0.9 * size }
  const gpus = Array.from({ length: shown }, (_, i) => gpuAt(i, shown))
  const top = (g: { x: number; y: number }): Point3 => IsoGpu.anchor({ ...g, size }, 'top')
  const route = (points: Point3[]) => ({ from: points[0], to: points[points.length - 1], points })
  const z = card.h * 0.55
  const feeds = gpus.map(g => {
    const start = IsoCylinder.anchor(PILE, 'out')
    if (shown === 1) return route([start, [g.x, BUS, z]])
    const bx = g.x + card.w / 2
    return route([start, [bx, BUS, z], [bx, g.y < BUS ? g.y + card.d : g.y, z]])
  })
  const order = shown === 4 ? [0, 1, 3, 2] : Array.from({ length: shown }, (_, i) => i)
  const rings = order.slice(0, shown === 4 ? 4 : shown - 1).map((k, j) => {
    const p = top(gpus[k])
    const q = top(gpus[order[(j + 1) % shown]])
    return route([p, [p[0], p[1], card.h + 1.5], [q[0], q[1], card.h + 1.5], q])
  })
  const far = shown === 1 ? gpuAt(0, 1) : gpuAt(3, 4)
  const bounds: Point3[] = [
    [0, shown === 1 ? far.y : 0, card.h + 2.2],
    [far.x + card.w, far.y + card.d, 0],
    [0, far.y + card.d, 0],
    [far.x + card.w, shown === 1 ? far.y : 0, 0],
    ...(pile ? ([[PILE.x - PILE.r - 0.4, PILE.y + PILE.r + 1.2, 0], [PILE.x + PILE.r, PILE.y - PILE.r, PILE.h + 1.2]] as Point3[]) : []),
  ]
  const mid: Point3 = shown === 1 ? [card.w / 2, BUS, 0] : [COLX / 2 + card.w / 2, BUS, 0]
  return (
    <FitStage bounds={bounds} width={width} height={height} unit={28} label={label}>
      {pile && <IsoCylinder {...PILE} tone="pink" level={0.8} rings={2} icon={Database} />}
      {pile && <IsoBadge at={[PILE.x, PILE.y, PILE.h]} dy={-18} value="the batch" tone="pink" />}
      {pile && feeds.map((f, i) => <IsoWire key={i} {...f} tone={feed ? 'blue' : undefined} dim={!feed} arrow={feed ? 'end' : 'none'} />)}
      {gpus.map((g, i) => (
        <IsoGpu key={i} {...g} size={size} tone={tinted ? GPU_TONES[i % 4] : 'green'} busy={i === active || (active < 0 && playing && (feed || ring))} />
      ))}
      {rings.map((r, i) => (
        <IsoWire key={i} {...r} tone={ring ? 'pink' : undefined} dim={!ring} arrow="both" />
      ))}
      {pile && feed && feeds.map((f, i) => <Packets key={i} {...f} tone="blue" shape="square" count={2} size={4} playing={playing} stepKey={stepKey} duration={1600} />)}
      {ring && rings.map((r, i) => <Packets key={i} {...r} tone="pink" count={2} size={4} playing={playing} stepKey={stepKey} duration={1400} />)}
      {gpus.map((g, i) => (
        <IsoBadge key={`n${i}`} at={[g.x + card.w, g.y + card.d, 0]} dy={22} value={badge?.(i) ?? `GPU ${i}`} />
      ))}
      {gauge &&
        gpus.map((g, i) => {
          const gg = gauge(i)
          return gg && <IsoGauge key={i} at={top(g)} dy={-8} value={gg.value} text={gg.text} tone={gg.tone} />
        })}
      {centre && shown > 1 && <IsoBadge at={[COLX / 2 + card.w / 2, BUS, card.h + 0.6]} value={centre} tone="pink" size={13} />}
      {note && (noteInside ? <IsoBadge at={[mid[0], 0, card.h + 2.4]} dy={-14} value={note} tone="pink" /> : <IsoBadge at={[PILE.x, PILE.y + PILE.r, 0]} dy={30} value={note} tone="pink" />)}
    </FitStage>
  )
}

function Problem({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const one = epoch(1, 10)
  const [epochs, setEpochs] = useState(100)
  return (
    <div className="tr-scene">
      <Farm n={1} feed badge={() => `${fmtTime(one.hours)} per epoch`} gauge={() => ({ value: epochs / 200, text: `${epochs} epochs`, tone: 'amber' })} note={`${epochs} epochs = ${fmtTime(one.hours * epochs)}`} playing={playing} stepKey={stepKey} height={320} label={`One GPU works through ${DATA_HOURS} hours of audio: ${fmtTime(one.hours)} per epoch, ${fmtTime(one.hours * epochs)} for ${epochs} epochs.`} />
      <Controls>
        <Slider label="Epochs" min={10} max={200} step={10} value={epochs} onChange={setEpochs} />
      </Controls>
      <p className="kit-hint">
        {DATA_HOURS} h of audio, like LibriSpeech train-clean-100. Assumed, not measured: {formatNumber(THROUGHPUT)} hours of audio per GPU-hour for a small model on an RTX 4090.
      </p>
    </div>
  )
}

const narrowQuery = typeof window !== 'undefined' ? window.matchMedia('(max-width: 860px)') : null
const subscribeNarrow = (on: () => void) => {
  narrowQuery?.addEventListener('change', on)
  return () => narrowQuery?.removeEventListener('change', on)
}

function Copies({ split, stepIndex, playing }: { split: boolean; stepIndex: number; playing: boolean }) {
  // On a phone the four GPUs sit close together, so their pills drop the clip numbers.
  const narrow = useSyncExternalStore(subscribeNarrow, () => narrowQuery?.matches ?? false)
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 4000, loop: true })
  const active = reduced ? -1 : Math.floor(t * 4)
  return (
    <Farm n={4} feed={split} active={active} badge={i => (narrow ? `GPU ${i}` : split ? `GPU ${i} · ${2 * i + 1}–${2 * i + 2}` : `GPU ${i} · copy`)} gauge={() => (split ? { value: 0.25, text: '2 clips', tone: 'blue' } : { value: 1, text: 'same weights', tone: 'green' })} note={split ? '8 clips, 2 per GPU' : `${formatParams(PARAMS)} weights each`} tinted playing={playing} stepKey={stepIndex} height={900} label={split ? 'The batch pile sends two clips to each of four GPUs.' : 'Four GPUs in a row, each holding the same copy of the model.'} />
  )
}

function Grads({ average, seed, onNew, stepIndex, playing }: { average: boolean; seed: number; onNew?: () => void; stepIndex: number; playing: boolean }) {
  const { xs, ys } = useToyData(seed)
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000 })
  const shards = [0, 1, 2, 3].map(g => gradient(xs.slice(g * 4, g * 4 + 4), ys.slice(g * 4, g * 4 + 4)))
  const mean: [number, number] = [shards.reduce((s, g) => s + g[0], 0) / 4, shards.reduce((s, g) => s + g[1], 0) / 4]
  const full = gradient(xs, ys)
  const k = reduced || !average ? 1 : Math.min(1, t * 1.6)
  const fmt = (g: [number, number]) => `${g[0].toFixed(2)}, ${g[1].toFixed(2)}`
  return (
    <div className="tr-scene">
      <div className="mg-grads">
        <Farm n={4} ring={average} tinted pile={false} noteInside note={average ? `all: ${fmt(mean)}` : '4 gradients'} centre={average ? 'all-reduce' : undefined} gauge={i => ({ value: Math.min(1, Math.abs(shards[i][0]) / 12), text: `w ${shards[i][0].toFixed(2)}`, tone: GPU_TONES[i] })} badge={i => `GPU ${i}`} playing={playing} stepKey={stepIndex} width={400} height={420} label={average ? 'The four GPUs swap gradients around the ring and all end with the same average.' : 'Each GPU holds a different gradient from its own four points.'} />
        <div className="mg-side">
          <GradChart shards={shards} mean={mean} full={full} average={average} k={k} />
          {onNew && (
            <button type="button" className="kit-btn" onClick={onNew}>
              New points
            </button>
          )}
        <table className="mg-table">
          <thead>
            <tr>
              <th>Gradient</th>
              <th>slope w</th>
              <th>offset b</th>
            </tr>
          </thead>
          <tbody>
            {shards.map((g, i) => (
              <tr key={i}>
                <td>
                  <span className={`mg-swatch ${toneClass(GPU_TONES[i])}`} /> GPU {i}, 4 points
                </td>
                <td className="tabular">{g[0].toFixed(3)}</td>
                <td className="tabular">{g[1].toFixed(3)}</td>
              </tr>
            ))}
            {average && (
              <>
                <tr className="is-on">
                  <td>Average of the 4</td>
                  <td className="tabular">{mean[0].toFixed(3)}</td>
                  <td className="tabular">{mean[1].toFixed(3)}</td>
                </tr>
                <tr>
                  <td>All 16 points on one GPU</td>
                  <td className="tabular">{full[0].toFixed(3)}</td>
                  <td className="tabular">{full[1].toFixed(3)}</td>
                </tr>
              </>
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  )
}

/** Each GPU's gradient as an arrow in its tone from the same origin; with `average`, they swing to their mean by `k`. */
function GradChart({ shards, mean, full, average, k }: { shards: [number, number][]; mean: [number, number]; full: [number, number]; average: boolean; k: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const f = readable(11, useSvgScale(ref))
  const biggest = Math.max(...shards.flat().map(Math.abs))
  const arrow = (g: [number, number]) => [(g[0] / biggest) * 130, (-g[1] / biggest) * 130]
  return (
    <svg ref={ref} viewBox="-150 -40 180 190" className="mg-chart" role="img" aria-label="Gradient arrows from each GPU and their average.">
      <line x1={-150} y1={0} x2={30} y2={0} className="mg-gridline" />
      <line x1={0} y1={-40} x2={0} y2={150} className="mg-gridline" />
      <text x={-146} y={-6} className="mg-tick" style={{ fontSize: f }}>
        ← slope w
      </text>
      <text x={6} y={146} className="mg-tick" style={{ fontSize: f }}>
        ↓ offset b
      </text>
      {shards.map((g, i) => {
        const [ax, ay] = arrow(g)
        const [mx, my] = arrow(mean)
        const x = ax + (mx - ax) * (average ? k : 0)
        const y = ay + (my - ay) * (average ? k : 0)
        return (
          <g key={i} className={toneClass(GPU_TONES[i])}>
            <line x1={0} y1={0} x2={x} y2={y} className="mg-arrow" />
            <circle cx={x} cy={y} r={6} className="mg-head" />
          </g>
        )
      })}
      {average && <circle cx={arrow(full)[0]} cy={arrow(full)[1]} r={9} className="mg-target" />}
    </svg>
  )
}

const COUNTS = [1, 2, 4, 8, 16, 32, 64, 128]

function Try({ gpus, setGpus, link, setLink, playing, stepKey }: { gpus: number; setGpus: (n: number) => void; link: number; setLink: (n: number) => void; playing: boolean; stepKey: unknown }) {
  const real = COUNTS.map(c => [c, epoch(c, link).hours * 60] as [number, number])
  const ideal = COUNTS.map(c => [c, epoch(c, link).compute * 60] as [number, number])
  const e = epoch(gpus, link)
  const share = e.hours ? e.comm / e.hours : 0
  return (
    <div className="tr-scene">
      <div className="mg-grads">
      <Farm n={gpus} feed ring={gpus > 1} centre={gpus > 1 ? 'all-reduce' : undefined} gauge={() => ({ value: Math.max(share, 0.04), text: `${Math.round(share * 100)}% swap`, tone: 'pink' })} note={`${gpus} GPU${gpus > 1 ? 's' : ''} · ${Math.round(share * 100)}% swapping`} playing={playing} stepKey={stepKey} width={400} height={400} label={`${gpus} GPUs; ${Math.round(share * 100)} percent of each epoch goes to averaging gradients.`} />
      <Figure label={`Time per epoch · sfs small (${formatParams(PARAMS)}) · ${DATA_HOURS} h of audio · both axes logarithmic`}>
        <LinePlot
          frame
          width={380}
          height={190}
          series={[
            { id: 'ideal', points: ideal, tone: 'mute', dash: '6 4' },
            { id: 'real', points: real, tone: 'accent' },
          ]}
          xLabel="GPUs"
          yLabel="minutes per epoch"
          x={[1, 128]}
          y={[0.01, 10]}
          logX
          logY
          xTicks={COUNTS.map(c => ({ value: c, label: String(c) }))}
          yTicks={[0.01, 0.1, 1, 10].map(v => ({ value: v, label: String(v) }))}
          markers={[{ x: gpus, label: `${gpus} GPUs` }]}
          label="Minutes per epoch against number of GPUs."
        />
        <Legend items={[{ label: 'Compute only', tone: 'mute', dashed: true }, { label: 'With gradient averaging', tone: 'accent' }]} />
      </Figure>
      </div>
      <div className="tr-tight">
        <Controls>
          <Slider label="GPUs" min={0} max={COUNTS.length - 1} value={COUNTS.indexOf(gpus)} onChange={i => setGpus(COUNTS[i])} format={i => String(COUNTS[i])} />
          <Slider label="Link speed, assumed" min={1} max={100} value={link} onChange={setLink} unit="GB/s" />
        </Controls>
      </div>
    </div>
  )
}

function Case() {
  // 128 A100s as 8 pods of 4 x 4 in a 3 x 3 floor plan, rows running left to right on screen; the ninth slot holds the 4 of stage 2.
  const at = (c: number, r: number): [number, number] => [c * 0.62 + r * 0.62, -c * 0.62 + r * 0.62]
  const boxes: ReactNode[] = []
  const POD = 4.6
  for (let pr = 0; pr < 3; pr++)
    for (let pc = 2; pc >= 0; pc--) {
      if (pr === 2 && pc === 2) continue
      for (let j = 0; j < 4; j++)
        for (let i = 3; i >= 0; i--) {
          const [x, y] = at(pc * POD + i, pr * POD + j)
          boxes.push(<IsoBox key={`${pr}-${pc}-${j}-${i}`} x={x} y={y} w={0.5} d={0.5} h={0.4} tone="pink" round={1.5} shadow={false} edge={false} />)
        }
    }
  const two = (i: number) => at(2 * POD + 1 + (i % 2), 2 * POD + 1 + Math.floor(i / 2))
  const far = 3 * POD
  return (
    <div className="tr-scene">
      <Figure label="Parakeet v3, stage 1 · 128 A100 GPUs, one pink box each">
        <FitStage bounds={[[...at(0, 0), 1.4], [...at(0, far), 0], [...at(far, 0), 0.8], [...at(far, far), 0]]} width={640} height={340} unit={16} label="128 pink boxes in 8 pods of 16, one per A100 GPU, and 4 green boxes for stage 2.">
          {boxes}
          {[0, 1, 2, 3].map(i => {
            const [x, y] = two(i)
            return <IsoBox key={i} x={x} y={y} w={0.5} d={0.5} h={0.4} tone="green" round={1.5} shadow={false} />
          })}
          <IsoBadge at={[...at(POD + 2, 0), 0.4]} dy={-16} value="stage 1 · 150 000 steps on 128" tone="pink" />
          <IsoBadge at={[...two(1), 0.4]} dy={-22} value="stage 2 · 5 000 steps on 4" tone="green" />
        </FitStage>
      </Figure>
      <p className="kit-hint">
        Wall-clock time: not published. Sources: <Cite bare to={['models:P1', 'models:P7']} />.
      </p>
    </div>
  )
}

function Code({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return <Farm n={4} feed ring badge={i => `rank ${i}`} note="torchrun · world size 4" noteInside tinted playing={playing} stepKey={stepKey} height={900} label="torchrun starts four processes, rank 0 to 3, one per GPU, linked in a ring." />
}

const RECAP = [
  { label: 'Copy', text: 'Every GPU holds the same model.' },
  { label: 'Split', text: 'Each gets its own slice of the batch.' },
  { label: 'Average', text: 'Gradients are averaged around the ring.' },
  { label: 'Step', text: 'Every copy takes the same step.' },
]

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 8000, loop: true })
  const phase = reduced ? 3 : Math.min(3, Math.floor(t * 4))
  return (
    <Farm n={4} feed={phase === 1} ring={phase === 2} badge={() => RECAP[phase].label.toLowerCase()} centre={phase === 2 ? 'all-reduce' : undefined} note={`${phase + 1} of 4 · ${RECAP[phase].text}`} tinted={phase < 2} playing={playing} stepKey={`${stepIndex}-${phase}`} height={900} label={`Data parallel training, phase ${phase + 1} of 4: ${RECAP[phase].text}`} />
  )
}
