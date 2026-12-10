import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, FrameStrip, Segmented, Slider, formatNumber, useReducedMotion, usePlayhead, CellGrid, Legend, LinePlot, Verdicts, type Cell } from '../../../ui'
import { subsampledLength } from '../_shared/grids'
import '../_shared/figures.css'
import './fastconformer.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'eight', 'local', 'try', 'growth', 'reach', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

/** The arithmetic behind every number on this page. */
const HEADS = 8
const BYTES = 2
const GPU_GB = 80

const frames = (seconds: number, factor: number) => subsampledLength(Math.round(seconds * 100), factor)
const pairs = (n: number, context: number | null) => (context === null ? n * n : n * Math.min(n, 2 * context + 1))
const scoreGb = (p: number) => (p * HEADS * BYTES) / 1e9

const LENGTHS = [10, 30, 60, 120, 300, 600, 900, 1200, 1800, 2700, 3600]
const fmtLen = (s: number) => (s < 60 ? `${s} s` : s < 3600 ? `${s / 60} min` : `${s / 3600} h`)
const fmtGb = (gb: number) => (gb >= 10 ? `${Math.round(gb)} GB` : gb >= 1 ? `${gb.toFixed(1)} GB` : gb >= 0.001 ? `${Math.round(gb * 1000)} MB` : `${(gb * 1e6).toFixed(0)} kB`)
const fmtBig = (p: number) => (p >= 1e9 ? `${(p / 1e9).toFixed(1)} billion` : p >= 1e6 ? `${(p / 1e6).toFixed(1)} million` : formatNumber(p))

export function FastConformerStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [lenIndex, setLenIndex] = useState(LENGTHS.length - 1)
  const [factor, setFactor] = useState<'4' | '8'>('8')
  const [mode, setMode] = useState<'full' | 'limited'>('limited')
  const [context, setContext] = useState(128)

  const view = (() => {
    if (scene === 'problem') return { s: 3600, f: 4, c: null }
    if (scene === 'eight') return { s: 3600, f: 8, c: null }
    if (scene === 'try' || scene === 'reach') return { s: LENGTHS[lenIndex], f: Number(factor), c: mode === 'full' ? null : context }
    return { s: 3600, f: 8, c: 128 }
  })()
  const n = frames(view.s, view.f)
  const p = pairs(n, view.c)
  useEffect(() => setReadouts({ audio: fmtLen(view.s), frames: n, pairs: fmtBig(p), memory: fmtGb(scoreGb(p)) }), [view.s, n, p, setReadouts])

  if (scene === 'problem') return <Problem />
  if (scene === 'eight') return <Eight />
  if (scene === 'local') return <Local />
  if (scene === 'try')
    return (
      <div className="fx-scene">
        <MemoryChart seconds={LENGTHS[lenIndex]} factor={Number(factor)} context={context} mode={mode} />
        <Controls>
          <Slider label="Audio length" min={0} max={LENGTHS.length - 1} value={lenIndex} onChange={setLenIndex} format={i => fmtLen(LENGTHS[i])} />
          <Segmented label="Subsampling" value={factor} onChange={setFactor} options={[{ value: '4', label: '4× Conformer' }, { value: '8', label: '8× FastConformer' }]} />
          <Segmented label="Attention" value={mode} onChange={setMode} options={[{ value: 'full', label: 'Full' }, { value: 'limited', label: 'Limited context' }]} />
          <Slider label="Context each side" min={16} max={512} step={16} value={context} onChange={setContext} unit="frames" hint={`${((context * 8 * 10) / 1000).toFixed(1)} s each side at 8×.`} />
        </Controls>
      </div>
    )
  if (scene === 'growth') return <Growth stepIndex={stepIndex} playing={playing} />
  if (scene === 'reach') return <Reach context={context} setContext={setContext} />
  if (scene === 'case') return <Case />
  return <Recap />
}

