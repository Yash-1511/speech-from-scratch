import { useEffect, useState } from 'react'
import { AudioLines, Eye, Grid3x3 } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Figure, FrameStrip, IsoBadge, IsoBlock, IsoBounds, IsoCylinder, IsoGauge, IsoGpu, IsoWire, Packets, Segmented, Slider, boxAnchor, formatNumber, useReducedMotion, usePlayhead, CellGrid, Legend, LinePlot, type Cell } from '../../../ui'
import { FitStage, WindowRow } from '../_shared/machines'
import { subsampledLength } from '../_shared/grids'
import '../_shared/figures.css'
import './fastconformer.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'eight', 'local', 'check-quarter', 'try', 'predict', 'growth', 'check-linear', 'myth', 'reach', 'check-reach', 'case', 'recap'] as const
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
    if (scene === 'eight' || scene === 'check-quarter') return { s: 3600, f: 8, c: null }
    if (scene === 'try' || scene === 'reach') return { s: LENGTHS[lenIndex], f: Number(factor), c: mode === 'full' ? null : context }
    return { s: 3600, f: 8, c: 128 }
  })()
  const n = frames(view.s, view.f)
  const p = pairs(n, view.c)
  useEffect(() => setReadouts({ audio: fmtLen(view.s), frames: n, pairs: fmtBig(p), memory: fmtGb(scoreGb(p)) }), [view.s, n, p, setReadouts])

  const live = { stepIndex, playing }

  if (scene === 'problem') return <Problem {...live} />
  if (scene === 'eight' || scene === 'check-quarter') return <Eight {...live} />
  if (scene === 'local' || scene === 'predict' || scene === 'myth') return <Local {...live} />
  if (scene === 'try')
    return (
      <div className="fx-scene">
        <MemoryBench seconds={LENGTHS[lenIndex]} factor={Number(factor)} context={mode === 'full' ? null : context} playing={playing} stepKey={stepIndex} height={84} counts={false} />
        <MemoryChart seconds={LENGTHS[lenIndex]} factor={Number(factor)} context={context} />
        <div className="fc-controls fc-controls-4">
          <Slider label="Audio length" min={0} max={LENGTHS.length - 1} value={lenIndex} onChange={setLenIndex} format={i => fmtLen(LENGTHS[i])} />
          <Slider label="Context each side" min={16} max={512} step={16} value={context} onChange={setContext} unit="frames" />
          <Segmented label="Subsampling" value={factor} onChange={setFactor} options={[{ value: '4', label: '4×' }, { value: '8', label: '8× Fast' }]} />
          <Segmented label="Attention" value={mode} onChange={setMode} options={[{ value: 'full', label: 'Full' }, { value: 'limited', label: 'Limited' }]} />
        </div>
      </div>
    )
  if (scene === 'growth' || scene === 'check-linear') return <Growth {...live} />
  if (scene === 'reach' || scene === 'check-reach') return <Reach context={context} setContext={setContext} {...live} />
  if (scene === 'case') return <Case {...live} />
  return <Recap {...live} />
}

const AUDIO = { x: 0, y: 0, r: 0.9, h: 1.4 }
const SUB = { x: 3.4, y: -2.9, w: 1.3, d: 1.3, h: 1 }
const ATT = { x: 6.9, y: -6.4, w: 1.5, d: 1.5, h: 1.1 }
const GPU = { x: 10.8, y: -9.6, size: 1.1 }

/**
 * One layer's attention on the bench: the recording, the subsampler, the
 * attention block and the GPU that must hold its scores. The gauge on the GPU
 * is the score memory against its 80 GB; it turns red when it overflows.
 * `counts` off drops the frames and pairs pills and shortens the labels, for
 * steps whose readouts and controls already show them and whose bench is drawn
 * too small to hold them.
 */
