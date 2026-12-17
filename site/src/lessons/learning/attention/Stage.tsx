import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, FrameStrip, Matrix, PlayButton, Segmented, Slider, Spectrogram, usePlayhead, useReducedMotion } from '../../../ui'
import type { SpectrogramData as SpecData } from '../../../ui'
import '../_shared/learning.css'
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
        <Figure label={`"a i s a u" · ${T} frames of 40 ms`} caption="A vowel shows as stacked bands. The hiss of the s spreads up high.">
          {spectro}
        </Figure>
        <FrameStrip frames={FRAME_LABELS.map(l => ({ label: l }))} active={query} onSelect={setQuery} caption="Each frame on its own · pick one" label="One cell per frame, labelled with the sound it holds." />
        <Controls>
          <PlayButton samples={sound} sampleRate={SR} label="Play the sound" />
          <p className="kit-hint">Frame {query + 1} sees only its own 40 ms. It cannot tell what came before or after.</p>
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
        <Figure label={`Frame ${query + 1} (${FRAME_LABELS[query]}) asks · frame ${key + 1} (${FRAME_LABELS[key]}) answers`} caption="Multiply the two lists number by number and add up. Bars that point the same way add to the score.">
          <VectorPair a={a} b={b} />
        </Figure>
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
        <FrameStrip frames={FRAME_LABELS.map(l => ({ label: l }))} active={q} caption="The 24 frames · the asking frame is marked" label="One cell per frame, labelled with the sound it holds. The asking frame is marked." />
      </div>
    )
  }

  if (scene === 'softmax' || scene === 'check-far') return <SoftmaxRow feats={feats} query={query} setQuery={setQuery} sharp={sharp} setSharp={setSharp} stepIndex={stepIndex} playing={playing} />

  if (scene === 'tryHover' || scene === 'position' || scene === 'heads' || scene === 'check-shares') {
    const w = scene === 'tryHover' ? soundW : scene === 'position' ? weightsOf(scores('near', feats, sharp)) : headW
    const caption = scene === 'tryHover' ? 'Row = the frame asking. Column = the frame it borrows from. Stronger colour = a bigger share.' : scene === 'position' ? 'Every frame now looks mostly at its neighbours: a bright band along the diagonal.' : HEAD_TEXT[head]
    return (
      <div className="ln-scene">
        <div className="at-grid">
          <Figure label={`Attention weights · ${T} × ${T} = ${T * T}`}>
            <Matrix data={w} rowLabels={frameNames} colLabels={FRAME_LABELS} range={[0, Math.max(0.3, ...w.flat())]} highlight={{ row: q }} cellSize={12} format={pct} onHover={setHover} label="Attention weights. Rows are the frames asking, columns the frames they borrow from." />
          </Figure>
          <div className="ln-scene">
            <p className="kit-hint">{caption}</p>
            <ul className="ln-cards">
              {topK(w[q], 3).map(j => (
                <li key={j}>
                  <span className="label">{`frame ${j + 1} · ${FRAME_LABELS[j]}`}</span>
                  {pct(w[q][j])} of what frame {q + 1} takes in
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
            {scene === 'tryHover' && <p className="kit-hint">Hover a row of the grid, or click a frame, to choose who is asking.</p>}
          </div>
        </div>
        <FrameStrip frames={w[q].map((v, j) => ({ label: FRAME_LABELS[j], value: Math.min(1, v / Math.max(...w[q]))}))} active={q} onSelect={setQuery} cellWidth={20} caption={`What frame ${q + 1} (${FRAME_LABELS[q]}) borrows from`} label="The frames, shaded by how much the chosen frame borrows from each one." />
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
  const H = 150
  const bw = W / a.length
  const max = Math.max(...a.map(Math.abs), ...b.map(Math.abs))
  const bar = (v: number, mid: number, tone: string, k: number) => {
    const h = (v / max) * 30
    return <rect key={k} x={k * bw + 1} y={h >= 0 ? mid - h : mid} width={bw - 2} height={Math.abs(h)} fill={tone} />
  }
  return (
    <svg className="ln-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Two rows of eighty bars, one per mel band, for the query frame and the key frame.">
      <line x1={0} x2={W} y1={38} y2={38} className="ln-grid" />
      <line x1={0} x2={W} y1={112} y2={112} className="ln-grid" />
      {a.map((v, k) => bar(v, 38, 'var(--accent)', k))}
      {b.map((v, k) => bar(v, 112, 'var(--data-2)', k))}
      <text x={4} y={12} className="ln-tick">query: frame asking (80 numbers)</text>
      <text x={4} y={86} className="ln-tick">key: frame answering</text>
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
  return (
    <div className="ln-scene">
      <Figure label={`Frame ${query + 1} (${FRAME_LABELS[query]}) scores every frame`} caption="Top: raw match scores, above or below zero. Bottom: softmax turns them into shares that add up to 100%.">
        <svg className="ln-svg" viewBox={`0 0 ${W} 250`} role="img" aria-label="Bar charts of raw scores and of attention weights for each frame.">
          <line x1={0} x2={W} y1={70} y2={70} className="ln-axis" />
          {sc.map((v, j) => {
            const h = (v / smax) * 55
            return <rect key={j} x={j * bw + 2} y={h >= 0 ? 70 - h : 70} width={bw - 4} height={Math.abs(h)} fill={j === query ? 'var(--ink)' : 'var(--ink-mute)'} />
          })}
          <line x1={0} x2={W} y1={220} y2={220} className="ln-axis" />
          {w.map((v, j) => (
            <rect key={j} x={j * bw + 2} y={220 - (v / wmax) * 90 * grow} width={bw - 4} height={(v / wmax) * 90 * grow} fill="var(--accent)" />
          ))}
          {FRAME_LABELS.map((l, j) => (
            <text key={j} x={j * bw + bw / 2} y={238} textAnchor="middle" className="ln-tick">
              {l}
            </text>
          ))}
          <text x={4} y={12} className="ln-tick">scores</text>
          <text x={4} y={126} className="ln-tick">weights after softmax (sum = 100%)</text>
        </svg>
      </Figure>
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
      <Figure label={`${seconds} s of audio · one attention grid per head, per layer`} caption="One weight for every pair of frames: twice the frames, four times the weights.">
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