function Problem() {
  const n = frames(3600, 4)
  const p = n * n
  return (
    <div className="fx-scene">
      <Verdicts
        items={[
          { label: 'One hour at 100 frames/s', text: <span className="fx-big">360 000 frames</span> },
          { label: 'After 4× subsampling', text: <span className="fx-big">{formatNumber(n)} frames</span> },
          { label: 'Attention pairs, one layer', text: <span className="fx-big is-accent">{fmtBig(p)}</span> },
        ]}
      />
      <Figure label="Attention scores, one layer" caption={`Storing one score per pair, ${HEADS} heads, ${BYTES} bytes each (bf16), takes ${fmtGb(scoreGb(p))}. An A100 has ${GPU_GB} GB in total (docs/research/compute.md).`}>
        <div className="fc-bar">
          <div className="fc-bar-fill is-over" style={{ width: '100%' }}>
            <span>{fmtGb(scoreGb(p))} of scores</span>
          </div>
          <div className="fc-bar-cap" style={{ left: `${(GPU_GB / scoreGb(p)) * 100}%` }}>
            <span>{GPU_GB} GB GPU</span>
          </div>
        </div>
      </Figure>
    </div>
  )
}

/** Squares whose sides grow with the frame count, so their areas are the attention pairs. */
function Eight() {
  const n4 = frames(3600, 4)
  const n8 = frames(3600, 8)
  const side = (n: number) => (n / n4) * 220
  return (
    <div className="fx-scene">
      <Figure label="One hour of audio · square side = frames, area = attention pairs" caption="Half the frames on each side leaves a quarter of the area.">
        <div className="fc-squares">
          {[
            { n: n4, label: '4× · 25 frames/s' },
            { n: n8, label: '8× · 12.5 frames/s' },
          ].map(s => (
            <div key={s.label} className="fc-square-wrap">
              <div className={`fc-square${s.n === n8 ? ' is-accent' : ''}`} style={{ width: side(s.n), height: side(s.n) }} />
              <p className="label">{s.label}</p>
              <p className="tabular">
                {formatNumber(s.n)} frames · {fmtBig(s.n * s.n)} pairs · {fmtGb(scoreGb(s.n * s.n))}
              </p>
            </div>
          ))}
        </div>
      </Figure>
      <p className="kit-hint">Still {fmtGb(scoreGb(n8 * n8))} for one layer's scores. Subsampling alone is not enough for an hour.</p>
    </div>
  )
}

const LN = 24
const LW = 3

function Local() {
  const [limited, setLimited] = useState(true)
  const cells: Cell[][] = Array.from({ length: LN }, (_, i) =>
    Array.from({ length: LN }, (_, j) => (!limited || Math.abs(i - j) <= LW ? { tone: i === j ? 'accent' : 'data' } : { tone: 'pad' })),
  )
  const used = limited ? cells.flat().filter(c => c.tone !== 'pad').length : LN * LN
  return (
    <div className="fx-scene">
      <Figure label={`${LN} frames · which pairs get a score · ${limited ? `${LW} frames each side` : 'every pair'}`} caption="Rows are the frame asking, columns the frame it reads. Dashed cells are never computed.">
        <CellGrid cells={cells} cellW={15} cellH={15} label={limited ? 'A band of scored pairs along the diagonal.' : 'Every pair of frames is scored.'} />
      </Figure>
      <Verdicts
        items={[
          { label: 'Pairs scored', text: <span className="fx-big">{used} of {LN * LN}</span> },
          { label: 'Per frame', text: limited ? `At most ${2 * LW + 1}, however long the audio` : `${LN}, and it grows with the audio` },
        ]}
      />
      <Controls>
        <Segmented label="Attention" value={limited ? 'limited' : 'full'} onChange={v => setLimited(v === 'limited')} options={[{ value: 'full', label: 'Full' }, { value: 'limited', label: 'Limited context' }]} />
      </Controls>
    </div>
  )
}

function curve(f: number, c: number | null) {
  const pts: [number, number][] = []
  for (let s = 10; s <= 3600; s *= 1.15) pts.push([s, scoreGb(pairs(frames(s, f), c))])
  pts.push([3600, scoreGb(pairs(frames(3600, f), c))])
  return pts
}