function MemoryBench({ seconds, factor, context, playing, stepKey, height = 130, counts = true }: { seconds: number; factor: number; context: number | null; playing: boolean; stepKey: unknown; height?: number; counts?: boolean }) {
  const n = frames(seconds, factor)
  const p = pairs(n, context)
  const gb = scoreGb(p)
  const over = gb > GPU_GB
  const top = counts ? 3.2 : 2.4
  const into = { from: IsoCylinder.anchor(AUDIO, 'out'), to: boxAnchor(SUB, 'in', 0.4), elbow: 'x' as const }
  const mid = { from: boxAnchor(SUB, 'out', 0.4), to: boxAnchor(ATT, 'in', 0.4), elbow: 'x' as const }
  const out = { from: boxAnchor(ATT, 'out', 0.4), to: IsoGpu.anchor(GPU, 'in'), elbow: 'x' as const }
  return (
    <FitStage width={640} height={height} unit={26} fit pad={10} label={`${fmtLen(seconds)} of audio, ${factor}× subsampling: ${formatNumber(n)} frames and ${fmtBig(p)} scored pairs, ${fmtGb(gb)} of scores against an ${GPU_GB} GB GPU.`}>
      <IsoBounds points={[[0, 1.6, 0], [-1.2, 0, top], [GPU.x + 3.4, GPU.y - 0.6, top], [GPU.x + 3.4, GPU.y + 1.4, 0]]} pad={12} />
      <IsoCylinder {...AUDIO} tone="amber" rings={3} label={fmtLen(seconds)} labelIcon={AudioLines} />
      <IsoBlock {...SUB} tone="blue" icon={Grid3x3} sublabel={counts ? `${factor}× subsampling` : `${factor}×`} />
      <IsoBlock {...ATT} tone="pink" icon={Eye} sublabel={context === null ? (counts ? 'full attention' : 'full') : counts ? `±${context} frames` : `±${context}`} active={context !== null} />
      <IsoGpu {...GPU} busy={playing} label="80 GB GPU" />
      <IsoWire {...into} tone="amber" />
      <Packets {...into} tone="amber" count={4} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoWire {...mid} tone="blue" />
      <Packets {...mid} tone="blue" shape="square" size={3.6} count={factor === 4 ? 3 : 2} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoWire {...out} tone="pink" />
      <Packets {...out} tone="pink" count={over ? 5 : 2} playing={playing} stepKey={stepKey} duration={1600} />
      {counts && (
        <>
          <IsoBadge at={[SUB.x + 0.65, SUB.y + 0.65, SUB.h]} dy={-20} value={`${formatNumber(n)} frames`} tone="blue" />
          <IsoBadge at={[ATT.x + 0.75, ATT.y + 0.75, ATT.h]} dy={-20} value={`${fmtBig(p)} pairs`} tone="pink" />
        </>
      )}
      <IsoGauge at={[GPU.x + 0.6, GPU.y + 0.6, 1.2]} dy={-26} value={Math.min(1, gb / GPU_GB)} tone={over ? 'red' : gb > GPU_GB * 0.6 ? 'amber' : 'green'} text={`${fmtGb(gb)}${over ? ' · over' : ''}`} />
    </FitStage>
  )
}

interface Live {
  stepIndex: number
  playing: boolean
}

function Problem({ stepIndex, playing }: Live) {
  const n = frames(3600, 4)
  return (
    <div className="fx-scene">
      <MemoryBench seconds={3600} factor={4} context={null} playing={playing} stepKey={stepIndex} height={148} />
      <p className="kit-hint">
        One hour at 100 frames a second is 360 000 frames; 4× subsampling leaves {formatNumber(n)}. Storing one score per pair, {HEADS} heads, {BYTES} bytes each, takes {fmtGb(scoreGb(n * n))}. An A100 has {GPU_GB} GB in total <Cite to={['compute:R1']} />.
      </p>
    </div>
  )
}

/** Squares whose sides grow with the frame count, so their areas are the attention pairs. */
function Eight({ stepIndex, playing }: Live) {
  const n4 = frames(3600, 4)
  const n8 = frames(3600, 8)
  const side = (n: number) => (n / n4) * 140
  return (
    <div className="fx-scene">
      <MemoryBench seconds={3600} factor={8} context={null} playing={playing} stepKey={stepIndex} height={104} />
      <Figure label="One hour of audio · square side = frames, area = attention pairs, to scale">
        <div className="fc-squares">
          {[
            { n: n4, label: '4× · 25 frames/s' },
            { n: n8, label: '8× · 12.5 frames/s' },
          ].map(sq => (
            <div key={sq.label} className="fc-square-wrap">
              <div className={`fc-square${sq.n === n8 ? ' is-accent' : ''}`} style={{ width: side(sq.n), height: side(sq.n) }} title={`${formatNumber(sq.n)} frames · ${fmtBig(sq.n * sq.n)} pairs`} />
              <div>
                <p className="label">{sq.label}</p>
                <p className="tabular">{formatNumber(sq.n)} frames</p>
                <p className="tabular">{fmtBig(sq.n * sq.n)} pairs</p>
                <p className="tabular">{fmtGb(scoreGb(sq.n * sq.n))}</p>
              </div>
            </div>
          ))}
        </div>
      </Figure>
    </div>
  )
}

