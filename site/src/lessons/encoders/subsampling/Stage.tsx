import { useEffect, useMemo, useState } from 'react'
import { Binary, Grid3x3, Rows3 } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Bars, Cite, Controls, Figure, FrameStrip, IsoBadge, IsoBlock, IsoBounds, IsoStage, IsoWire, Packets, Segmented, Slider, TokenRow, boxAnchor, formatNumber, logMel, useReducedMotion, usePlayhead, CellGrid, type IsoTone } from '../../../ui'
import { crop, normalized, strideConv, subsampledLength, toCells } from '../_shared/grids'
import { FrontEnd, shrink } from '../_shared/machines'
import { subsamplingParams } from '../_shared/params'
import { SR, utterance } from '../_shared/sounds'
import '../_shared/figures.css'
import './subsampling.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'kernel', 'myth', 'stride', 'check-overlap', 'stack', 'predict', 'factor', 'shape', 'check-fps', 'limit', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

const FACTORS = ['1', '2', '4', '8'] as const
type Factor = (typeof FACTORS)[number]
const LENGTHS = [1, 5, 10, 30, 60, 300, 600, 1800, 3600]

const fmtLen = (s: number) => (s < 60 ? `${s} s` : s < 3600 ? `${s / 60} min` : `${s / 3600} h`)
const fmtFps = (f: number) => (Number.isInteger(f) ? String(f) : f.toFixed(1))

export function SubsamplingStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [factor, setFactor] = useState<Factor>('4')
  const [lenIndex, setLenIndex] = useState(2)

  const { samples } = useMemo(utterance, [])
  const mel = useMemo(() => logMel(samples, SR), [samples])
  const grid = useMemo(() => normalized(mel), [mel])
  const tile = useMemo(() => shrink(grid, 26, 12), [grid])

  const f = scene === 'problem' ? 1 : scene === 'myth' || scene === 'factor' || scene === 'limit' ? Number(factor) : scene === 'case' || scene === 'recap' || scene === 'shape' ? 4 : 1
  const seconds = scene === 'factor' || scene === 'problem' ? LENGTHS[lenIndex] : 10
  useEffect(() => {
    const frames = seconds * 100
    const n = subsampledLength(frames, f)
    setReadouts({ fps: 100 / f, len: n, pairs: n * n })
  }, [f, seconds, setReadouts])

  const live = { playing, stepKey: stepIndex, tile }

  if (scene === 'problem') return <Problem mel={mel} lenIndex={lenIndex} setLenIndex={setLenIndex} {...live} />
  if (scene === 'myth')
    return (
      <div className="fx-scene">
        <FrontEnd {...live} factor={Number(factor)} height={108} label={`The features pass through ${Math.log2(Number(factor))} stride-2 layers on the way to the encoder.`} />
        <Stack grid={grid} factor={Number(factor)} stepIndex={stepIndex} playing={false} />
        <Controls>
          <Segmented label="Fewer frames by" value={factor} onChange={setFactor} options={FACTORS.map(v => ({ value: v, label: `${v}×` }))} />
        </Controls>
      </div>
    )
  if (scene === 'kernel' || scene === 'stride' || scene === 'check-overlap') return <Kernel grid={grid} stride={scene === 'kernel' ? 1 : 2} {...live} />
  if (scene === 'stack' || scene === 'predict') return <Stacked grid={grid} {...live} animate={scene === 'stack'} />
  if (scene === 'factor')
    return (
      <div className="fx-scene">
        <FrontEnd {...live} factor={Number(factor)} active={5} badge={`${formatPairs(subsampledLength(LENGTHS[lenIndex] * 100, Number(factor)) ** 2)} pairs`} badgeTone="pink" height={94} label={`The features of ${fmtLen(LENGTHS[lenIndex])} of audio pass through ${Math.log2(Number(factor))} stride-2 layers.`} />
        <AttentionCost seconds={LENGTHS[lenIndex]} factor={Number(factor)} />
        <Controls>
          <Segmented label="Subsampling" value={factor} onChange={setFactor} options={FACTORS.map(v => ({ value: v, label: `${v}×` }))} />
          <Slider label="Audio length" min={0} max={LENGTHS.length - 1} value={lenIndex} onChange={setLenIndex} format={i => fmtLen(LENGTHS[i])} />
        </Controls>
      </div>
    )
  if (scene === 'shape') return <Shapes stepIndex={stepIndex} playing={playing} />
  if (scene === 'limit') return <Limit factor={factor} setFactor={setFactor} {...live} />
  if (scene === 'case' || scene === 'check-fps') return <Case {...live} />
  return <Recap {...live} />
}

