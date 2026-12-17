import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Slider, usePlayhead, useReducedMotion, Lattice, type GridPoint } from '../../../ui'
import { greedyPath, pathOf, tdtPath, type ToyTransducer } from '../_shared/transducer'
import '../../learning/_shared/learning.css'
import { TransducerMachine } from '../_shared/machines'
import '../_shared/alignment.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'duration', 'predict', 'walk', 'check-skip', 'tryJump', 'zero', 'training', 'check-blank-moves', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

type Pace = 'fast' | 'normal' | 'pauses'
const MODELS: Record<Pace, ToyTransducer> = {
  fast: { T: 14, tokens: ['the', 'cat', 'sat'], due: [1, 5, 9] },
  normal: { T: 24, tokens: ['the', 'cat', 'sat'], due: [3, 10, 18] },
  pauses: { T: 32, tokens: ['the', 'cat', 'sat'], due: [4, 16, 27] },
}
const NORMAL = MODELS.normal
const CELL = 24
const DURATIONS = [0, 1, 2, 3, 4]

function counts(m: ToyTransducer, maxDuration: number) {
  const rnnt = greedyPath(m).steps
  const tdt = tdtPath(m, maxDuration).length
  return { rnnt, tdt, ratio: rnnt / tdt }
}

export function TdtStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  useEffect(() => {
    const c = counts(NORMAL, 4)
    if (scene === 'problem' || scene === 'predict') setReadouts({ rnnt: c.rnnt, tdt: '—', saved: '—', max: '—' })
    else if (scene === 'duration' || scene === 'training' || scene === 'case' || scene === 'recap') setReadouts({ rnnt: c.rnnt, tdt: c.tdt, saved: `${c.ratio.toFixed(1)}×`, max: 4 })
  }, [scene, setReadouts])

  if (scene === 'problem' || scene === 'predict') return <Problem playing={playing} stepKey={stepIndex} />
  if (scene === 'duration') return <Duration />
  if (scene === 'walk' || scene === 'check-skip') return <Walk stepIndex={stepIndex} playing={playing} />
  if (scene === 'tryJump') return <TryJump />
  if (scene === 'zero' || scene === 'check-blank-moves') return <Zero />
  if (scene === 'training') return <Training />
  if (scene === 'case') return <Case />
  return <Recap />
}

