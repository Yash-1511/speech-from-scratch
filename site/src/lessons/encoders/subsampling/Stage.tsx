import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, FrameStrip, IsoArrow, IsoBlock, IsoLabel, IsoStage, Segmented, Slider, Spectrogram, TokenRow, formatNumber, logMel, useReducedMotion, usePlayhead, CellGrid, Verdicts, type SourceKey } from '../../../ui'
import { crop, normalized, strideConv, subsampledLength, toCells } from '../_shared/grids'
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

  const f = scene === 'problem' ? 1 : scene === 'myth' || scene === 'factor' || scene === 'limit' ? Number(factor) : scene === 'case' || scene === 'recap' || scene === 'shape' ? 4 : 1
  const seconds = scene === 'factor' || scene === 'problem' ? LENGTHS[lenIndex] : 10
  useEffect(() => {
    const frames = seconds * 100
    const n = subsampledLength(frames, f)
    setReadouts({ fps: 100 / f, len: n, pairs: n * n })
  }, [f, seconds, setReadouts])

  if (scene === 'problem') return <Problem mel={mel} lenIndex={lenIndex} setLenIndex={setLenIndex} />
  if (scene === 'myth')
    return (
      <div className="fx-scene">
        <Stack grid={grid} factor={Number(factor)} stepIndex={stepIndex} playing={false} />
        <Controls>
          <Segmented label="Fewer frames by" value={factor} onChange={setFactor} options={FACTORS.map(v => ({ value: v, label: `${v}×` }))} />
        </Controls>
      </div>
    )
  if (scene === 'kernel' || scene === 'stride' || scene === 'check-overlap') return <Kernel grid={grid} stride={scene === 'kernel' ? 1 : 2} stepIndex={stepIndex} playing={playing} />
  if (scene === 'stack') return <Stack grid={grid} factor={8} stepIndex={stepIndex} playing={playing} />
  if (scene === 'predict') return <Stack grid={grid} factor={8} stepIndex={stepIndex} playing={false} />
  if (scene === 'factor')
    return (
      <div className="fx-scene">
        <Stack grid={grid} factor={Number(factor)} stepIndex={stepIndex} playing={false} />
        <AttentionCost seconds={LENGTHS[lenIndex]} factor={Number(factor)} />
        <Controls>
          <Segmented label="Subsampling" value={factor} onChange={setFactor} options={FACTORS.map(v => ({ value: v, label: `${v}×` }))} />
          <Slider label="Audio length" min={0} max={LENGTHS.length - 1} value={lenIndex} onChange={setLenIndex} format={i => fmtLen(LENGTHS[i])} />
        </Controls>
      </div>
    )
  if (scene === 'shape') return <Shapes stepIndex={stepIndex} playing={playing} />
  if (scene === 'limit') return <Limit factor={factor} setFactor={setFactor} />
  if (scene === 'case' || scene === 'check-fps') return <Case />
  return <Recap stepIndex={stepIndex} playing={playing} />
}

function Problem({ mel, lenIndex, setLenIndex }: { mel: ReturnType<typeof logMel>; lenIndex: number; setLenIndex: (i: number) => void }) {
  const seconds = LENGTHS[lenIndex]
  const frames = seconds * 100
  return (
    <div className="fx-scene">
      <Figure label={`Log-mel features · ${(mel.nFrames / 100).toFixed(2)} s · ${mel.nFrames} frames × 80 bands`} caption="Every column is one frame, 10 ms apart. A model has to read every one of them.">
        <Spectrogram spec={mel} rows="mel" height={220} valueUnit="log" label="Log-mel spectrogram of a short made-up utterance: hisses, clicks and vowels, 100 frames each second." />
      </Figure>
      <Verdicts
        items={[
          { label: 'One second', text: <span className="fx-big">100 frames</span> },
          { label: fmtLen(seconds), text: <span className="fx-big">{formatNumber(frames)} frames</span> },
          { label: `Attention pairs, ${fmtLen(seconds)}`, text: <span className="fx-big is-accent">{formatPairs(frames * frames)}</span> },
        ]}
      />
      <Controls>
        <Slider label="Audio length" min={0} max={LENGTHS.length - 1} value={lenIndex} onChange={setLenIndex} format={i => fmtLen(LENGTHS[i])} />
      </Controls>
    </div>
  )
}