const LN = 24
const LW = 3

function Local({ stepIndex, playing }: Live) {
  const [limited, setLimited] = useState(true)
  const cells: Cell[][] = Array.from({ length: LN }, (_, i) =>
    Array.from({ length: LN }, (_, j) => (!limited || Math.abs(i - j) <= LW ? { tone: i === j ? 'accent' : 'data' } : { tone: 'pad' })),
  )
  const used = limited ? cells.flat().filter(c => c.tone !== 'pad').length : LN * LN
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 7000, loop: true })
  const centre = reduced ? 12 : Math.min(LN - 1, Math.floor(t * LN))
  return (
    <div className="fx-scene">
      <WindowRow n={LN} centre={centre} half={limited ? LW : LN} badge={limited ? `frame ${centre + 1} · ${2 * LW + 1} scores` : `frame ${centre + 1} · ${LN} scores`} playing={playing} stepKey={stepIndex} height={92} label={`Frame ${centre + 1} reads ${limited ? `${LW} frames each side` : 'every frame'}.`} />
      <div className="fc-split">
        <CellGrid cells={cells} cellW={8} cellH={8} gap={1} outline={[[centre, 0, 1, LN]]} label={limited ? 'A band of scored pairs along the diagonal, one row outlined.' : 'Every pair of frames is scored, one row outlined.'} />
        <div className="fx-scene">
          <p className="kit-fig-label">
            Scored pairs of {LN} frames · {used} of {LN * LN}
          </p>
          <p className="kit-hint">{limited ? 'Each row is one frame; the outlined row is the frame above. However long the audio, the band stays this wide.' : 'Every frame scores every frame, so the square grows with the audio.'}</p>
          <Segmented label="Attention" value={limited ? 'limited' : 'full'} onChange={v => setLimited(v === 'limited')} options={[{ value: 'full', label: 'Full' }, { value: 'limited', label: 'Limited context' }]} />
        </div>
      </div>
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

function MemoryChart({ seconds, factor, context }: { seconds: number; factor: number; context: number }) {
  const series = [
    { id: 'f4', label: 'Full, 4×', points: curve(4, null), tone: 'mute' as const, dash: '6 4' },
    { id: 'f8', label: 'Full, 8×', points: curve(8, null), tone: 'ink' as const },
    { id: 'l8', label: `Limited ${context}, ${factor}×`, points: curve(factor, context), tone: 'accent' as const },
  ]
  return (
    <Figure label={`One layer's score memory · ${HEADS} heads · 2 bytes each · log axes`}>
      <LinePlot
        frame
        width={640}
        height={72}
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
      <Legend items={series.map(sr => ({ label: sr.label, tone: sr.tone, dashed: !!sr.dash }))} />
    </Figure>
  )
}

function Growth({ stepIndex, playing }: Live) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const minutes = reduced ? 60 : 1 + t * 59
  const pts = (c: number | null) => Array.from({ length: 61 }, (_, m) => [m, scoreGb(pairs(frames(m * 60, 8), c))] as [number, number])
  return (
    <div className="fx-scene">
      <MemoryBench seconds={Math.round(minutes) * 60} factor={8} context={128} playing={playing} stepKey={stepIndex} height={120} counts={false} />
      <Figure label="Score memory against minutes of audio · 8× · linear axes" caption="Full attention curves up. Limited context is a straight line that stays near the floor.">
        <LinePlot
          frame
          width={640}
          height={140}
          series={[
            { id: 'f', points: pts(null), tone: 'ink' },
            { id: 'l', points: pts(128), tone: 'accent' },
          ]}
          xLabel="minutes of audio"
          yLabel="scores"
          x={[0, 68]}
          y={[0, 35]}
          xTicks={[0, 10, 20, 30, 40, 50, 60].map(m => ({ value: m, label: String(m) }))}
          yTicks={[0, 10, 20, 30].map(g => ({ value: g, label: `${g} GB` }))}
          markers={[{ x: minutes, label: `${Math.round(minutes)} min` }]}
          label="Full attention memory grows as a curve, limited context as a flat straight line."
        />
        <Legend
          items={[
            { label: `Full attention · ${fmtGb(scoreGb(pairs(frames(minutes * 60, 8), null)))}`, tone: 'ink' },
            { label: `Limited context, 128 frames each side · ${fmtGb(scoreGb(pairs(frames(minutes * 60, 8), 128)))}`, tone: 'accent' },
          ]}
        />
      </Figure>
    </div>
  )
}