function Problem({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const g = greedyPath(NORMAL)
  const blanks = g.path.slice(1).filter((p, k) => p.u === g.path[k].u).length
  return (
    <div className="ln-scene">
      <Figure label={`RNN-T on ${NORMAL.T} frames · ${g.steps} steps, ${blanks} of them blank`}>
        <Lattice T={NORMAL.T} tokens={NORMAL.tokens} path={g.path} cell={CELL} label="An RNN-T greedy path across 24 frames, mostly made of blank steps to the right." />
      </Figure>
      <ul className="al-bars">
        <li className="is-pick">
          <span>write steps</span>
          <span className="bar" style={{ width: `${(NORMAL.tokens.length / g.steps) * 100}%` }} />
          <span className="num">{NORMAL.tokens.length}</span>
        </li>
        <li>
          <span>blank steps</span>
          <span className="bar" style={{ width: `${(blanks / g.steps) * 100}%` }} />
          <span className="num">{blanks}</span>
        </li>
      </ul>
      <TransducerMachine frame={5} frames={NORMAL.T} tokens={NORMAL.tokens} written={1} choice="blank → 1 frame" playing={playing} stepKey={stepKey} height={110} label="The RNN-T machine at frame 5: the joint network runs once just to say blank and move one frame." />
    </div>
  )
}

/** The toy duration head at the start: the first word is due at frame 4, so "skip 3" is the best blank. */
const START_DURATION = [0, 0.06, 0.12, 0.7, 0.12]

function Duration() {
  const [pick, setPick] = useState(3)
  const moves: [GridPoint, GridPoint][] = DURATIONS.slice(1).map(d => [{ t: 0, u: 0 }, { t: d, u: 0 }])
  return (
    <div className="ln-scene">
      <div className="ln-row ln-row-wide">
        <Figure label="At the start, the joint network outputs two things">
          <p className="kit-control-label">What to write</p>
          <ul className="al-bars">
            <li className="is-pick">
              <span>blank</span>
              <span className="bar" style={{ width: '90%' }} />
              <span className="num">90%</span>
            </li>
            <li>
              <span>"the"</span>
              <span className="bar" style={{ width: '7%' }} />
              <span className="num">7%</span>
            </li>
          </ul>
          <p className="kit-control-label">How many frames to skip</p>
          <ul className="al-bars">
            {START_DURATION.map((p, d) => (
              <li key={d} className={d === pick ? 'is-pick' : ''}>
                <span>{d} frame{d === 1 ? '' : 's'}</span>
                <span className="bar" style={{ width: `${p * 100}%` }} />
                <span className="num">{Math.round(p * 100)}%</span>
              </li>
            ))}
          </ul>
        </Figure>
        <Figure label={`Jump ${pick} frame${pick === 1 ? '' : 's'} in one step`} caption="Dashed lines are the jumps the joint could choose. A blank must move at least one frame.">
          <Lattice T={10} tokens={['the']} path={[{ t: 0, u: 0 }, { t: pick, u: 0 }]} options={moves} cell={30} label="The first row of the grid, with possible jumps of one to four frames from the start." />
        </Figure>
      </div>
      <Controls>
        <Slider label="Duration" min={1} max={4} value={pick} onChange={setPick} />
      </Controls>
    </div>
  )
}

function Walk({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const setReadouts = useReadouts()
  const reduced = useReducedMotion()
  const moves = useMemo(() => tdtPath(NORMAL, 4), [])
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 6000 }))
  const k = reduced ? moves.length : Math.min(moves.length, Math.floor(t * (moves.length + 1.5)))
  const path = pathOf(moves).slice(0, k + 1)
  const c = counts(NORMAL, 4)
  useEffect(() => setReadouts({ rnnt: c.rnnt, tdt: k, saved: k === moves.length ? `${c.ratio.toFixed(1)}×` : '—', max: 4 }), [k, moves.length, c.rnnt, c.ratio, setReadouts])
  const last = moves[k - 1]
  return (
    <div className="ln-scene">
      <Figure label={`TDT · step ${k} of ${moves.length}`} caption={last ? (last.token ? `Wrote "${last.token}" and skipped ${last.duration} frame${last.duration === 1 ? '' : 's'}.` : `Blank, skipped ${last.duration} frame${last.duration === 1 ? '' : 's'}.`) : 'Start.'}>
        <Lattice T={NORMAL.T} tokens={NORMAL.tokens} path={path} current={path[path.length - 1]} cell={CELL} label="A TDT path that jumps several frames at a time." />
      </Figure>
      <TransducerMachine
        frame={Math.min(path[path.length - 1].t + 1, NORMAL.T)}
        frames={NORMAL.T}
        tokens={NORMAL.tokens}
        written={path[path.length - 1].u}
        choice={last ? (last.token ? `write "${last.token}"` : 'blank') : 'start'}
        skip={last ? `skip ${last.duration}` : undefined}
        playing={playing}
        stepKey={stepIndex}
        height={150}
        label={`The TDT machine: the joint network outputs ${last ? (last.token ? `"${last.token}"` : 'a blank') : 'nothing yet'} and a skip of ${last ? last.duration : 0} frames.`}
      />
    </div>
  )
}

function TryJump() {
  const setReadouts = useReadouts()
  const [maxD, setMaxD] = useState(4)
  const [pace, setPace] = useState<Pace>('normal')
  const m = MODELS[pace]
  const moves = useMemo(() => tdtPath(m, maxD), [m, maxD])
  const c = counts(m, maxD)
  useEffect(() => setReadouts({ rnnt: c.rnnt, tdt: c.tdt, saved: `${c.ratio.toFixed(1)}×`, max: maxD }), [c.rnnt, c.tdt, c.ratio, maxD, setReadouts])
  return (
    <div className="ln-scene">
      <Figure label={`TDT with skips up to ${maxD} · ${c.tdt} steps`}>
        <Lattice T={m.T} tokens={m.tokens} path={pathOf(moves)} cell={CELL} label={`A TDT path with maximum skip ${maxD}.`} />
      </Figure>
      <ul className="al-bars">
        <li>
          <span>RNN-T</span>
          <span className="bar" style={{ width: '100%' }} />
          <span className="num">{c.rnnt}</span>
        </li>
        <li className="is-pick">
          <span>TDT</span>
          <span className="bar" style={{ width: `${(c.tdt / c.rnnt) * 100}%` }} />
          <span className="num">{c.tdt}</span>
        </li>
      </ul>
      <Controls>
        <Slider label="Longest skip" min={1} max={4} value={maxD} onChange={setMaxD} format={v => `${v} frame${v === 1 ? '' : 's'}`} />
        <Segmented
          label="Speech"
          value={pace}
          onChange={setPace}
          options={[
            { value: 'fast', label: 'Fast' },
            { value: 'normal', label: 'Normal' },
            { value: 'pauses', label: 'With pauses' },
          ]}
        />
      </Controls>
    </div>
  )
}

