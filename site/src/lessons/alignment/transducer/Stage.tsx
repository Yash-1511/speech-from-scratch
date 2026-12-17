import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, FrameStrip, IsoArrow, IsoBlock, IsoLabel, IsoStage, Slider, Toggle, TokenRow, usePlayhead, useReducedMotion, Lattice, type GridPoint } from '../../../ui'
import { greedyPath, jointAt, transducerAlpha, type ToyTransducer } from '../_shared/transducer'
import '../../learning/_shared/learning.css'
import '../_shared/alignment.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'parts', 'grid', 'tryWalk', 'check-moves', 'predict', 'greedy', 'myth', 'stream', 'check-stream', 'sum', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

const MODEL: ToyTransducer = { T: 8, tokens: ['c', 'a', 't'], due: [1, 3, 5] }
const pctText = (v: number) => (v >= 0.01 ? `${(v * 100).toFixed(1)}%` : `${(v * 100).toFixed(3)}%`)

export function TransducerStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const greedy = useMemo(() => greedyPath(MODEL), [])

  useEffect(() => {
    if (scene === 'problem' || scene === 'parts') setReadouts({ frame: '—', written: '—', steps: '—', prob: '—' })
    if (scene === 'predict') setReadouts({ frame: MODEL.T, written: '—', steps: '—', prob: '—' })
    if (scene === 'grid' || scene === 'check-moves' || scene === 'myth' || scene === 'case' || scene === 'recap') setReadouts({ frame: MODEL.T, written: '"cat"', steps: greedy.steps, prob: pctText(Math.exp(greedy.logp)) })
  }, [scene, greedy, setReadouts])

  if (scene === 'problem') return <Problem />
  if (scene === 'parts') return <Parts />
  if (scene === 'grid' || scene === 'check-moves' || scene === 'myth') {
    return (
      <div className="ln-scene">
        <Figure label={`The grid · ${MODEL.T} frames × "cat"`} caption="Start at the bottom left. An arrow up writes the next token and stays on the frame. An arrow right is a blank: write nothing, go to the next frame.">
          <Lattice T={MODEL.T} tokens={MODEL.tokens} path={greedy.path} label="The transducer grid with one path from the bottom left to the end at the top right." />
        </Figure>
        <ul className="ln-cards">
          <li><span className="label">↑ Write</span>Output the next token. The prediction network now remembers it.</li>
          <li><span className="label">→ Blank</span>Nothing more on this frame. Move to the next one.</li>
          <li><span className="label">Finish</span>Every token written and every frame read.</li>
        </ul>
      </div>
    )
  }
  if (scene === 'tryWalk') return <Walk />
  if (scene === 'predict') {
    return (
      <div className="ln-scene">
        <Figure label={`${MODEL.T} frames × ${MODEL.tokens.length} tokens`} caption="Greedy decoding starts at the bottom left and takes one move at a time until it reaches the top right.">
          <Lattice T={MODEL.T} tokens={MODEL.tokens} path={[{ t: 0, u: 0 }]} current={{ t: 0, u: 0 }} label="The empty transducer grid, with the start point marked." />
        </Figure>
      </div>
    )
  }
  if (scene === 'greedy') return <Greedy stepIndex={stepIndex} playing={playing} />
  if (scene === 'sum') return <Sum />
  if (scene === 'stream' || scene === 'check-stream') return <Stream stepIndex={stepIndex} playing={playing} />
  if (scene === 'case') {
    return (
      <div className="ln-scene">
        <ul className="ln-cards">
          <li><span className="label">Parakeet RNN-T</span>NVIDIA offers transducer versions of Parakeet at 0.6B and 1.1B parameters, for English.</li>
          <li><span className="label">Nemotron streaming</span>nemotron-3.5-asr-streaming-0.6b pairs a streaming FastConformer encoder with an RNN-T decoder: 600M parameters.</li>
          <li><span className="label">Sources</span><Cite bare to={['models:P4', 'models:N1']} /></li>
        </ul>
        <Figure label="Every transducer decodes on this grid">
          <Lattice T={MODEL.T} tokens={MODEL.tokens} path={greedy.path} label="The greedy path on the transducer grid." />
        </Figure>
      </div>
    )
  }
  return <Recap />
}

