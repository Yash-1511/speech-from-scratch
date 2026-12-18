import { useEffect, useMemo, useRef, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, Matrix, PlayButton, Segmented, Slider, Spectrogram, SvgPill, textScaleStyle, usePlayhead, useReducedMotion, useSvgScale } from '../../../ui'
import type { SpectrogramData as SpecData } from '../../../ui'
import '../_shared/learning.css'
import { AttentionRow } from './AttentionRow'
import './attention.css'
import { dot, encoderFrames, FRAME_LABELS, mixFeatures, scores, SR, softmax, unitFeatures, utterance, weightsOf, type Head } from './frames'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'qk', 'myth', 'predict', 'softmax', 'check-far', 'tryHover', 'borrow', 'position', 'heads', 'check-shares', 'cost', 'recap'] as const
type Scene = (typeof SCENES)[number]

const toSpec = (frames: number[][]): SpecData => ({ data: frames.map(f => Float32Array.from(f)), nFrames: frames.length, nBins: frames[0].length, sampleRate: SR, nFft: 512, winLength: 400, hop: 640 })
const T = FRAME_LABELS.length
const frameNames = FRAME_LABELS.map((l, i) => `${i + 1}${l}`)
const pct = (v: number) => `${Math.round(v * 100)}%`
/** The predict step asks about this frame, an "a"; the softmax step starts from it. */
const PREDICT_QUERY = 3

const HEAD_TEXT: Record<Head, string> = {
  sound: 'Same sound: each frame looks at frames that sound like it.',
  near: 'Neighbours: each frame looks at the frames right next to it.',
  previous: 'One back: each frame looks at the frame just before it.',
}