interface Live {
  tile: number[][]
  playing: boolean
  stepKey: unknown
}

function Problem({ mel, lenIndex, setLenIndex, ...live }: Live & { mel: ReturnType<typeof logMel>; lenIndex: number; setLenIndex: (i: number) => void }) {
  const seconds = LENGTHS[lenIndex]
  const frames = seconds * 100
  return (
    <div className="fx-scene">
      <FrontEnd {...live} factor={1} bare active={5} badge={`${formatPairs(frames * frames)} pairs`} badgeTone="orange" height={132} label={`${fmtLen(seconds)} of features, ${formatNumber(frames)} frames, go straight into the encoder: ${formatPairs(frames * frames)} attention pairs.`} />
      <p className="kit-hint">The tile is {(mel.nFrames / 100).toFixed(2)} s of log-mel features: {mel.nFrames} columns of 80 bands, one every 10 ms. The encoder must read every one.</p>
      <Controls>
        <Slider label="Audio length" min={0} max={LENGTHS.length - 1} value={lenIndex} onChange={setLenIndex} format={i => `${fmtLen(LENGTHS[i])} · ${formatNumber(LENGTHS[i] * 100)} frames`} />
      </Controls>
    </div>
  )
}

const KT = 16
const KF = 10
const KF0 = 14
const KT0 = 18

function Kernel({ grid, stride, tile, playing, stepKey }: Live & { grid: number[][]; stride: 1 | 2 }) {
  const reduced = useReducedMotion()
  const patch = useMemo(() => crop(grid, KT0, KT, KF0, KF), [grid])
  const outT = stride === 2 ? KT / 2 : KT
  const outF = stride === 2 ? KF / 2 : KF
  const out = useMemo(() => {
    if (stride === 2) return strideConv(patch)
    // Stride 1: the same averaging kernel, but at every position.
    return patch.map((_, t) => patch[0].map((_, f) => {
      let s = 0
      let n = 0
      for (let dt = -1; dt <= 1; dt++)
        for (let df = -1; df <= 1; df++) {
          const v = patch[t + dt]?.[f + df]
          if (v !== undefined) {
            s += v
            n++
          }
        }
      return s / n
    }))
  }, [patch, stride])
  const total = outT * outF
  const t = usePlayhead({ key: stepKey, playing, duration: stride === 2 ? 9000 : 12000, loop: true })
  const k = reduced ? total - 1 : Math.min(total - 1, Math.floor(t * total))
  // Walk along time first, one feature row at a time, from the top row down.
  const ot = k % outT
  const of = outF - 1 - Math.floor(k / outT)
  const centreT = ot * stride
  const centreF = of * stride
  const inCells = toCells(patch)
  const outCells = toCells(out, (tt, ff) => ((outF - 1 - ff) * outT + tt > k ? 'empty' : undefined))
  const cell = 12
  return (
    <div className="fx-scene">
      <FrontEnd tile={tile} playing={playing} stepKey={stepKey} factor={stride === 2 ? 2 : 1} active={1} height={88} label={`The first convolution is lit. With stride ${stride} it keeps ${stride === 2 ? 'half the' : 'all'} frames.`} />
      <div className="fx-row">
        <Figure label={`Input · ${KT} frames × ${KF} bands · outlined: what the kernel reads`}>
          <CellGrid cells={inCells} cellW={cell} cellH={cell} label="A small crop of the features, 16 frames by 10 mel bands, with a 3 by 3 patch outlined." outline={[[KF - 1 - centreF - 1, centreT - 1, 3, 3]]} />
        </Figure>
        <Figure label={`Output · ${outT} × ${outF} · ${stride === 2 ? 'one cell per 2 × 2 of input' : 'one cell per input cell'}`}>
          <CellGrid cells={outCells} cellW={cell * stride + (stride - 1)} cellH={cell * stride + (stride - 1)} label={`The output grid, ${outT} by ${outF} cells, filling in one cell at a time.`} outline={[[outF - 1 - of, ot, 1, 1]]} />
        </Figure>
      </div>
      <p className="kit-hint" aria-live="polite">
        Position {k + 1} of {total}: 9 cells times 9 weights, added up. Next it moves {stride} {stride === 1 ? 'cell' : 'cells'} along.
      </p>
    </div>
  )
}