const RN = 48

function Reach({ context, setContext, stepIndex, playing }: Live & { context: number; setContext: (c: number) => void }) {
  const [layers, setLayers] = useState(3)
  const w = Math.max(1, Math.round(context / 64))
  const centre = 24
  const reach = layers * context
  return (
    <div className="fx-scene">
      <WindowRow n={25} centre={12} half={Math.min(12, layers * w)} badge={`${layers} ${layers === 1 ? 'layer' : 'layers'} · ${((reach * 80) / 1000).toFixed(0)} s each side`} playing={playing} stepKey={stepIndex} height={120} label={`After ${layers} layers, frame ${centre + 1} can see ${((reach * 80) / 1000).toFixed(0)} seconds each side.`} />
      <Figure label={`What frame ${centre + 1} can see after ${layers} ${layers === 1 ? 'layer' : 'layers'} · drawn with ${w} frame${w > 1 ? 's' : ''} each side per layer`} caption={`One layer: ${context} frames each side, ${((context * 80) / 1000).toFixed(1)} s. Each layer reads neighbours that already read theirs, so the view widens by one window per layer.`}>
        <FrameStrip frames={Array.from({ length: RN }, () => ({}))} active={centre} range={[Math.max(0, centre - layers * w), Math.min(RN - 1, centre + layers * w)]} cellWidth={11} label="Frames within reach of the centre frame after the chosen number of layers." />
      </Figure>
      <div className="fc-controls">
        <Slider label="Layers" min={1} max={12} value={layers} onChange={setLayers} />
        <Slider label="Context each side" min={64} max={512} step={64} value={Math.max(64, context)} onChange={setContext} unit="frames" />
      </div>
    </div>
  )
}

const FACTS = [
  { label: 'Subsampling', text: 'FastConformer downsamples audio 8× at the input. The standard Conformer downsamples 4×. Its downsampling layers use depthwise-separable convolutions.' },
  { label: 'Speed', text: 'The paper reports FastConformer as 2.8× faster than Conformer, with 2.9× fewer multiply-adds in the encoder.' },
  { label: 'Long audio', text: 'parakeet-tdt-0.6b-v3 transcribes up to 24 minutes in one pass with full attention on an A100 80GB, and up to 3 hours with local attention.' },
]

function Case({ stepIndex, playing }: Live) {
  const [local, setLocal] = useState(true)
  return (
    <div className="fx-scene">
      <MemoryBench seconds={local ? 3 * 3600 : 24 * 60} factor={8} context={local ? 128 : null} playing={playing} stepKey={stepIndex} height={96} />
      <Segmented label="Parakeet v3 on an A100 80GB" value={local ? 'local' : 'full'} onChange={v => setLocal(v === 'local')} options={[{ value: 'full', label: 'Full · 24 min' }, { value: 'local', label: 'Local · 3 h' }]} />
      <p className="fx-panel" aria-live="polite">
        {local ? FACTS[2].text : `${FACTS[0].text} ${FACTS[1].text}`}
      </p>
      <p className="kit-hint">
        The gauge counts only our scores, at 128 frames each side. Sources: <Cite bare to={['models:P6', 'models:P1']} />.
      </p>
    </div>
  )
}

const DESIGNS = [
  { label: '4×, full', f: 4, c: null },
  { label: '8×, full', f: 8, c: null },
  { label: '8×, limited 128', f: 8, c: 128 },
] as const

function Recap({ stepIndex, playing }: Live) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 7500, loop: true })
  const at = reduced ? 2 : Math.min(2, Math.floor(t * 3))
  const d = DESIGNS[at]
  return (
    <div className="fx-scene">
      <MemoryBench seconds={3600} factor={d.f} context={d.c} playing={playing} stepKey={stepIndex} height={104} />
      <Figure label="One hour of audio, one layer, three designs">
        <div className="fc-table">
          {DESIGNS.map((r, i) => {
            const n = frames(3600, r.f)
            const gb = scoreGb(pairs(n, r.c))
            return (
              <div key={r.label} className={`fc-table-row${i === at ? ' is-on' : ''}`}>
                <span className="label">{r.label}</span>
                <span className="tabular">{formatNumber(n)} frames</span>
                <span className="tabular">{fmtBig(pairs(n, r.c))} pairs</span>
                <span className={`tabular${gb > GPU_GB ? ' fc-over' : ''}`}>{fmtGb(gb)}</span>
              </div>
            )
          })}
        </div>
      </Figure>
    </div>
  )
}