function Problem() {
  const acoustic = { t: 0.4, d: 0.5, other: 0.1 }
  const memory = { t: 0.7, d: 0.05, other: 0.25 }
  const joint = { t: acoustic.t * memory.t, d: acoustic.d * memory.d }
  const z = joint.t + joint.d
  const [memoryOn, setMemoryOn] = useState(false)
  const rows = [
    { name: 'CTC: this frame alone', t: acoustic.t, d: acoustic.d },
    { name: 'Text so far: "the cat sa"', t: memory.t, d: memory.d },
    { name: 'Both together', t: joint.t / z, d: joint.d / z },
  ].slice(0, memoryOn ? 3 : 1)
  return (
    <div className="ln-scene">
      <Figure label='The last letter of "the cat sat"' caption="CTC scores each frame on its own. A transducer also asks: given what I wrote so far, what comes next?">
        <TokenRow tokens={['t', 'h', 'e', ' ', 'c', 'a', 't', ' ', 's', 'a', { text: '?', tone: 'accent' }]} label="The text so far, the cat sa, and a question mark for the next letter." />
        <table className="al-table">
          <thead>
            <tr>
              <th>what decides</th>
              <th className="num">"t"</th>
              <th className="num">"d"</th>
              <th>pick</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.name} className={r.name === 'Both together' ? 'is-best' : ''}>
                <td>{r.name}</td>
                <td className="num">{Math.round(r.t * 100)}%</td>
                <td className="num">{Math.round(r.d * 100)}%</td>
                <td>{r.t > r.d ? 't' : 'd'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Figure>
      <Controls>
        <Toggle label="Also use the text so far" checked={memoryOn} onChange={setMemoryOn} />
      </Controls>
      <p className="ln-verdict">In the last lesson an outside language model fixed "sad". A transducer has that memory built in.</p>
    </div>
  )
}

function Parts() {
  return (
    <div className="ln-scene">
      <Figure label="Three networks" caption="The encoder reads audio. The prediction network reads the tokens written so far. The joint network combines one of each and says: next token, or blank.">
        <IsoStage width={680} height={250} unit={22} origin={[70, 110]} grid={0} label="An encoder and a prediction network both feed a joint network, which outputs a token or a blank.">
          <IsoArrow from={[2.4, -1.2, 0.5]} to={[4.2, -3.0, 0.5]} />
          <IsoArrow from={[10.2, -9.0, 0.5]} to={[8.4, -7.2, 0.5]} />
          <IsoArrow from={[7.2, -7.8, 1.4]} to={[7.2, -7.8, 3.2]} active />
          <IsoBlock x={0} y={0} w={2.4} d={2.4} h={1} label="Encoder" sublabel="audio frame t" />
          <IsoBlock x={5.0} y={-5.0} w={2.4} d={2.4} h={1} label="Joint" sublabel="token or ∅" tone="accent" />
          <IsoBlock x={10.0} y={-10.0} w={2.4} d={2.4} h={1} label="Prediction" sublabel="tokens so far" />
          <IsoLabel at={[7.6, -8.4, 3.8]}>next token, or blank</IsoLabel>
        </IsoStage>
      </Figure>
      <ul className="ln-cards">
        <li><span className="label">Encoder</span>Turns audio into frames, like in CTC.</li>
        <li><span className="label">Prediction network</span>A small language model over the tokens already written.</li>
        <li><span className="label">Joint network</span>Mixes one frame with that memory into one choice.</li>
      </ul>
    </div>
  )
}

