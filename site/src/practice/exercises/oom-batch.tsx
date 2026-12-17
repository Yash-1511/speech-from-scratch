import { Cite, Figure, StackBar, Verdicts } from '../../ui'
import { GPUS, fmtGb, gb, memory, type GpuName, type MemoryInput } from '../../lessons/training/_shared/memory'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const OOM = see('training/memory', 1, 'Out of memory')
const WEIGHTS = see('training/memory', 3, 'Weights')
const ACTS = see('training/memory', 6, 'Activations')
const FILL = see('training/memory', 8, 'Fill the GPU')
const BF16 = see('training/memory', 10, 'Half the bits: bf16')
const SECONDS = see('training/bucketing', 8, 'Size batches by seconds')
const PICK_GPU = see('build/runpod', 5, 'Pick a GPU')

const CLIP = 15
const YOURS: MemoryInput = { size: 'base', batchSeconds: 64 * CLIP, clipSeconds: CLIP, bf16: false }

function setting(choice: string | null): { input: MemoryInput; gpu: GpuName; name: string } {
  if (choice === 'both') return { input: { ...YOURS, batchSeconds: 120, bf16: true }, gpu: 'rtx4090', name: 'bf16, 120 s per batch' }
  if (choice === 'bf16') return { input: { ...YOURS, bf16: true }, gpu: 'rtx4090', name: 'bf16, 64 clips' }
  if (choice === 'a100') return { input: YOURS, gpu: 'a100', name: 'fp32, 64 clips, A100' }
  if (choice === 'int8') return { input: YOURS, gpu: 'rtx4090', name: 'int8 weights, 64 clips' }
  return { input: YOURS, gpu: 'rtx4090', name: 'fp32, 64 clips' }
}

function Fig({ choice }: FigureProps) {
  const s = setting(choice)
  const m = memory(s.input)
  // int8 shrinks only the stored weights, 1 byte instead of 4. Training still keeps fp32 copies, so this is the most it could save.
  const weights = choice === 'int8' ? m.weights / 4 : m.weights
  const total = weights + m.grads + m.optimizer + m.activations
  const cap = GPUS[s.gpu].gb
  const fits = gb(total) <= cap
  const text =
    choice === 'int8'
      ? `The weights shrink by ${fmtGb(m.weights - weights)}. The activations are still ${fmtGb(m.activations)}.`
      : fits
        ? `${fmtGb(total)} of ${cap} GB. ${s.input.bf16 ? `${m.clips} clips of ${CLIP} s per batch, activations at about 0.65 of their fp32 size.` : 'It fits, on a card that costs about four times as much an hour.'}`
        : `${fmtGb(total)} on a ${cap} GB card. The activations alone are ${fmtGb(m.activations)}.`
  return (
    <>
      <Figure label={`sfs base · ${s.name} · ${GPUS[s.gpu].label}`} caption="Weights, gradients and AdamW state are 16 bytes per parameter. Activations grow with the batch.">
        <StackBar
          parts={[
            { id: 'w', label: 'Weights', value: gb(weights), tone: 'ink' },
            { id: 'g', label: 'Gradients', value: gb(m.grads), tone: 'mute' },
            { id: 'o', label: 'AdamW state', value: gb(m.optimizer), tone: 'data' },
            { id: 'a', label: 'Activations', value: gb(m.activations), tone: 'accent' },
          ]}
          capacity={cap}
          capacityLabel={GPUS[s.gpu].label}
          format={v => fmtGb(v * 1e9)}
          label={`Memory per part against the GPU. ${text}`}
        />
      </Figure>
      <Verdicts
        items={[
          { label: 'Clips per batch', text: <span className="tabular">{m.clips}</span> },
          { label: 'Fits?', text: fits ? 'Yes.' : 'No.' },
        ]}
      />
      <Result good={choice === 'both' ? true : choice === 'a100' ? undefined : false}>{text}</Result>
      <p className="sx-src">Same estimate as the memory lesson: parameter counts plus activation sizes measured on an sfs Conformer block. GPU memory: <Cite bare to={['compute:R1']} />.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You train sfs base, about 109 million parameters, on a rented RTX 4090 with 24 GB. Each batch holds 64 clips of 15 seconds, in fp32.</p>
      <p>The first step stops with an out-of-memory error.</p>
    </>
  ),
  ask: 'What gets training running on this card?',
  options: [
    {
      id: 'both',
      label: 'Turn on bf16 and cap each batch at 120 seconds of audio',
      verdict: 'right',
      why: (
        <p>
          Activations are the biggest part, and they grow with every clip in the batch. Capping by seconds keeps each step a size the card can hold, and bf16 shrinks what is left to about 0.65 of its fp32 size. This is what sfs does with{' '}
          <code>precision: auto</code> and <code>batch_seconds</code>.
        </p>
      ),
      see: [ACTS, BF16, SECONDS],
    },
    {
      id: 'bf16',
      label: 'Turn on bf16 and keep 64 clips',
      verdict: 'partly',
      why: <p>bf16 helps, but it only takes about a third off the activations. With 64 clips of 15 seconds they are still about twice the card.</p>,
      see: [BF16, FILL],
    },
    {
      id: 'a100',
      label: 'Rent an A100 80GB instead',
      verdict: 'partly',
      why: <p>It fits, just. But on RunPod Community Cloud the A100 costs about four times as much an hour as the RTX 4090. A smaller batch would have fitted the cheaper card.</p>,
      see: [PICK_GPU, FILL],
    },
    {
      id: 'int8',
      label: 'Store the weights in int8',
      verdict: 'wrong',
      why: <p>The weights are about 0.4 GB of a total near 74 GB. Shrinking them saves almost nothing. Training also needs full-precision weights to update.</p>,
      see: [WEIGHTS, OOM],
    },
  ],
  Figure: Fig,
  takeaway: <p>Find the biggest part before you shrink anything. In training it is almost always the activations, and the batch size controls them.</p>,
  see: [OOM, ACTS, BF16],
}

export default exercise