const RATES = ['100', '50', '25', '12.5']

function Stack({ grid, factor, stepIndex, playing }: { grid: number[][]; factor: number; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const input = useMemo(() => crop(grid, 40, 64), [grid])
  const layers = useMemo(() => {
    const out = [input]
    for (let i = 0; i < 3; i++) out.push(strideConv(out[out.length - 1]))
    return out
  }, [input])
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000 })
  const shown = playing && !reduced ? Math.min(3, Math.floor(t * 4)) : Math.log2(factor)
  return (
    <div className="fx-row fx-row-4">
      {layers.map((g, i) => {
        const cw = 4 * 2 ** i
        const active = i <= shown
        return (
          <Figure key={i} label={i === 0 ? 'Input · 100/s' : `${i} stride-2 · ${RATES[i]}/s`} caption={`${g.length} × ${g[0].length}, the same 0.64 s.`}>
            <div className={`sub-panel${i === Math.min(shown, 3) ? ' is-on' : ''}`} style={{ opacity: active ? 1 : 0.18 }}>
              <CellGrid cells={toCells(g)} cellW={cw} cellH={1.4 * 2 ** i} gap={0} label={`The features after ${i} stride-2 convolutions: ${g.length} frames by ${g[0].length} bands.`} />
            </div>
          </Figure>
        )
      })}
    </div>
  )
}

/** The machine switches its layers on one by one, and the grids below follow. */
function Stacked({ grid, tile, playing, stepKey, animate }: Live & { grid: number[][]; animate: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing: playing && animate, duration: 6000 })
  const shown = animate && playing && !reduced ? Math.min(3, Math.floor(t * 4)) : 3
  return (
    <div className="fx-scene">
      <FrontEnd tile={tile} playing={playing} stepKey={stepKey} factor={2 ** shown} active={shown > 0 ? shown : -1} height={125} label={`${shown} of 3 stride-2 layers switched on: ${RATES[shown]} frames a second reach the encoder.`} />
      <Stack grid={grid} factor={2 ** shown} stepIndex={stepKey as number} playing={false} />
    </div>
  )
}

function AttentionCost({ seconds, factor }: { seconds: number; factor: number }) {
  const frames = seconds * 100
  const rows = [1, 2, 4, 8].map(f => {
    const n = subsampledLength(frames, f)
    return { f, n, pairs: n * n }
  })
  return (
    <Figure label={`Attention pairs for ${fmtLen(seconds)} of audio · pairs = frames² · bar length to scale`}>
      <Bars
        items={rows.map(r => ({ key: String(r.f), label: `${r.f}× · ${fmtFps(100 / r.f)}/s`, value: r.pairs, tone: r.f === factor ? 'accent' : 'mute', text: `${formatNumber(r.n)} frames · ${formatPairs(r.pairs)}` }))}
        labelWidth={110}
        label={`Attention pairs for each subsampling factor, ${fmtLen(seconds)} of audio.`}
      />
    </Figure>
  )
}

function formatPairs(p: number) {
  if (p >= 1e9) return `${(p / 1e9).toFixed(p >= 1e10 ? 0 : 1)} billion`
  if (p >= 1e6) return `${(p / 1e6).toFixed(p >= 1e7 ? 0 : 1)} million`
  return formatNumber(p)
}