const GB_TICKS = [0.001, 0.01, 0.1, 1, 10, 100, 1000].map(v => ({ value: v, label: fmtGb(v) }))
const LEN_TICKS = [10, 60, 300, 600, 1800, 3600].map(v => ({ value: v, label: fmtLen(v) }))

function MemoryChart({ seconds, factor, context, mode }: { seconds: number; factor: number; context: number; mode: 'full' | 'limited' }) {
  const series = [
    { id: 'f4', label: 'Full, 4×', points: curve(4, null), tone: 'mute' as const, dash: '6 4' },
    { id: 'f8', label: 'Full, 8×', points: curve(8, null), tone: 'ink' as const },
    { id: 'l8', label: `Limited ${context}, ${factor}×`, points: curve(factor, context), tone: 'accent' as const },
  ]
  const n = frames(seconds, factor)
  const gb = scoreGb(pairs(n, mode === 'full' ? null : context))
  return (
    <div className="fx-scene">
      <Figure label={`Memory for one layer's attention scores · ${HEADS} heads · bf16`} caption="Both axes are logarithmic. A straight line twice as steep means cost grows with the square of the length.">
        <LinePlot
          frame
          width={640}
          height={220}
          series={series}
          xLabel="audio length"
          yLabel="scores"
          x={[10, 3600]}
          y={[0.0005, 2000]}
          logX
          logY
          xTicks={LEN_TICKS}
          yTicks={GB_TICKS}
          markers={[{ x: seconds, label: fmtLen(seconds) }]}
          hlines={[{ y: GPU_GB, label: `${GPU_GB} GB · whole A100`, tone: 'accent', dash: '8 4', width: 1.4 }]}
          label="Attention score memory against audio length for full and limited attention."
        />
        <Legend items={series.map(s => ({ label: s.label, tone: s.tone, dashed: !!s.dash }))} />
      </Figure>
      <Verdicts
        items={[
          { label: 'Frames', text: <span className="tabular">{formatNumber(n)}</span> },
          { label: mode === 'full' ? 'Full attention' : 'Limited context', text: <span className={`fx-big${gb > GPU_GB ? ' is-accent' : ''}`}>{fmtGb(gb)}</span> },
          { label: 'Fits in 80 GB?', text: gb > GPU_GB ? 'No. The scores alone overflow the GPU.' : 'The scores do. The rest of the model needs room too.' },
        ]}
      />
    </div>
  )
}

