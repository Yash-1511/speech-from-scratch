import { Bars, Figure } from '../../ui'
import { MEASURED } from '../../lessons/ship/quantization/measured'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const SIZE = see('ship/quantization', 1, 'Every weight is 32 bits')
const LEVELS = see('ship/quantization', 4, 'Round to 256 levels')
const BITS = see('ship/quantization', 5, 'How few bits?')
const DYNAMIC = see('ship/quantization', 6, 'int8 in PyTorch')
const ONNX = see('ship/quantization', 11, 'ONNX: the graph on its own')
const MEASURE = see('ship/quantization', 9, 'Measured on a laptop')
const ACCURACY = see('ship/quantization', 12, 'Did accuracy change?')

const ROWS = MEASURED.tiny
const NAMES: Record<string, string> = { 'pytorch float32': 'PyTorch float32', 'pytorch int8': 'PyTorch int8', 'onnx float32': 'ONNX float32', 'onnx int8': 'ONNX int8' }

/** Which measured rows each option leads to. */
const PICKS: Record<string, string[]> = {
  onnx: ['onnx float32', 'onnx int8'],
  threads: ['pytorch int8'],
  four: ['pytorch int8'],
  drop: ['pytorch float32'],
}

function Fig({ choice }: FigureProps) {
  const picked = choice ? (PICKS[choice] ?? []) : ['pytorch float32', 'pytorch int8']
  const tone = (name: string) => (picked.includes(name) ? ('accent' as const) : ('mute' as const))
  const ms = (name: string) => ROWS.find(r => r.name === name)!.ms
  const text =
    choice === 'onnx'
      ? `ONNX float32 runs a window in ${ms('onnx float32')} ms instead of ${ms('pytorch float32')}. ONNX int8 is nearly as fast and under half the size.`
      : choice === 'four'
        ? 'Fewer bits make the file smaller and the rounding error bigger. Nothing here says it would run faster on this processor.'
        : choice === 'drop'
          ? `Back to ${ms('pytorch float32')} ms and the full 18.8 MB. You give up the smaller file and gain nothing in speed.`
          : choice === 'threads'
            ? 'The measurement already used 4 threads for every version. int8 was slower with the same threads.'
            : `int8 shrank the file from ${ROWS[0].mb} to ${ROWS[1].mb} MB, and took ${ms('pytorch int8')} ms per window instead of ${ms('pytorch float32')}.`
  return (
    <>
      <Figure label="sfs-tiny on one 4-second window · speed" caption="Milliseconds per window. Shorter is faster.">
        <Bars max={32} labelWidth={140} format={v => `${v} ms`} items={ROWS.map(r => ({ key: r.name, label: NAMES[r.name], value: r.ms, tone: tone(r.name) }))} label={`Time per window for each version. ${text}`} />
      </Figure>
      <Figure label="Size on disk">
        <Bars max={24} labelWidth={140} format={v => `${v} MB`} items={ROWS.map(r => ({ key: r.name, label: NAMES[r.name], value: r.mb, tone: tone(r.name) }))} label="File size for each version." />
      </Figure>
      <Result good={choice === 'onnx' ? true : choice === 'drop' ? undefined : false}>{text}</Result>
      <p className="sx-src">Measured in the quantization lesson: {MEASURED.machine}.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your laptop app runs sfs-tiny in PyTorch. You applied dynamic int8 quantization, expecting it to run faster.</p>
      <p>The file went from 18.8 MB to 7.1 MB. Each 4-second window now takes 29.6 ms instead of 25.3 ms.</p>
    </>
  ),
  ask: 'What do you do next?',
  options: [
    {
      id: 'onnx',
      label: 'Export to ONNX and run it with onnxruntime, then measure both float32 and int8',
      verdict: 'right',
      why: (
        <p>
          Whether int8 runs faster depends on the processor’s integer instructions, and on this laptop it did not. ONNX did: the runtime plans the whole graph ahead and ran the same float32 weights several times faster. Pick the version from
          your own measurements, and check its WER on your test set.
        </p>
      ),
      see: [ONNX, MEASURE, ACCURACY],
    },
    {
      id: 'four',
      label: 'Go further: 4 bits instead of 8',
      verdict: 'wrong',
      why: <p>Each bit you remove doubles the gap between levels, so the rounding error grows. It makes the file smaller. It does not make this processor faster at the arithmetic.</p>,
      see: [BITS, LEVELS],
    },
    {
      id: 'drop',
      label: 'Drop int8 and release the float32 PyTorch model',
      verdict: 'partly',
      why: <p>It is the faster of the two PyTorch versions here. But int8 is 2.6 times smaller, which matters for a download, and neither is the fastest option you have.</p>,
      see: [SIZE, MEASURE],
    },
    {
      id: 'threads',
      label: 'Give PyTorch more threads so int8 runs faster',
      verdict: 'wrong',
      why: <p>All four versions were timed with the same 4 threads. Dynamic quantization also turns each input into int8 on the fly, and convolutions stay in float32. That extra work is still there with more threads.</p>,
      see: [DYNAMIC],
    },
  ],
  Figure: Fig,
  takeaway: <p>Smaller is not always faster. Measure size, speed and WER on the machine you will run on, then release the smallest version whose numbers you accept.</p>,
  see: [LEVELS, ONNX, MEASURE],
}

export default exercise