function Walk() {
  const setReadouts = useReadouts()
  const [path, setPath] = useState<GridPoint[]>([{ t: 0, u: 0 }])
  const here = path[path.length - 1]
  const U = MODEL.tokens.length
  const done = here.t >= MODEL.T
  const logp = useMemo(() => {
    let s = 0
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1]
      const j = jointAt(MODEL, a.t, a.u)
      s += Math.log(path[k].u > a.u ? j.emit : j.blank)
    }
    return s
  }, [path])
  const total = useMemo(() => transducerAlpha(MODEL).total, [])
  const written = MODEL.tokens.slice(0, here.u).join('')
  useEffect(() => setReadouts({ frame: Math.min(here.t + 1, MODEL.T), written: `"${written}"`, steps: path.length - 1, prob: pctText(Math.exp(logp)) }), [here, written, path.length, logp, setReadouts])
  const j = done ? null : jointAt(MODEL, here.t, here.u)
  const stuck = !done && here.t === MODEL.T - 1 && here.u < U
  const move = (emit: boolean) => setPath([...path, emit ? { t: here.t, u: here.u + 1 } : { t: here.t + 1, u: here.u }])
  return (
    <div className="ln-scene">
      <div className="ln-scene">
        <Figure label={done ? 'Finished' : `At frame ${here.t + 1}, written "${written}"`}>
          <Lattice T={MODEL.T} tokens={MODEL.tokens} path={path} current={here} label="Your path through the transducer grid." />
        </Figure>
        <Figure label="The joint network says, here">
          {j ? (
            <ul className="al-bars">
              {here.u < U && (
                <li className={j.emit > j.blank ? 'is-pick' : ''}>
                  <span>write "{MODEL.tokens[here.u]}"</span>
                  <span className="bar" style={{ width: `${j.emit * 100}%` }} />
                  <span className="num">{Math.round(j.emit * 100)}%</span>
                </li>
              )}
              <li className={j.blank >= j.emit ? 'is-pick' : ''}>
                <span>blank →</span>
                <span className="bar" style={{ width: `${j.blank * 100}%` }} />
                <span className="num">{Math.round(j.blank * 100)}%</span>
              </li>
              {j.wrong > 0 && (
                <li>
                  <span>another token</span>
                  <span className="bar" style={{ width: `${j.wrong * 100}%` }} />
                  <span className="num">{Math.round(j.wrong * 100)}%</span>
                </li>
              )}
            </ul>
          ) : (
            <p className="ln-verdict">
              {here.u === U ? `Your path has chance ${pctText(Math.exp(logp))}. All paths that write "cat" add up to ${pctText(total)}.` : 'The frames ran out before every token was written. This path does not spell "cat".'}
            </p>
          )}
          <div className="ln-buttons">
            <button type="button" className="kit-btn" onClick={() => move(true)} disabled={done || here.u >= U}>
              ↑ Write "{MODEL.tokens[Math.min(here.u, U - 1)]}"
            </button>
            <button type="button" className="kit-btn" onClick={() => move(false)} disabled={done || stuck}>
              → Blank, next frame
            </button>
            <button type="button" className="kit-btn" onClick={() => setPath(path.slice(0, -1))} disabled={path.length === 1}>
              Undo
            </button>
            <button type="button" className="kit-btn" onClick={() => setPath([{ t: 0, u: 0 }])}>
              Start over
            </button>
          </div>
          {stuck && <p className="kit-hint">Last frame: write the remaining tokens before moving on.</p>}
        </Figure>
      </div>
    </div>
  )
}

function Greedy({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const setReadouts = useReadouts()
  const reduced = useReducedMotion()
  const full = useMemo(() => greedyPath(MODEL), [])
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 7000 }))
  const k = reduced ? full.path.length - 1 : Math.min(full.path.length - 1, Math.floor(t * (full.path.length + 1)))
  const path = full.path.slice(0, k + 1)
  const here = path[path.length - 1]
  useEffect(() => setReadouts({ frame: Math.min(here.t + 1, MODEL.T), written: `"${MODEL.tokens.slice(0, here.u).join('')}"`, steps: k, prob: '—' }), [here, k, setReadouts])
  return (
    <div className="ln-scene">
      <Figure label={`Greedy decoding · step ${k} of ${full.steps}`} caption={`At every point, take the more likely move. ${MODEL.T} frames plus ${MODEL.tokens.length} tokens gives ${full.steps} steps.`}>
        <Lattice T={MODEL.T} tokens={MODEL.tokens} path={path} current={here} label="Greedy decoding walking the grid." />
      </Figure>
      <p className="ln-verdict">Every frame costs one blank step, even frames where nothing happens. Lesson 5 removes most of those.</p>
    </div>
  )
}