export function AttentionStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const sound = useMemo(utterance, [])
  const raw = useMemo(() => encoderFrames(sound), [sound])
  const feats = useMemo(() => unitFeatures(raw), [raw])
  const [query, setQuery] = useState(PREDICT_QUERY)
  const [key, setKey] = useState(16)
  const [sharp, setSharp] = useState(8)
  const [head, setHead] = useState<Head>('sound')
  const [hover, setHover] = useState<[number, number] | null>(null)

  const soundW = useMemo(() => weightsOf(scores('sound', feats, sharp)), [feats, sharp])
  const headW = useMemo(() => (head === 'sound' ? soundW : weightsOf(scores(head, feats, sharp))), [head, feats, sharp, soundW])
  const q = hover ? hover[0] : query

  useEffect(() => {
    if (scene === 'myth' || scene === 'predict') setQuery(PREDICT_QUERY)
  }, [scene])

  useEffect(() => {
    const weightsCount = scene === 'cost' ? '—' : T * T
    setReadouts({ frames: T, weights: weightsCount, query: scene === 'problem' || scene === 'cost' || scene === 'recap' ? '—' : `${q + 1} (${FRAME_LABELS[q]})` })
  }, [scene, q, setReadouts])

  const spectro = (
    <Spectrogram spec={toSpec(raw)} rows="mel" height={150} valueUnit="log" highlightFrame={scene === 'problem' ? undefined : q} label="Log-mel features of a short made-up utterance, a i s a u, in 40 millisecond frames." />
  )

  if (scene === 'problem' || scene === 'myth') {
    return (
      <div className="ln-scene">
        <Figure label={`"a i s a u" · ${T} frames of 40 ms`}>
          {spectro}
        </Figure>
        <Figure label="Each frame on its own · pick one">
          <AttentionRow labels={FRAME_LABELS} query={query} onSelect={setQuery} playing={playing} stepKey={stepIndex} height={115} label={`The ${T} frames as a row of blocks, each labelled with its sound. Frame ${query + 1} is lifted and green, with no wires: it sees only itself.`} />
        </Figure>
        <Controls>
          <PlayButton samples={sound} sampleRate={SR} label="Play the sound" />
          <p className="kit-hint">Frame {query + 1} sees only its own 40 ms.</p>
        </Controls>
      </div>
    )
  }

  if (scene === 'qk') {
    const a = feats[query]
    const b = feats[key]
    const s = dot(a, b)
    return (
      <div className="ln-scene">
        <Figure label={`Frame ${query + 1} (${FRAME_LABELS[query]}) asks · frame ${key + 1} (${FRAME_LABELS[key]}) answers`}>
          <VectorPair a={a} b={b} />
        </Figure>
        <AttentionRow labels={FRAME_LABELS} query={query} links={key === query ? [] : [key]} onSelect={setKey} playing={playing} stepKey={stepIndex} height={100} label={`The frames as blocks. A blue wire carries frame ${key + 1}'s key to frame ${query + 1}, the asking frame.`} />
        <pre className="ln-eq">
          {'match score = query · key = '}
          <span className={s > 0.3 ? 'hot' : 'cool'}>{s.toFixed(2)}</span>
          {s > 0.6 ? '   similar sounds' : s > 0.2 ? '   a little alike' : '   different sounds'}
        </pre>
        <Controls>
          <Slider label="Query frame (the one asking)" min={0} max={T - 1} value={query} onChange={setQuery} format={v => `${v + 1} · ${FRAME_LABELS[v]}`} />
          <Slider label="Key frame (the one answering)" min={0} max={T - 1} value={key} onChange={setKey} format={v => `${v + 1} · ${FRAME_LABELS[v]}`} />
        </Controls>
      </div>
    )
  }

  if (scene === 'predict') {
    return (
      <div className="ln-scene">
        <Figure label={`Frame ${q + 1} (${FRAME_LABELS[q]}) is about to score every frame`} caption="The same sound comes back later: frames 15 to 19 are another a.">
          {spectro}
        </Figure>
        <AttentionRow labels={FRAME_LABELS} query={q} playing={playing} stepKey={stepIndex} height={110} label="The 24 frames as blocks; the asking frame is lifted and green." />
      </div>
    )
  }

  if (scene === 'softmax' || scene === 'check-far') return <SoftmaxRow feats={feats} query={query} setQuery={setQuery} sharp={sharp} setSharp={setSharp} stepIndex={stepIndex} playing={playing} />

  if (scene === 'tryHover' || scene === 'position' || scene === 'heads' || scene === 'check-shares') {
    const w = scene === 'tryHover' ? soundW : scene === 'position' ? weightsOf(scores('near', feats, sharp)) : headW
    return (
      <div className="ln-scene">
        <div className="at-grid">
          <Figure label={`Attention weights · ${T} × ${T} = ${T * T}`}>
            <Matrix data={w} rowLabels={frameNames} colLabels={FRAME_LABELS} range={[0, Math.max(0.3, ...w.flat())]} highlight={{ row: q }} cellSize={11} format={pct} onHover={setHover} label="Attention weights. Rows are the frames asking, columns the frames they borrow from." />
          </Figure>
          <div className="ln-scene">
            {scene === 'heads' && <p className="kit-hint">{HEAD_TEXT[head]}</p>}
            <ul className="ln-cards">
              {topK(w[q], 3).map(j => (
                <li key={j}>
                  <span className="label">{`frame ${j + 1} · ${FRAME_LABELS[j]}`}</span>
                  {pct(w[q][j])} of frame {q + 1}'s mix
                </li>
              ))}
            </ul>
            {scene === 'heads' && (
              <Segmented
                label="Head"
                value={head}
                onChange={setHead}
                options={[
                  { value: 'sound', label: 'Same sound' },
                  { value: 'near', label: 'Neighbours' },
                  { value: 'previous', label: 'One back' },
                ]}
              />
            )}
            {scene === 'tryHover' && <p className="kit-hint">Hover a row, or click a block, to choose who asks.</p>}
            <AttentionRow labels={FRAME_LABELS} query={q} shares={w[q]} arcs={3} onSelect={setQuery} playing={playing} stepKey={`${stepIndex}-${q}-${head}`} width={360} height={124} label={`The frames as blocks, each as tall as the share frame ${q + 1} takes from it; blue wires carry the three biggest shares.`} />
          </div>
        </div>
      </div>
    )
  }

  if (scene === 'borrow') {
    const mixed = mixFeatures(soundW, raw)
    return (
      <div className="ln-scene">
        <Figure label="Before attention · each frame alone">
          <Spectrogram spec={toSpec(raw)} rows="mel" height={100} valueUnit="log" highlightFrame={q} label="The original features." />
        </Figure>
        <Figure label="After attention · each frame is a weighted mix of all frames" caption="Frames of the same sound pull toward each other. The noisy edges inside each sound smooth out.">
          <Spectrogram spec={toSpec(mixed)} rows="mel" height={100} valueUnit="log" highlightFrame={q} label="The features after attention. Each frame is a blend of similar frames." />
        </Figure>
        <Controls>
          <Slider label="Sharpness" min={1} max={20} value={sharp} onChange={setSharp} hint="Low: every frame borrows from everyone, and all becomes one blur. High: each frame borrows only from close matches." />
        </Controls>
      </div>
    )
  }

  if (scene === 'cost') return <Cost />
  return <Recap soundW={soundW} />
}

function topK(row: number[], k: number) {
  return row
    .map((v, j) => [v, j] as const)
    .sort((a, b) => b[0] - a[0])
    .slice(0, k)
    .map(([, j]) => j)
}

function VectorPair({ a, b }: { a: number[]; b: number[] }) {
  const W = 600
  const H = 130
  const bw = W / a.length
  const max = Math.max(...a.map(Math.abs), ...b.map(Math.abs))
  const bar = (v: number, mid: number, cls: string, k: number) => {
    const h = (v / max) * 26
    return <rect key={k} x={k * bw + 1} y={h >= 0 ? mid - h : mid} width={bw - 2} height={Math.abs(h)} className={cls} />
  }
  return (
    <svg className="ln-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Two rows of eighty bars, one per mel band, for the query frame and the key frame.">
      <line x1={0} x2={W} y1={38} y2={38} className="ln-axis" />
      <line x1={0} x2={W} y1={98} y2={98} className="ln-axis" />
      {a.map((v, k) => bar(v, 38, 'at-bar-q', k))}
      {b.map((v, k) => bar(v, 98, 'at-bar-k', k))}
      <text x={4} y={12} className="ln-tick">query: frame asking (80 numbers)</text>
      <text x={4} y={72} className="ln-tick">key: frame answering</text>
      <text x={W - 4} y={H - 2} textAnchor="end" className="ln-tick">low bands → high bands</text>
    </svg>
  )
}