function Growth({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const minutes = reduced ? 60 : 1 + t * 59
  const pts = (c: number | null) => Array.from({ length: 61 }, (_, m) => [m, scoreGb(pairs(frames(m * 60, 8), c))] as [number, number])
  const full = scoreGb(pairs(frames(minutes * 60, 8), null))
  const lim = scoreGb(pairs(frames(minutes * 60, 8), 128))
  return (
    <div className="fx-scene">
      <Figure label="Score memory against minutes of audio · 8× · linear axes" caption="Full attention curves up. Limited context is a straight line that stays near the floor.">
        <LinePlot
          frame
          width={640}
          height={220}
          series={[
            { id: 'f', points: pts(null), tone: 'ink' },
            { id: 'l', points: pts(128), tone: 'accent' },
          ]}
          xLabel="minutes of audio"
          yLabel="scores"
          x={[0, 60]}
          y={[0, 35]}
          xTicks={[0, 10, 20, 30, 40, 50, 60].map(m => ({ value: m, label: String(m) }))}
          yTicks={[0, 10, 20, 30].map(g => ({ value: g, label: `${g} GB` }))}
          markers={[{ x: minutes, label: `${Math.round(minutes)} min` }]}
          label="Full attention memory grows as a curve, limited context as a flat straight line."
        />
        <Legend items={[{ label: 'Full attention', tone: 'ink' }, { label: 'Limited context, 128 frames each side', tone: 'accent' }]} />
      </Figure>
      <Verdicts
        items={[
          { label: `${Math.round(minutes)} min, full`, text: <span className="fx-big">{fmtGb(full)}</span> },
          { label: `${Math.round(minutes)} min, limited`, text: <span className="fx-big is-accent">{fmtGb(lim)}</span> },
        ]}
      />
    </div>
  )
}

const RN = 48

function Reach({ context, setContext }: { context: number; setContext: (c: number) => void }) {
  const [layers, setLayers] = useState(3)
  const w = Math.max(1, Math.round(context / 64))
  const centre = 24
  const reach = layers * context
  return (
    <div className="fx-scene">
      <Figure label={`What frame ${centre + 1} can see after ${layers} ${layers === 1 ? 'layer' : 'layers'} · drawn with ${w} frame${w > 1 ? 's' : ''} each side per layer`} caption="Each layer reads its neighbours, which already read theirs. The view widens by one window per layer.">
        <FrameStrip frames={Array.from({ length: RN }, () => ({}))} active={centre} range={[Math.max(0, centre - layers * w), Math.min(RN - 1, centre + layers * w)]} cellWidth={11} label="Frames within reach of the centre frame after the chosen number of layers." />
      </Figure>
      <Verdicts
        items={[
          { label: 'One layer', text: `${context} frames each side = ${((context * 80) / 1000).toFixed(1)} s` },
          { label: `${layers} layers`, text: <span className="fx-big">{((reach * 80) / 1000).toFixed(0)} s each side</span> },
        ]}
      />
      <Controls>
        <Slider label="Layers" min={1} max={12} value={layers} onChange={setLayers} />
        <Slider label="Context each side" min={64} max={512} step={64} value={Math.max(64, context)} onChange={setContext} unit="frames" />
      </Controls>
    </div>
  )
}

const FACTS = [
  { label: 'Subsampling', text: 'FastConformer downsamples audio 8× at the input. The standard Conformer downsamples 4×. Its downsampling layers use depthwise-separable convolutions.' },
  { label: 'Speed', text: 'The paper reports FastConformer as 2.8× faster than Conformer, with 2.9× fewer multiply-adds in the encoder.' },
  { label: 'Long audio', text: 'parakeet-tdt-0.6b-v3 transcribes up to 24 minutes in one pass with full attention on an A100 80GB, and up to 3 hours with local attention.' },
]

function Case() {
  return (
    <div className="fx-scene">
      {FACTS.map(f => (
        <div key={f.label} className="fx-panel">
          <h3>{f.label}</h3>
          <p>{f.text}</p>
        </div>
      ))}
      <p className="kit-hint">Source: docs/research/models.md, FastConformer and parakeet-tdt-0.6b-v3 sections.</p>
    </div>
  )
}

function Recap() {
  const rows = [
    { label: '4×, full', f: 4, c: null },
    { label: '8×, full', f: 8, c: null },
    { label: '8×, limited 128', f: 8, c: 128 },
  ]
  return (
    <div className="fx-scene">
      <Figure label="One hour of audio, one layer, three designs">
        <div className="fc-table">
          {rows.map(r => {
            const n = frames(3600, r.f)
            const gb = scoreGb(pairs(n, r.c))
            return (
              <div key={r.label} className="fc-table-row">
                <span className="label">{r.label}</span>
                <span className="tabular">{formatNumber(n)} frames</span>
                <span className="tabular">{fmtBig(pairs(n, r.c))} pairs</span>
                <span className={`tabular${gb > GPU_GB ? ' fc-over' : ''}`}>{fmtGb(gb)}</span>
              </div>
            )
          })}
        </div>
      </Figure>
      <ol className="fx-steps">
        <li>
          <span className="label">Fewer frames</span> 8× subsampling cuts pairs by 4 against a Conformer.
        </li>
        <li>
          <span className="label">Fewer pairs per frame</span> Limited context makes cost grow in a straight line.
        </li>
        <li>
          <span className="label">Reach by depth</span> Stacked layers still connect distant frames.
        </li>
      </ol>
    </div>
  )
}
