import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, IsoArrow, IsoBlock, IsoLabel, IsoStage, Slider, formatNumber, seededRandom, useReducedMotion, usePlayhead, Legend, LinePlot, Verdicts } from '../../../ui'
import { MODEL_SIZES, conformerEncoderParams, formatParams } from '../../encoders/_shared/params'
import '../../encoders/_shared/figures.css'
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

const GPU_TONES = ['accent', 'data', 'ink', 'mute'] as const

export function MultiGpuStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [gpus, setGpus] = useState(8)
  const [link, setLink] = useState(10)
  const [points, setPoints] = useState(9)
  const n = scene === 'problem' ? 1 : scene === 'try' || scene === 'check-link' || scene === 'recap' ? gpus : 4
  const e = epoch(n, link)
  useEffect(() => setReadouts({ gpus: n, epoch: fmtTime(e.hours), cost: `$${e.cost.toFixed(2)}` }), [n, e.hours, e.cost, setReadouts])

  if (scene === 'problem') return <Problem />
  if (scene === 'copies' || scene === 'split' || scene === 'check-copies') return <Copies split={scene !== 'copies'} stepIndex={stepIndex} playing={playing} />
  // The myth leans on the four different arrows; the guess keeps the average hidden.
  if (scene === 'grads' || scene === 'myth' || scene === 'guess' || scene === 'average' || scene === 'check-average')
    return <Grads average={scene === 'average' || scene === 'check-average'} seed={points} onNew={scene === 'grads' || scene === 'average' ? () => setPoints(p => p + 1) : undefined} stepIndex={stepIndex} playing={playing} />
  if (scene === 'try' || scene === 'check-link') return <Try gpus={gpus} setGpus={setGpus} link={link} setLink={setLink} />
  if (scene === 'case') return <Case />
  if (scene === 'code') return <Code />
  return <Recap stepIndex={stepIndex} playing={playing} />
}

function Problem() {
  const one = epoch(1, 10)
  const [epochs, setEpochs] = useState(100)
  return (
    <div className="fx-scene">
      <Verdicts
        items={[
          { label: 'Data', text: `${DATA_HOURS} h of audio, like LibriSpeech train-clean-100` },
          { label: 'One epoch on one GPU', text: <span className="fx-big">{fmtTime(one.hours)}</span> },
          { label: `${epochs} epochs`, text: <span className="fx-big is-accent">{fmtTime(one.hours * epochs)}</span> },
        ]}
      />
      <Controls>
        <Slider label="Epochs" min={10} max={200} step={10} value={epochs} onChange={setEpochs} />
      </Controls>
      <p className="kit-hint">
        The course’s assumption, not yet measured: a small model on an RTX 4090 gets through 500 to 2 000 hours of audio per GPU-hour. We use {formatNumber(THROUGHPUT)}. A model the size of Parakeet, on hundreds of thousands of hours, would take far longer.
      </p>
    </div>
  )
}

function GpuRow({ n, active, label, sub }: { n: number; active: (i: number) => boolean; label: (i: number) => string; sub?: (i: number) => string }) {
  const GAP = 3.4
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <IsoBlock key={i} x={i * GAP} y={-i * GAP} w={2.6} d={2.6} h={1.2} label={label(i)} sublabel={sub?.(i)} active={active(i)} tone={i === 0 ? 'accent' : 'paper'} />
      ))}
    </>
  )
}

function Copies({ split, stepIndex, playing }: { split: boolean; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 4000, loop: true })
  const active = reduced ? -1 : Math.floor(t * 4)
  return (
    <div className="fx-scene">
      <Figure label={split ? 'A batch of 8 clips, split 2 per GPU' : '4 GPUs, each with a full copy of the model'} caption={split ? 'Every GPU runs the same model on different clips.' : 'The copies start identical: same weights, same optimiser state.'}>
        <IsoStage width={680} height={220} unit={22} origin={[70, 120]} label="Four GPUs in a row, each holding a copy of the model.">
          {split &&
            Array.from({ length: 4 }, (_, i) => (
              <IsoArrow key={i} from={[i * 3.4 + 1.3, -i * 3.4 + 1.3, 4.2]} to={[i * 3.4 + 1.3, -i * 3.4 + 1.3, 1.6]} active={i === active} label={`clips ${2 * i + 1} and ${2 * i + 2}`} />
            ))}
          <GpuRow n={4} active={i => i === active} label={i => `GPU ${i}`} sub={() => (split ? 'model + 2 clips' : 'model copy')} />
          {!split && <IsoLabel at={[6, -6, 3.2]}>{`${formatParams(PARAMS)} weights on each`}</IsoLabel>}
        </IsoStage>
      </Figure>
      {split && <p className="kit-hint">Each GPU process is given its own slice of the data. In sfs each one takes every 4th batch, starting at its own number, called its rank.</p>}
    </div>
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
  const biggest = Math.max(...shards.flat().map(Math.abs))
  const arrow = (g: [number, number]) => [(g[0] / biggest) * 130, (-g[1] / biggest) * 130]
  return (
    <div className="fx-scene">
      <div className="mg-grads">
        <svg viewBox="-150 -40 180 190" className="fx-chart" role="img" aria-label="Gradient arrows from each GPU and their average.">
          <line x1={-150} y1={0} x2={30} y2={0} className="fx-gridline" />
          <line x1={0} y1={-40} x2={0} y2={150} className="fx-gridline" />
          <text x={-146} y={-6} className="fx-tick">← slope w</text>
          <text x={6} y={144} className="fx-tick">↓ offset b</text>
          {shards.map((g, i) => {
            const [ax, ay] = arrow(g)
            const [mx, my] = arrow(mean)
            const x = ax + (mx - ax) * (average ? k : 0)
            const y = ay + (my - ay) * (average ? k : 0)
            return <line key={i} x1={0} y1={0} x2={x} y2={y} className={`mg-arrow tone-${GPU_TONES[i]}`} />
          })}
          {average && <circle cx={arrow(full)[0]} cy={arrow(full)[1]} r={6} className="mg-target" />}
        </svg>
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
                  <span className={`fx-swatch tone-${GPU_TONES[i]}`} /> GPU {i}, 4 points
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
      <Controls>
        {onNew && (
          <button type="button" className="kit-btn" onClick={onNew}>
            New points
          </button>
        )}
        <span className="kit-hint">
          {average
            ? 'The arrows slide to their average, which falls on the circle: the gradient of the whole batch.'
            : 'A toy model, y = w·x + b, fit to 16 points. Each GPU sees 4 of them, so each computes a different gradient.'}
        </span>
      </Controls>
    </div>
  )
}