const SHAPES: { label: string; shape: string; w: number; d: number; h: number; tone: IsoTone }[] = [
  { label: 'features', shape: '[T, 80]', w: 2.6, d: 2.1, h: 0.2, tone: 'pink' },
  { label: 'conv 1', shape: '[144, T/2, 40]', w: 1.4, d: 1.1, h: 1.5, tone: 'blue' },
  { label: 'conv 2', shape: '[144, T/4, 20]', w: 0.8, d: 0.6, h: 1.5, tone: 'blue' },
  { label: 'flatten', shape: '[T/4, 2 880]', w: 0.8, d: 0.25, h: 2.2, tone: 'sand' },
  { label: 'linear', shape: '[T/4, 144]', w: 0.8, d: 0.25, h: 1, tone: 'green' },
]
const ICONS = [Binary, Grid3x3, Grid3x3, Rows3, Rows3]

/** The tensor at each station, drawn to its shape: time runs along the width, bands into the depth, channels up. */
function Shapes({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const active = reduced ? SHAPES.length - 1 : Math.floor(t * SHAPES.length)
  const GAP = 3.4
  const pos = (i: number) => ({ x: i * GAP, y: -i * GAP })
  const params = subsamplingParams(144, 4)
  return (
    <div className="fx-scene">
      <Figure label="The shapes inside Conv2dSubsampling · sfs tiny size" caption="Time and bands halve at each convolution. The 144 channels hold what the kernels found.">
        <IsoStage width={640} height={260} unit={24} fit pad={10} label="Tensor shapes through two stride-2 convolutions, a flatten and a linear layer.">
          <IsoBounds points={[[0, 2.1, 0], [0, 0, 3.4], [4 * GAP + 0.8, -4 * GAP, 3.4], [4 * GAP + 0.8, -4 * GAP + 0.3, 0]]} pad={20} />
          {SHAPES.map((s, i) => (
            <IsoBlock key={s.label} {...pos(i)} w={s.w} d={s.d} h={s.h} tone={s.tone} sublabel={s.label} active={i === active} />
          ))}
          {SHAPES.slice(1).map((s, i) => {
            const a = { ...pos(i), w: SHAPES[i].w, d: SHAPES[i].d, h: SHAPES[i].h }
            const b = { ...pos(i + 1), w: s.w, d: s.d, h: s.h }
            const r = { from: boxAnchor(a, 'out', 0.1), to: boxAnchor(b, 'in', 0.1), elbow: 'x' as const }
            return (
              <g key={i}>
                <IsoWire {...r} tone="blue" active={i + 1 === active} />
                <Packets {...r} tone="blue" shape="square" size={3.4} count={2} playing={playing} stepKey={stepIndex} duration={1500} />
              </g>
            )
          })}
          {SHAPES.map((s, i) => (
            <IsoBadge key={`b${i}`} at={[pos(i).x + s.w / 2, pos(i).y + s.d / 2, s.h]} dy={-18} value={s.shape} tone={i === active ? 'green' : undefined} icon={ICONS[i]} />
          ))}
          <IsoBadge at={[2 * GAP, -2 * GAP, 3.4]} dy={-14} value={`${formatNumber(params)} weights`} tone="blue" />
        </IsoStage>
      </Figure>
    </div>
  )
}

const PHRASE = 'hello world'

function Limit({ factor, setFactor, ...live }: Live & { factor: Factor; setFactor: (f: Factor) => void }) {
  const [dur, setDur] = useState(10)
  const seconds = dur / 10
  const f = Number(factor)
  const frames = Math.floor(seconds * (100 / f))
  // CTC needs a frame per letter, plus a blank between two equal letters in a row.
  const letters = [...PHRASE]
  const repeats = letters.filter((c, i) => i > 0 && c === letters[i - 1]).length
  const needed = letters.length + repeats
  const fits = frames >= needed
  const show = Math.min(frames, 40)
  return (
    <div className="fx-scene">
      <FrontEnd {...live} factor={f} active={5} badge={`${frames} frames · ${needed} needed`} badgeTone={fits ? 'green' : 'orange'} height={78} label={`"${PHRASE}" spoken in ${seconds.toFixed(1)} s leaves ${frames} frames after ${f}× subsampling; ${needed} are needed.`} />
      <TokenRow tokens={letters} label="The letters of hello world." />
      <FrameStrip
        frames={Array.from({ length: show }, (_, i) => ({ label: String(i + 1), value: i < needed ? 0.45 : 0.1 }))}
        caption={`${frames} frames at ${fmtFps(100 / f)} per second${frames > show ? ` (first ${show} shown)` : ''} · ${fits ? 'enough, every letter gets a frame' : 'too few, letters would be dropped'}`}
        cellWidth={frames > 30 ? 13 : 22}
        label={`${frames} encoder frames for this phrase.`}
      />
      <Controls>
        <Segmented label="Subsampling" value={factor} onChange={setFactor} options={FACTORS.map(v => ({ value: v, label: `${v}×` }))} />
        <Slider label="Spoken in" min={4} max={20} value={dur} onChange={setDur} format={v => `${(v / 10).toFixed(1)} s`} hint="Faster speech means fewer frames for the same letters." />
      </Controls>
    </div>
  )
}

const MODELS: { name: string; how: string; factor: number }[] = [
  { name: 'Whisper', how: 'Two 1-D convolutions, the second with stride 2', factor: 2 },
  { name: 'Conformer', how: 'Downsamples 4× at the input', factor: 4 },
  { name: 'FastConformer (Parakeet)', how: 'Downsamples 8× with depthwise-separable convolutions', factor: 8 },
]

function Case(live: Live) {
  const [pick, setPick] = useState(2)
  const m = MODELS[pick]
  return (
    <div className="fx-scene">
      <FrontEnd {...live} factor={m.factor} active={5} badge={`${m.name.split(' ')[0]} · ${fmtFps(100 / m.factor)}/s`} badgeTone="blue" height={92} label={`${m.name}: ${m.how}. ${fmtFps(100 / m.factor)} frames a second reach the encoder.`} />
      <Figure label="One second of audio as encoder frames · click a model" caption={<>Sources: <Cite bare to={['models:W1', 'models:P6']} />.</>}>
        <div className="sub-cases" role="group" aria-label="Pick a model">
          {MODELS.map((x, i) => (
            <button key={x.name} type="button" className={`sub-case${i === pick ? ' is-on' : ''}`} aria-pressed={i === pick} onClick={() => setPick(i)}>
              <span className="sub-case-name">
                {x.name.split(' ')[0]} · {x.factor}× · {fmtFps(100 / x.factor)}/s
              </span>
              <FrameStrip frames={Array.from({ length: Math.floor(100 / x.factor) }, () => ({ value: 0.35 }))} cellWidth={Math.floor(420 / Math.floor(100 / x.factor)) - 2} label={`One second of audio as ${fmtFps(100 / x.factor)} encoder frames.`} />
            </button>
          ))}
        </div>
      </Figure>
    </div>
  )
}

const RECAP_TEXT = [
  { label: 'Features', text: '80 log-mel bands, 100 frames a second.' },
  { label: 'Conv s2', text: 'A 3 × 3 kernel that jumps 2 halves time and bands.' },
  { label: 'Conv s2', text: 'A second layer halves them again: 25 a second.' },
  { label: 'Linear', text: 'Channels × bands fold into one vector per frame.' },
  { label: 'Encoder', text: 'Attention has 16 times fewer pairs to compare.' },
]

function Recap(live: Live) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: live.stepKey, playing: live.playing, duration: 6000, loop: true })
  const active = reduced ? -1 : Math.floor(t * RECAP_TEXT.length)
  const station = [0, 1, 2, 4, 5][active] ?? -1
  return (
    <div className="fx-scene">
      <FrontEnd {...live} factor={4} active={station} badge="62 500 pairs · 10 s" badgeTone="green" height={118} label="Subsampling start to finish: features, two stride-2 convolutions, a linear layer, then the encoder at 25 frames a second." />
      <ol className="fx-steps">
        {RECAP_TEXT.map((r, i) => (
          <li key={i} className={i === active ? 'is-active' : ''}>
            <span className="label">{r.label}</span> {r.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