const KT = 16
const KF = 10
const KF0 = 14
const KT0 = 18

function Kernel({ grid, stride, stepIndex, playing }: { grid: number[][]; stride: 1 | 2; stepIndex: number; playing: boolean }) {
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
  const t = usePlayhead({ key: stepIndex, playing, duration: stride === 2 ? 9000 : 12000, loop: true })
  const k = reduced ? total - 1 : Math.min(total - 1, Math.floor(t * total))
  // Walk along time first, one feature row at a time, from the top row down.
  const ot = k % outT
  const of = outF - 1 - Math.floor(k / outT)
  const centreT = ot * stride
  const centreF = of * stride
  const inCells = toCells(patch)
  const outCells = toCells(out, (tt, ff) => ((outF - 1 - ff) * outT + tt > k ? 'empty' : undefined))
  const scale = stride
  return (
    <div className="fx-scene">
      <div className="fx-row">
        <Figure label={`Input · ${KT} frames × ${KF} bands`} caption="The outlined 3 × 3 patch is what the kernel reads.">
          <CellGrid cells={inCells} cellW={22} cellH={22} label="A small crop of the features, 16 frames by 10 mel bands, with a 3 by 3 patch outlined." outline={[[KF - 1 - centreF - 1, centreT - 1, 3, 3]]} />
        </Figure>
        <Figure label={`Output · ${outT} × ${outF}`} caption={stride === 2 ? 'Each output cell stands for a 2 × 2 area of input.' : 'One output cell for every input cell.'}>
          <CellGrid cells={outCells} cellW={22 * scale + (scale - 1)} cellH={22 * scale + (scale - 1)} label={`The output grid, ${outT} by ${outF} cells, filling in one cell at a time.`} outline={[[outF - 1 - of, ot, 1, 1]]} />
        </Figure>
      </div>
      <p className="kit-hint" aria-live="polite">
        Position {k + 1} of {total}: the kernel multiplies the 9 cells by its 9 weights and adds them up. Next it moves {stride} {stride === 1 ? 'cell' : 'cells'} along.
      </p>
    </div>
  )
}

const LAYER_COLORS = ['100', '50', '25', '12.5']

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
        const cw = 4.5 * 2 ** i
        const active = i <= shown
        return (
          <Figure key={i} label={i === 0 ? 'Input · 100 frames/s' : `After ${i} stride-2 ${i === 1 ? 'layer' : 'layers'} · ${LAYER_COLORS[i]} frames/s`} caption={`${g.length} frames × ${g[0].length} bands, the same 0.64 s.`}>
            <div style={{ opacity: active ? 1 : 0.18, transition: 'opacity 0.3s' }}>
              <CellGrid cells={toCells(g)} cellW={cw} cellH={1.5 * 2 ** i} gap={0} label={`The features after ${i} stride-2 convolutions: ${g.length} frames by ${g[0].length} bands.`} />
            </div>
          </Figure>
        )
      })}
    </div>
  )
}

function AttentionCost({ seconds, factor }: { seconds: number; factor: number }) {
  const frames = seconds * 100
  const rows = [1, 2, 4, 8].map(f => {
    const n = subsampledLength(frames, f)
    return { f, n, pairs: n * n }
  })
  const max = rows[0].pairs
  return (
    <Figure label={`Attention cost for ${fmtLen(seconds)} of audio · pairs = frames²`} caption="Halve the frames and the pairs drop to a quarter. 8× subsampling leaves 1/64 of the work.">
      <div className="sub-bars">
        {rows.map(r => (
          <div key={r.f} className={`sub-bar${r.f === factor ? ' is-on' : ''}`}>
            <span className="sub-bar-label">{r.f}× · {fmtFps(100 / r.f)}/s</span>
            <span className="sub-bar-track">
              <span className="sub-bar-fill" style={{ width: `${Math.max(0.4, (r.pairs / max) * 100)}%` }} />
            </span>
            <span className="sub-bar-value tabular">{formatNumber(r.n)} frames · {formatPairs(r.pairs)} pairs</span>
          </div>
        ))}
      </div>
    </Figure>
  )
}