function Try({ gpus, setGpus, link, setLink }: { gpus: number; setGpus: (n: number) => void; link: number; setLink: (n: number) => void }) {
  const counts = [1, 2, 4, 8, 16, 32, 64, 128]
  const real = counts.map(c => [c, epoch(c, link).hours * 60] as [number, number])
  const ideal = counts.map(c => [c, epoch(c, link).compute * 60] as [number, number])
  const e = epoch(gpus, link)
  return (
    <div className="fx-scene">
      <Figure label={`Time per epoch · sfs small (${formatParams(PARAMS)}) · ${DATA_HOURS} h of audio · ${BATCH_SECONDS} s per GPU per step · both axes logarithmic`}>
        <LinePlot
          frame
          width={640}
          height={220}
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
          xTicks={counts.map(c => ({ value: c, label: String(c) }))}
          yTicks={[0.01, 0.1, 1, 10].map(v => ({ value: v, label: v >= 1 ? `${v}` : String(v) }))}
          markers={[{ x: gpus, label: `${gpus} GPUs` }]}
          label="Minutes per epoch against number of GPUs."
        />
        <Legend items={[{ label: 'Compute only', tone: 'mute', dashed: true }, { label: 'With gradient averaging', tone: 'accent' }]} />
      </Figure>
      <Controls>
        <Slider label="GPUs" min={0} max={counts.length - 1} value={counts.indexOf(gpus)} onChange={i => setGpus(counts[i])} format={i => String(counts[i])} />
        <Slider label="Link speed, assumed" min={1} max={100} value={link} onChange={setLink} unit="GB/s" />
        <span className="kit-hint tabular">
          Averaging takes {Math.round((e.comm / e.hours) * 100)}% of the time. Cost at ${PRICE}/GPU-hour.
        </span>
      </Controls>
    </div>
  )
}

function Case() {
  return (
    <div className="fx-scene">
      <Figure label="Parakeet v3, stage 1 · 128 A100 GPUs">
        <div className="mg-grid" aria-label="128 small squares, one per GPU.">
          {Array.from({ length: 128 }, (_, i) => (
            <span key={i} className="mg-cell" />
          ))}
        </div>
      </Figure>
      <Verdicts
        items={[
          { label: 'Stage 1', text: '150 000 steps on 128 A100 GPUs' },
          { label: 'Stage 2', text: '5 000 steps on 4 A100s' },
          { label: 'Wall-clock time', text: 'Not published' },
        ]}
      />
      <p className="kit-hint">Sources: <Cite bare to={['models:P1', 'models:P7']} />.</p>
    </div>
  )
}

function Code() {
  return (
    <div className="fx-scene">
      <Figure label="One command, one process per GPU">
        <IsoStage width={680} height={200} unit={20} origin={[90, 110]} label="torchrun starts four processes, one per GPU, which talk to each other.">
          {[0, 1, 2].map(i => (
            <IsoArrow key={i} from={[i * 3.4 + 2.6, -i * 3.4 + 0.4, 0.6]} to={[(i + 1) * 3.4 + 0.3, -(i + 1) * 3.4 + 2.2, 0.6]} active />
          ))}
          <GpuRow n={4} active={() => false} label={i => `rank ${i}`} sub={i => `GPU ${i}`} />
        </IsoStage>
      </Figure>
      <p className="kit-hint">torchrun sets RANK and WORLD_SIZE for each process. sfs reads them, splits the batches and wraps the model in DistributedDataParallel.</p>
    </div>
  )
}

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 8000, loop: true })
  const phase = reduced ? -1 : Math.floor(t * 4)
  const steps = [
    { label: 'Copy', text: 'Every GPU holds the same model.' },
    { label: 'Split', text: 'Each gets its own slice of the batch.' },
    { label: 'Average', text: 'Gradients are averaged across GPUs.' },
    { label: 'Step', text: 'Every copy takes the same step and stays identical.' },
  ]
  return (
    <div className="fx-scene">
      <Figure label="Data parallel training, one step">
        <IsoStage width={680} height={200} unit={20} origin={[90, 110]} label="Four GPUs exchanging gradients in a ring.">
          {[0, 1, 2].map(i => (
            <IsoArrow key={i} from={[i * 3.4 + 2.6, -i * 3.4 + 0.4, 0.6]} to={[(i + 1) * 3.4 + 0.3, -(i + 1) * 3.4 + 2.2, 0.6]} active={phase === 2} />
          ))}
          <GpuRow n={4} active={() => phase === 0 || phase === 3} label={i => `GPU ${i}`} sub={() => steps[Math.max(0, phase)].label.toLowerCase()} />
        </IsoStage>
      </Figure>
      <ol className="fx-steps">
        {steps.map((s, i) => (
          <li key={s.label} className={i === phase ? 'is-active' : ''}>
            <span className="label">{s.label}</span> {s.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
