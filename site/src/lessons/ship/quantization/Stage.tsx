import { useEffect, useMemo, useState } from 'react'
import { Calculator, HardDrive, Timer } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, LinePlot, Matrix, Segmented, Slider, Verdicts, usePlayhead, useReducedMotion } from '../../../ui'
import { OnnxMachine, QuantMachine, RecapCards, Shelf, Split } from '../_shared/machines'
import { Scene, Source, fmt } from '../../data/_shared/charts'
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
        <QuantMachine bits={8} before={`${fmt(PARAMS)} × 4 bytes`} after="1 byte each" playing={playing} stepKey={stepIndex} height={170} label={`The tiny model's ${fmt(PARAMS)} weights as a block 32 bits tall, the rounder, and the int8 block a quarter the height.`} />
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
        <Split
          lean="object"
          left={<QuantMachine bits={bits} before={MB(PARAMS * 4)} after={MB((PARAMS * bits) / 8)} playing={playing} stepKey={stepIndex} width={400} height={180} unit={16} label={`Rounding to ${bits} bits: the block shrinks from ${MB(PARAMS * 4)} to ${MB((PARAMS * bits) / 8)}.`} />}
        >
          <Controls>
            <Slider label="Bits per weight" min={2} max={8} value={bits} onChange={setBits} format={b => `${b} bits`} />
          </Controls>
          <Verdicts items={[{ label: 'Average rounding error', text: `${err.toExponential(1)}, ${((err / MAX_ABS) * 100).toFixed(2)}% of the largest weight` }]} />
        </Split>
        <Figure label={`${bits} bits · ${2 ** bits} levels, ${scale.toFixed(4)} apart`} caption={bits <= 4 ? 'Blue stems: the levels the sand weights round to (a quarter height). Few levels: most weights move a long way.' : 'Blue stems: the levels the sand weights round to. Many levels: each weight moves only a little.'}>
          <WeightHistogram bits={bits} label={`The weight histogram with the ${2 ** bits} quantization levels drawn as stems.`} />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'int8') {
    const fp = variant(MEASURED.tiny, 'pytorch float32')
    const q8 = variant(MEASURED.tiny, 'pytorch int8')
    return (
      <Scene>
        <Figure label="The tiny model saved to disk · block heights to scale" caption={`Only the Linear layers become int8. Convolutions, normalisation and biases stay float32, so the file shrinks ${(fp.mb / q8.mb).toFixed(1)} times rather than 4. The sand block is arithmetic, not measured.`}>
          <Shelf
            items={[
              { label: 'float32', value: fp.mb, text: `${fp.mb.toFixed(1)} MB`, tone: 'blue', icon: HardDrive },
              { label: 'int8 Linear layers', value: q8.mb, text: `${q8.mb.toFixed(1)} MB`, tone: 'green', icon: HardDrive },
              { label: 'every weight int8', value: PARAMS / 1e6, text: `${(PARAMS / 1e6).toFixed(1)} MB`, tone: 'sand', icon: Calculator },
            ]}
            height={230}
            label={`Tiny model size: ${fp.mb} MB as float32, ${q8.mb} MB with int8 Linear layers, ${(PARAMS / 1e6).toFixed(1)} MB if every weight were int8.`}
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
    const view = scene === 'predict' ? 'size' : shownView
    return (
      <Scene>
        {scene === 'measured' && (
          <Controls>
            <Segmented label="Show" value={view} onChange={setView} options={[{ value: 'size', label: 'File size' }, { value: 'speed', label: 'Time for 4 s of audio' }]} />
          </Controls>
        )}
        <Figure label={`Tiny model, four ways · block height is ${view === 'size' ? 'megabytes on disk' : 'milliseconds per 4 s window'}`} caption={`Measured with sfs.export.measure_variants on ${MEASURED.machine}. Times are for this laptop only.`}>
          <Shelf
            items={rows.map(r => ({
              label: r.name,
              value: view === 'size' ? r.mb : r.ms,
              tone: r.name.startsWith('onnx') ? ('pink' as const) : r.name.endsWith('int8') ? ('green' as const) : ('blue' as const),
              icon: view === 'size' ? HardDrive : Timer,
              text: view === 'size' ? `${r.mb} MB` : `${r.ms} ms · ${(base.ms / r.ms).toFixed(1)}× ${r.ms <= base.ms ? 'faster' : 'slower'}`,
            }))}
            height={330}
            label={`Tiny model ${view === 'size' ? 'file size' : 'speed'} in PyTorch and ONNX, float32 and int8.`}
          />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'accuracy') {
    const rows = MEASURED.tone
    return (
      <Scene>
        <Figure label="The trained tone model · 40 test clips · one transcript sheet per version" caption="All four versions write exactly the same text on every test clip.">
          <Shelf
            sheets
            items={rows.map(r => ({ label: `${r.name} · ${r.mb.toFixed(2)} MB`, value: 1, tone: 'green' as const, text: `${(r.wer * 100).toFixed(1)}% WER · same text` }))}
            height={200}
            label="Word error rate of the tone model: 0 percent in all four versions, which write the same text."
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

  return <RecapScene stepIndex={stepIndex} playing={playing} />
}

const RECAP = [
  { label: 'Train', text: 'Training needs full precision for small gradient steps.' },
  { label: 'Quantize', text: 'Round each weight to one of 256 levels with one scale.' },
  { label: 'Export', text: 'Save the graph, so no Python model code is needed.' },
  { label: 'Measure', text: 'Check size, speed and WER on your own hardware and test set.' },
  { label: 'Release', text: 'Pick the cheapest version whose WER you can accept.' },
]

function RecapScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const at = reduced ? 1 : Math.floor(t * RECAP.length)
  return (
    <Scene>
      <Figure label="Smaller and faster" caption="Every step after training trades a little exactness for size or speed. Measuring tells you what it cost.">
        {at === 2 ? (
          <OnnxMachine active={2} playing={playing} stepKey={stepIndex} height={170} label="Export: the graph and its weights saved as model.onnx, run by onnxruntime." />
        ) : (
          <QuantMachine bits={at === 0 ? 32 : 8} before={MB(PARAMS * 4)} after={at === 0 ? MB(PARAMS * 4) : MB(PARAMS)} playing={playing} stepKey={stepIndex} height={170} label="Quantize: the float32 block is rounded to an int8 block a quarter the height." />
        )}
      </Figure>
      <RecapCards items={RECAP} active={at} />
    </Scene>
  )
}

function LevelsScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  // Each loop shows the corner as floats, then divided by the scale, then rounded.
  const phase = reduced ? 2 : Math.min(2, Math.floor(t * 3))
  const { q, scale } = quantize(WEIGHTS, 8)
  const divided = SAMPLE.map(v => v / scale)
  const shown = phase === 0 ? SAMPLE : phase === 1 ? divided : divided.map(Math.round)
  const titles = ['Six by six corner · float32', `The same corner ÷ ${scale.toFixed(5)}`, 'The same corner · int8 integers']
  return (
    <Scene>
      <Split
        lean="even"
        left={<QuantMachine bits={8} before={SAMPLE[0].toFixed(3)} after={String(q[0])} playing={playing} stepKey={stepIndex} width={420} height={190} unit={16} label={`The weight ${SAMPLE[0].toFixed(3)} goes through the rounder: divided by the scale and rounded, it is stored as the integer ${q[0]}.`} />}
      >
        <Figure label={titles[phase]}>
          <Matrix data={corner(shown)} showValues format={v => (phase === 0 ? v.toFixed(3) : phase === 1 ? v.toFixed(1) : String(v))} label="A six by six corner of the weight matrix: as floats, divided by the scale, then rounded to whole numbers." />
        </Figure>
      </Split>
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

function OnnxScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000, loop: true })
  const active = reduced ? 3 : Math.floor(t * 4)
  return (
    <Scene>
      <Figure label="From PyTorch to a file any engine can run" caption="Export traces every operation once and writes the graph with its weights. onnxruntime then runs it with no Python model code.">
        <OnnxMachine active={active} playing={playing} stepKey={stepIndex} height={180} label="The PyTorch model goes through export into model.onnx, the graph with its weights, and onnxruntime runs that file to give log-probs." />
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