function SoftmaxRow({ feats, query, setQuery, sharp, setSharp, stepIndex, playing }: { feats: number[][]; query: number; setQuery: (i: number) => void; sharp: number; setSharp: (v: number) => void; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 2500 }))
  const sc = feats.map(f => sharp * dot(feats[query], f))
  const w = softmax(sc)
  const grow = reduced ? 1 : t
  const W = 600
  const bw = W / T
  const smax = Math.max(...sc.map(Math.abs))
  const wmax = Math.max(...w)
  const svg = useRef<SVGSVGElement>(null)
  const k = useSvgScale(svg)
  return (
    <div className="ln-scene">
      <Figure label={`Frame ${query + 1} (${FRAME_LABELS[query]}) scores every frame`}>
        <svg ref={svg} className="ln-svg" style={textScaleStyle(k)} viewBox={`0 0 ${W} 245`} role="img" aria-label="Bar charts of raw scores and of attention weights for each frame.">
          <line x1={0} x2={W} y1={70} y2={70} className="ln-axis" />
          {sc.map((v, j) => {
            const h = (v / smax) * 55
            return <rect key={j} x={j * bw + 2} y={h >= 0 ? 70 - h : 70} width={bw - 4} height={Math.abs(h)} className={j === query ? 'at-bar-score is-query' : 'at-bar-score'} />
          })}
          <line x1={0} x2={W} y1={220} y2={220} className="ln-axis" />
          {w.map((v, j) => (
            <rect key={j} x={j * bw + 2} y={220 - (v / wmax) * 90 * grow} width={bw - 4} height={(v / wmax) * 90 * grow} className="at-bar-share" />
          ))}
          {FRAME_LABELS.map((l, j) => (
            <text key={j} x={j * bw + bw / 2} y={238} textAnchor="middle" className="ln-tick">
              {l}
            </text>
          ))}
          <SvgPill x={4} y={12} text="scores" size={10.5} />
          <SvgPill x={4} y={126} text="shares after softmax · sum 100%" size={10.5} color="var(--data-1)" />
        </svg>
      </Figure>
      <AttentionRow labels={FRAME_LABELS} query={query} shares={w} arcs={3} playing={playing} stepKey={`${stepIndex}-${query}`} height={110} label={`The frames as blocks, each as tall as frame ${query + 1}'s share of it; blue wires carry the three biggest shares.`} />
      <Controls>
        <Slider label="Query frame" min={0} max={T - 1} value={query} onChange={setQuery} format={v => `${v + 1} · ${FRAME_LABELS[v]}`} />
        <Slider label="Sharpness" min={1} max={20} value={sharp} onChange={setSharp} />
      </Controls>
    </div>
  )
}

function Cost() {
  const [seconds, setSeconds] = useState(10)
  const rows = [
    { name: 'Feature frames, 100 per second', fps: 100 },
    { name: 'After 4× subsampling', fps: 25 },
    { name: 'After 8× subsampling (FastConformer)', fps: 12.5 },
  ]
  const max = (seconds * 100) ** 2
  const fmt = (n: number) => Math.round(n).toLocaleString('en-US').replace(/,/g, ' ')
  return (
    <div className="ln-scene">
      <Figure label={`${seconds} s of audio · one attention grid per head, per layer`}>
        <div className="at-cost">
          {rows.map(r => {
            const frames = seconds * r.fps
            const cells = frames * frames
            return (
              <div key={r.name} className="at-cost-row">
                <span className="label">{r.name}</span>
                <div className="at-cost-bar" style={{ width: `${Math.max(0.5, Math.sqrt(cells / max) * 100)}%` }} />
                <span className="at-cost-num">
                  {fmt(frames)} frames → {fmt(cells)} weights
                </span>
              </div>
            )
          })}
        </div>
      </Figure>
      <Controls>
        <Slider label="Audio length" min={1} max={60} value={seconds} onChange={setSeconds} unit="s" hint="Bars grow with the square root, so the biggest still fit." />
      </Controls>
    </div>
  )
}

function Recap({ soundW }: { soundW: number[][] }) {
  return (
    <div className="ln-scene">
      <div className="at-grid">
        <Figure label="Who borrows from whom">
          <Matrix data={soundW} rowLabels={frameNames} colLabels={FRAME_LABELS} range={[0, 0.3]} cellSize={11} format={pct} label="The attention weights of the same-sound head." />
        </Figure>
        <ol className="ln-cards">
          <li><span className="label">Query</span>What this frame is looking for.</li>
          <li><span className="label">Key</span>What each frame offers to be found by.</li>
          <li><span className="label">Softmax</span>Scores become shares that add up to 100%.</li>
          <li><span className="label">Value</span>Each frame's output is the weighted mix of all values.</li>
          <li><span className="label">Heads</span>Several grids at once, each looking for something else.</li>
        </ol>
      </div>
    </div>
  )
}
