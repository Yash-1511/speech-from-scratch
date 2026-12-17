import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, IsoPipeline, Legend, LinePlot, Matrix, PipelineRecap, Segmented, Slider, Verdicts, usePlayhead, useReducedMotion } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow, fmt } from '../../data/_shared/charts'
import '../_shared/ship.css'
import { MEASURED } from './measured'
import { MAX_ABS, WEIGHTS, float32Bits, histogram, intBits, levelCounts, meanAbsError, quantize, variant } from './model'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'histogram', 'check-bytes', 'levels', 'bits', 'int8', 'myth', 'predict', 'measured', 'check-int8', 'onnx', 'accuracy', 'check-onnx', 'recap'] as const
type SceneId = (typeof SCENES)[number]

const LIM = 0.2
const MB = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`
const PARAMS = MEASURED.tinyParams
const SAMPLE = WEIGHTS.slice(0, 6 * 64).filter((_, i) => i % 64 < 6) // the top-left 6 x 6 corner of the 64 x 64 matrix
const corner = (values: readonly number[]) => Array.from({ length: 6 }, (_, r) => values.slice(r * 6, r * 6 + 6) as number[])

function Bits({ bits, signBits = 1, expBits = 0 }: { bits: string; signBits?: number; expBits?: number }) {
  return (
    <span className="sh-bits" aria-hidden="true">
      {bits.split('').map((b, i) => (
        <span key={i} className={i < signBits ? 'is-sign' : i < signBits + expBits ? 'is-exp' : undefined}>
          {b}
        </span>
      ))}
    </span>
  )
}

function WeightHistogram({ bits, label }: { bits: number | null; label: string }) {
  const hist = useMemo(() => histogram(WEIGHTS, LIM, 40), [])
  const levels = useMemo(() => (bits === null ? [] : levelCounts(WEIGHTS, bits)), [bits])
  const binWidth = (2 * LIM) / 40
  const top = Math.max(...hist.map(h => h[1]), ...levels.map(l => l[1] * (bits !== null && bits <= 4 ? 0.25 : 1)))
  return (
    <LinePlot
      frame
      width={640}
      height={210}
      x={[-LIM, LIM]}
      y={[0, top * 1.1]}
      xLabel="weight value"
      yLabel="how many weights"
      series={[{ id: 'float', points: hist.flatMap(([c, n]) => [[c - binWidth / 2, n], [c + binWidth / 2, n]] as [number, number][]), tone: 'soft', fill: true }]}
      stems={levels.map(([v, n]) => ({ x: v, y: bits !== null && bits <= 4 ? n / 4 : n, tone: 'accent' as const }))}
      xTicks={[-0.2, -0.1, 0, 0.1, 0.2].map(v => ({ value: v, label: v.toFixed(1) }))}
      yTicks={[0, Math.round(top / 2), Math.round(top)].map(v => ({ value: v, label: String(v) }))}
      label={label}
    />
  )
}

export function QuantizationStage({ stepIndex, playing }: StageProps) {
  const named: SceneId = SCENES[stepIndex] ?? 'problem'
  // The myth sees the file sizes, as the predict step does. A check shows the figure it asks about once it is answered.
  const scene = named === 'myth' ? 'predict' : named === 'check-bytes' ? 'problem' : named === 'check-int8' || named === 'check-onnx' ? 'measured' : named
  const setReadouts = useReadouts()
  const [bits, setBits] = useState(8)
  const [shownView, setView] = useState<'size' | 'speed'>('speed')

  const shownBits = scene === 'bits' ? bits : scene === 'problem' || scene === 'histogram' ? 32 : 8
  useEffect(() => {
    if (scene === 'recap' || scene === 'onnx') setReadouts({ bits: '—', levels: '—', size: '—' })
    else setReadouts({ bits: shownBits, levels: shownBits === 32 ? 'about 4 billion' : fmt(2 ** shownBits), size: MB((PARAMS * shownBits) / 8) })
  }, [scene, shownBits, setReadouts])

  if (scene === 'problem') {
    const w = WEIGHTS[0]
    const { q } = quantize(WEIGHTS, 8)
    return (
      <Scene>
        <StatRow>
          <Stat value={fmt(PARAMS)} label="weights in the tiny model" />
          <Stat value="4 bytes" label="each one, as a 32-bit float" />
          <Stat value={`${MEASURED.tiny[0].mb} MB`} label="saved file (measured)" tone="accent" />
        </StatRow>
        <Figure label={`One real weight: ${w}`} caption="A 32-bit float spends 1 bit on the sign, 8 on the exponent and 23 on the fraction. The int8 version spends 8 bits in total.">
          <div className="sh-bits-row">
            <span className="label">float32</span>
            <Bits bits={float32Bits(w)} expBits={8} />
          </div>
          <div className="sh-bits-row">
            <span className="label">int8 ({q[0]})</span>
            <Bits bits={intBits(q[0], 8)} />
          </div>
        </Figure>
      </Scene>
    )
  }

  if (scene === 'histogram') {
    return (
      <Scene>
        <Figure label={`${MEASURED.weightsName} · ${fmt(WEIGHTS.length)} weights`} caption={`Every weight lies between ${(-MAX_ABS).toFixed(3)} and ${MAX_ABS.toFixed(3)}. A float32 could store numbers up to about 10^38. Almost all of that range is never used.`}>
          <WeightHistogram bits={null} label="Histogram of 4096 attention weights. They spread between minus 0.19 and plus 0.19." />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'levels') return <LevelsScene stepIndex={stepIndex} playing={playing} />

  if (scene === 'bits') {
    const err = meanAbsError(WEIGHTS, bits)
    const { scale } = quantize(WEIGHTS, bits)
    return (
      <Scene>
        <Controls>
          <Slider label="Bits per weight" min={2} max={8} value={bits} onChange={setBits} format={b => `${b} bits`} />
        </Controls>
        <Figure label={`${bits} bits · ${2 ** bits} levels, ${scale.toFixed(4)} apart`} caption={bits <= 4 ? 'Blue stems are the levels the weights are rounded to (heights shown at a quarter). Few levels, far apart: most weights move a long way.' : 'Blue stems are the levels the weights are rounded to. With many levels each weight moves only a little.'}>
          <WeightHistogram bits={bits} label={`The weight histogram with the ${2 ** bits} quantization levels drawn as stems.`} />
          <Legend items={[{ label: 'float32 weights', tone: 'soft' }, { label: `${bits}-bit levels`, tone: 'accent' }]} />
        </Figure>
        <Verdicts
          items={[
            { label: 'Average rounding error', text: `${err.toExponential(1)}, ${((err / MAX_ABS) * 100).toFixed(2)}% of the largest weight` },
            { label: 'Tiny model at this width', text: `${MB((PARAMS * bits) / 8)} (from ${MB(PARAMS * 4)} as float32)` },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'int8') {
    const fp = variant(MEASURED.tiny, 'pytorch float32')
    const q8 = variant(MEASURED.tiny, 'pytorch int8')
    return (
      <Scene>
        <Figure label="The tiny model saved to disk · measured" caption={`Only the Linear layers become int8. Convolutions, normalisation and biases stay float32, so the file shrinks ${(fp.mb / q8.mb).toFixed(1)} times rather than 4.`}>
          <Bars
            items={[
              { label: 'float32', value: fp.mb, tone: 'ink' },
              { label: 'int8 Linear layers', value: q8.mb, tone: 'accent' },
              { label: 'every weight int8', note: 'arithmetic, not measured', value: (PARAMS * 1) / 1e6, tone: 'mute' },
            ]}
            format={v => `${v.toFixed(1)} MB`}
            labelWidth={170}
            label={`Tiny model size: ${fp.mb} MB as float32, ${q8.mb} MB with int8 Linear layers.`}
          />
        </Figure>
        <Verdicts
          items={[
            { label: 'Weights', text: 'converted once, ahead of time' },
            { label: 'Activations', text: 'converted to int8 for each input as it runs: this is “dynamic” quantization' },
            { label: 'Calibration data', text: 'none needed' },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'onnx') {
    return <OnnxScene stepIndex={stepIndex} playing={playing} />
  }

  if (scene === 'measured' || scene === 'predict') {
    const rows = MEASURED.tiny
    const base = variant(rows, 'pytorch float32')
    const q8 = variant(rows, 'pytorch int8')
    const view = scene === 'predict' ? 'size' : shownView
    return (
      <Scene>
        {scene === 'measured' && (
          <Controls>
            <Segmented label="Show" value={view} onChange={setView} options={[{ value: 'size', label: 'File size' }, { value: 'speed', label: 'Time for 4 s of audio' }]} />
          </Controls>
        )}
        <Figure label={`Tiny model, four ways · ${view === 'size' ? 'megabytes on disk' : 'milliseconds per 4 s window'}`} caption={`Measured with sfs.export.measure_variants on ${MEASURED.machine}. Times are for this laptop only.`}>
          <Bars
            items={rows.map(r => ({
              key: r.name,
              label: r.name,
              value: view === 'size' ? r.mb : r.ms,
              tone: r.name.startsWith('onnx') ? ('data' as const) : ('ink' as const),
              text: view === 'size' ? `${r.mb} MB` : `${r.ms} ms · ${(base.ms / r.ms).toFixed(1)}× ${r.ms <= base.ms ? 'faster' : 'slower'}`,
            }))}
            labelWidth={150}
            label={`Tiny model ${view === 'size' ? 'file size' : 'speed'} in PyTorch and ONNX, float32 and int8.`}
          />
        </Figure>
        {scene === 'measured' && (
          <Verdicts
            items={[
              { label: 'int8', text: `${(base.mb / q8.mb).toFixed(1)} times smaller. On this laptop it ran ${q8.ms <= base.ms ? 'faster' : 'a little slower, not faster'}.` },
              { label: 'ONNX', text: `${(base.ms / variant(rows, 'onnx float32').ms).toFixed(1)} times faster than PyTorch, same float32 weights.` },
            ]}
          />
        )}
      </Scene>
    )
  }

  if (scene === 'accuracy') {
    const rows = MEASURED.tone
    return (
      <Scene>
        <Figure label="The trained tone model · 40 test clips · word error rate" caption="All four versions write exactly the same text on every test clip.">
          <Bars
            items={rows.map(r => ({ key: r.name, label: r.name, value: r.wer * 100, tone: 'data' as const, text: `${(r.wer * 100).toFixed(1)}% WER · ${r.mb.toFixed(2)} MB` }))}
            max={10}
            labelWidth={150}
            label="Word error rate of the tone model: 0 percent in all four versions."
          />
        </Figure>
        <Verdicts
          items={[
            { label: 'Change in WER', text: 'none on this easy task' },
            { label: 'On real speech', text: 'measure it: run compare_variants on your own test set before you release' },
          ]}
        />
      </Scene>
    )
  }

  return (
    <PipelineRecap
      stations={[
        { label: 'Train', sub: 'float32', text: 'Training needs full precision for small gradient steps.' },
        { label: 'Quantize', sub: 'int8', text: 'Round each weight to one of 256 levels with one scale.' },
        { label: 'Export', sub: 'ONNX', text: 'Save the graph, so no Python model code is needed.' },
        { label: 'Measure', sub: 'size · speed · WER', text: 'Check all three on your own hardware and test set.' },
        { label: 'Release', sub: 'smallest that holds', text: 'Pick the cheapest version whose WER you can accept.' },
      ]}
      here={1}
      stepIndex={stepIndex}
      playing={playing}
      label="Smaller and faster"
      caption="Every step after training trades a little exactness for size or speed. Measuring tells you what it cost."
    />
  )
}

function LevelsScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 4000, loop: true })
  const rounded = reduced || t > 0.5 // first half of each loop: divided by the scale, second half: rounded
  const { q, scale } = quantize(WEIGHTS, 8)
  const divided = SAMPLE.map(v => v / scale)
  return (
    <Scene>
      <div className="sh-two">
        <Figure label="Six by six corner · float32">
          <Matrix data={corner(SAMPLE)} showValues format={v => v.toFixed(3)} label="A six by six corner of the weight matrix as floats." />
        </Figure>
        <Figure label={rounded ? 'The same corner · int8 integers' : `The same corner ÷ ${scale.toFixed(5)}`}>
          <Matrix data={corner(rounded ? divided.map(Math.round) : divided)} showValues format={v => (rounded ? String(v) : v.toFixed(1))} label="The same corner divided by the scale, then rounded to whole numbers." />
        </Figure>
      </div>
      <Verdicts
        items={[
          { label: 'Scale', text: `largest |weight| ÷ 127 = ${MAX_ABS.toFixed(4)} ÷ 127 = ${scale.toFixed(5)}` },
          { label: 'Store', text: `${fmt(q.length)} integers from −128 to 127, plus one scale` },
          { label: 'Read back', text: 'weight ≈ scale × integer' },
        ]}
      />
    </Scene>
  )
}

const ONNX_STATIONS = [
  { label: 'PyTorch', sub: 'CTCModel' },
  { label: 'Export', sub: 'torch.onnx' },
  { label: 'model.onnx', sub: 'the graph', tone: 'accent' as const },
  { label: 'Runtime', sub: 'onnxruntime' },
  { label: 'Output', sub: 'log-probs' },
]

function OnnxScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000, loop: true })
  const packet = reduced ? 2 : t * (ONNX_STATIONS.length - 1)
  return (
    <Scene>
      <Figure label="From PyTorch to a file any engine can run" caption="Export traces every operation once and writes the graph with its weights. onnxruntime then runs it with no Python model code.">
        <IsoPipeline stations={ONNX_STATIONS} sublabels packet={packet} active={Math.round(packet)} label="PyTorch model, export, the ONNX file, onnxruntime, output." />
      </Figure>
      <Verdicts
        items={[
          { label: 'Inputs', text: 'features [1, 400, n_mels] and lengths [1]: four seconds, padded' },
          { label: 'Why fixed', text: 'our position code bakes the length into the graph, so the exported size cannot change' },
          { label: 'Check', text: 'ONNX output matches PyTorch to within 0.0001 (tests/test_export.py)' },
        ]}
      />
      <Source>sfs/export.py</Source>
    </Scene>
  )
}