function Sum() {
  const setReadouts = useReadouts()
  const { alpha, total } = useMemo(() => transducerAlpha(MODEL), [])
  const values = alpha.map(row => row.map((v, t) => v / Math.max(...alpha.map(r => r[t]))))
  useEffect(() => setReadouts({ frame: MODEL.T, written: '"cat"', steps: '—', prob: pctText(total) }), [total, setReadouts])
  return (
    <div className="ln-scene">
      <Figure label={`Every path, added up · P("cat") = ${pctText(total)} · loss = ${(-Math.log(total)).toFixed(2)}`} caption="Each cell holds the chance of all ways to reach it: from the left by a blank, or from below by a token. Stronger colour = more of its column's chance.">
        <Lattice T={MODEL.T} tokens={MODEL.tokens} values={values} label="The transducer grid shaded by the forward sum at each point." />
      </Figure>
      <pre className="ln-eq">{'alpha(t, u) = alpha(t−1, u) × P(blank at t−1, u)\n            + alpha(t, u−1) × P(token u at t, u−1)\nloss        = −log P(text)'}</pre>
    </div>
  )
}

function Stream({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const full = useMemo(() => greedyPath(MODEL), [])
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true }))
  const [heard, setHeard] = useState<number | null>(null)
  const arrived = heard ?? (reduced ? MODEL.T : Math.min(MODEL.T, 1 + Math.floor(t * (MODEL.T + 1))))
  const path = full.path.filter(p => p.t < arrived || (p.t === arrived && arrived === MODEL.T))
  const written = path.length ? path[path.length - 1].u : 0
  return (
    <div className="ln-scene">
      <Figure label={`${arrived} of ${MODEL.T} frames heard so far`} caption="Each token comes out as soon as its frame arrives. The decoder never needs the rest of the audio.">
        <FrameStrip frames={Array.from({ length: MODEL.T }, (_, i) => ({ label: i < arrived ? String(i + 1) : '', value: i < arrived ? 0.35 : 0 }))} active={arrived - 1} cellWidth={44} label="Audio frames arriving one by one." />
        <TokenRow tokens={MODEL.tokens.map((c, i) => ({ text: c, tone: i < written ? 'accent' : 'muted' }))} label={`Text so far: ${MODEL.tokens.slice(0, written).join('')}.`} />
        <Lattice T={MODEL.T} tokens={MODEL.tokens} path={path} current={path[path.length - 1]} label="The decoding path growing as audio arrives." />
      </Figure>
      <Controls>
        <Slider label="Frames heard" min={1} max={MODEL.T} value={arrived} onChange={setHeard} />
      </Controls>
    </div>
  )
}

function Recap() {
  return (
    <div className="ln-scene">
      <ol className="ln-cards">
        <li><span className="label">Encoder</span>Audio frames.</li>
        <li><span className="label">Prediction network</span>Remembers the tokens written so far.</li>
        <li><span className="label">Joint</span>One frame plus that memory: next token or blank.</li>
        <li><span className="label">The grid</span>Up writes, right moves on. Training adds every path.</li>
        <li><span className="label">Streaming</span>Tokens come out while audio is still arriving.</li>
      </ol>
      <Figure label="The grid, one more time">
        <Lattice T={MODEL.T} tokens={MODEL.tokens} path={greedyPath(MODEL).path} label="The greedy path on the transducer grid." />
      </Figure>
    </div>
  )
}