const ZERO: ToyTransducer = { T: 8, tokens: ['c', 'a', 't'], due: [2, 2, 5] }

function Zero() {
  const setReadouts = useReadouts()
  const moves = tdtPath(ZERO, 4)
  useEffect(() => setReadouts({ rnnt: greedyPath(ZERO).steps, tdt: moves.length, saved: `${(greedyPath(ZERO).steps / moves.length).toFixed(1)}×`, max: 4 }), [moves.length, setReadouts])
  return (
    <div className="ln-scene">
      <div className="ln-row ln-row-wide">
        <Figure label="Skip 0: two tokens on one frame" caption='"c" is written with skip 0, so the decoder stays on frame 3 and writes "a" there too.'>
          <Lattice T={ZERO.T} tokens={ZERO.tokens} path={pathOf(moves)} cell={28} label="A TDT path where two tokens are written on the same frame." />
        </Figure>
        <table className="al-table">
          <thead>
            <tr>
              <th>step</th>
              <th>output</th>
              <th className="num">skip</th>
            </tr>
          </thead>
          <tbody>
            {moves.map((m, i) => (
              <tr key={i} className={m.token && m.duration === 0 ? 'is-best' : ''}>
                <td>{i + 1}</td>
                <td>{m.token ? `"${m.token}"` : 'blank'}</td>
                <td className="num">{m.duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Training() {
  const from = { t: 3, u: 0 }
  const options: [GridPoint, GridPoint][] = [...DURATIONS.map(d => [from, { t: 3 + d, u: 1 }] as [GridPoint, GridPoint]), ...DURATIONS.slice(1).map(d => [from, { t: 3 + d, u: 0 }] as [GridPoint, GridPoint])]
  return (
    <div className="ln-scene">
      <Figure label="From one point, nine possible moves" caption='Write "the" and skip 0 to 4, or a blank that skips 1 to 4.'>
        <Lattice T={12} tokens={['the', 'cat']} options={options} current={from} path={[from]} cell={25} label="One point on the grid with dashed lines to every point it can jump to." />
      </Figure>
      <pre className="ln-eq">{'P(move) = P(token or blank) × P(skip)\nloss    = −log( sum over every path of the product of its moves )'}</pre>
    </div>
  )
}

function Case() {
  return (
    <div className="ln-scene">
      <ul className="ln-cards">
        <li>
          <span className="label">Up to 2.82× faster</span>The TDT paper reports up to 2.82× faster inference than a standard transducer, at similar or better accuracy.
        </li>
        <li>
          <span className="label">Parakeet</span>parakeet-tdt-0.6b-v3 is a FastConformer encoder with a TDT decoder: 600M parameters, 25 European languages.
        </li>
        <li>
          <span className="label">Two savings</span>FastConformer cuts the frames 8×. TDT then skips most of the frames that remain.
        </li>
      </ul>
      <p className="kit-hint">Sources: the TDT paper and the Parakeet model card, <Cite bare to={['models:P5', 'models:P1']} />.</p>
      <Figure label="This lesson's toy, normal speech, skips up to 4">
        <Lattice T={NORMAL.T} tokens={NORMAL.tokens} path={pathOf(tdtPath(NORMAL, 4))} cell={15} labelMoves={false} label="The TDT path on the toy example." />
      </Figure>
    </div>
  )
}

function Recap() {
  const c = counts(NORMAL, 4)
  return (
    <div className="ln-scene">
      <ol className="ln-cards">
        <li><span className="label">Same grid</span>Frames across, tokens up, as in RNN-T.</li>
        <li><span className="label">Two outputs</span>A token, and frames to skip.</li>
        <li><span className="label">Skip 0</span>Two tokens on one frame.</li>
        <li><span className="label">Fewer steps</span>{`Here ${c.rnnt} steps became ${c.tdt}.`}</li>
      </ol>
      <div className="ln-row">
        <Figure label={`RNN-T · ${c.rnnt} steps`}>
          <Lattice T={NORMAL.T} tokens={NORMAL.tokens} path={greedyPath(NORMAL).path} cell={16} labelMoves={false} label="The RNN-T path." />
        </Figure>
        <Figure label={`TDT · ${c.tdt} steps`}>
          <Lattice T={NORMAL.T} tokens={NORMAL.tokens} path={pathOf(tdtPath(NORMAL, 4))} cell={16} labelMoves={false} label="The TDT path." />
        </Figure>
      </div>
    </div>
  )
}