function formatPairs(p: number) {
  if (p >= 1e9) return `${(p / 1e9).toFixed(p >= 1e10 ? 0 : 1)} billion`
  if (p >= 1e6) return `${(p / 1e6).toFixed(p >= 1e7 ? 0 : 1)} million`
  return formatNumber(p)
}

const SHAPES = [
  { label: 'Features', shape: '[T, 80]', w: 4, d: 3.2, h: 0.25, sub: '1 channel' },
  { label: 'Conv 1', shape: '[144, T/2, 40]', w: 2, d: 1.6, h: 1.6, sub: '144 channels' },
  { label: 'Conv 2', shape: '[144, T/4, 20]', w: 1, d: 0.8, h: 1.6, sub: '144 channels' },
  { label: 'Flatten', shape: '[T/4, 2 880]', w: 1, d: 0.3, h: 2.4, sub: '144 × 20' },
  { label: 'Linear', shape: '[T/4, 144]', w: 1, d: 0.3, h: 1, sub: 'd_model' },
]

function Shapes({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const active = reduced ? -1 : Math.floor(t * SHAPES.length)
  const GAP = 3.6
  const params = subsamplingParams(144, 4)
  return (
    <div className="fx-scene">
      <Figure label="The shapes inside Conv2dSubsampling · sfs tiny size" caption="Time and frequency both halve at each layer. Channels hold what the kernels found.">
        <IsoStage width={680} height={250} unit={22} origin={[100, 140]} label="Tensor shapes through two stride-2 convolutions, a flatten and a linear layer.">
          {SHAPES.slice(1).map((_, i) => (
            <IsoArrow key={i} from={[i * GAP + SHAPES[i].w + 0.2, -i * GAP + 0.2, 0.3]} to={[(i + 1) * GAP - 0.1, -(i + 1) * GAP + 0.6, 0.3]} active={i + 1 === active} />
          ))}
          {SHAPES.map((s, i) => (
            <IsoBlock key={s.label} x={i * GAP} y={-i * GAP} w={s.w} d={s.d} h={s.h} sublabel={s.shape} active={i === active} tone={i === SHAPES.length - 1 ? 'accent' : i === 0 ? 'data' : 'paper'} />
          ))}
          {SHAPES.map((s, i) => (
            <IsoLabel key={`l${i}`} at={[i * GAP + s.w / 2, -i * GAP + s.d / 2, s.h + 0.9]} tone={i === active ? 'accent' : 'soft'}>
              {s.label}
            </IsoLabel>
          ))}
        </IsoStage>
      </Figure>
      <Verdicts
        items={[
          { label: 'Time', text: '100 → 50 → 25 frames per second' },
          { label: 'Frequency', text: '80 → 40 → 20 bands' },
          { label: 'Parameters', text: <span className="tabular">{formatNumber(params)}, computed from sfs tiny</span> },
        ]}
      />
    </div>
  )
}

const PHRASE = 'hello world'

function Limit({ factor, setFactor }: { factor: Factor; setFactor: (f: Factor) => void }) {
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
      <Figure label={`“${PHRASE}” · ${letters.length} letters · spoken in ${seconds.toFixed(1)} s`}>
        <TokenRow tokens={letters} label="The letters of hello world." />
      </Figure>
      <FrameStrip
        frames={Array.from({ length: show }, (_, i) => ({ label: String(i + 1), value: i < needed ? 0.45 : 0.1 }))}
        caption={`${frames} frames at ${fmtFps(100 / f)} per second${frames > show ? ` (first ${show} shown)` : ''}`}
        cellWidth={frames > 30 ? 16 : 24}
        label={`${frames} encoder frames for this phrase.`}
      />
      <Verdicts
        items={[
          { label: 'Frames needed', text: <span className="tabular">{needed}: one per letter, plus a blank between the two l's</span> },
          { label: 'Frames you have', text: <span className={`fx-big${fits ? '' : ' is-accent'}`}>{frames}</span> },
          { label: 'Verdict', text: fits ? 'Enough room. Every letter gets a frame.' : 'Too few frames. Letters would have to be dropped.' },
        ]}
      />
      <Controls>
        <Segmented label="Subsampling" value={factor} onChange={setFactor} options={FACTORS.map(v => ({ value: v, label: `${v}×` }))} />
        <Slider label="Spoken in" min={4} max={20} value={dur} onChange={setDur} format={v => `${(v / 10).toFixed(1)} s`} hint="Faster speech means fewer frames for the same letters." />
      </Controls>
    </div>
  )
}

const MODELS: { name: string; how: string; factor: number; source: SourceKey[] }[] = [
  { name: 'Whisper', how: 'Two 1-D convolutions, the second with stride 2', factor: 2, source: ['models:W1'] },
  { name: 'Conformer', how: 'Downsamples 4× at the input', factor: 4, source: ['models:P6'] },
  { name: 'FastConformer (Parakeet)', how: 'Downsamples 8× at the input, with depthwise-separable convolutions', factor: 8, source: ['models:P6'] },
]

function Case() {
  return (
    <div className="fx-scene">
      {MODELS.map(m => (
        <Figure key={m.name} label={`${m.name} · ${m.factor}× · one second is ${fmtFps(100 / m.factor)} frames of ${10 * m.factor} ms`} caption={<>{m.how}. Source: <Cite bare to={m.source} />.</>}>
          <FrameStrip frames={Array.from({ length: Math.floor(100 / m.factor) }, () => ({ value: 0.35 }))} cellWidth={Math.floor(560 / Math.floor(100 / m.factor)) - 2} label={`One second of audio as ${fmtFps(100 / m.factor)} encoder frames.`} />
        </Figure>
      ))}
    </div>
  )
}

const STATIONS = [
  { label: 'Features', sub: '100 / s' },
  { label: 'Conv s2', sub: '50 / s' },
  { label: 'Conv s2', sub: '25 / s' },
  { label: 'Linear', sub: 'd_model' },
  { label: 'Encoder', sub: '25 / s' },
]

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000, loop: true })
  const active = reduced ? -1 : Math.floor(t * STATIONS.length)
  const GAP = 3.2
  const SIZE = 2.4
  return (
    <div className="fx-scene">
      <Figure label="Subsampling, start to finish: 100 frames a second in, 25 out">
        <IsoStage width={680} height={190} unit={22} origin={[62, 70]} label="Pipeline: features, two stride-2 convolutions, a linear layer, then the encoder.">
          {STATIONS.slice(1).map((_, i) => (
            <IsoArrow key={i} from={[i * GAP + SIZE, -i * GAP + 0.3, 0.5]} to={[(i + 1) * GAP + 0.3, -(i + 1) * GAP + SIZE, 0.5]} active={i + 1 === active} />
          ))}
          {STATIONS.map((s, i) => (
            <IsoBlock key={i} x={i * GAP} y={-i * GAP} w={SIZE} d={SIZE} h={1} label={s.label} sublabel={s.sub} active={i === active} tone={i === STATIONS.length - 1 ? 'accent' : 'paper'} />
          ))}
        </IsoStage>
      </Figure>
      <ol className="fx-steps">
        {RECAP_TEXT.map((text, i) => (
          <li key={i} className={i === active ? 'is-active' : ''}>
            <span className="label">{STATIONS[i].label}</span> {text}
          </li>
        ))}
      </ol>
    </div>
  )
}

const RECAP_TEXT = [
  '80 log-mel bands, 100 frames a second.',
  'A 3 × 3 kernel that jumps 2 cells halves time and frequency.',
  'A second layer halves them again: 25 frames a second.',
  'Flatten channels and bands into one vector per frame.',
  'Attention now has 16 times fewer pairs to compare.',
]
