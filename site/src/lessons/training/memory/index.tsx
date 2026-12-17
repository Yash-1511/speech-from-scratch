import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { MemoryStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 7.3.
const lesson: Lesson = {
  id: 'm07-l03',
  title: 'Mixed precision and GPU memory',
  summary: 'Weights, gradients, optimiser state and activations fill a GPU. bf16 shrinks the biggest of them.',
  mystery: 'Training stops with “out of memory”, yet the weights are small. So what is filling the GPU?',
  cliffhanger: 'It fits now, but one GPU is slow. Add more GPUs, and each sees different clips. Do they learn different models?',
  minutes: 14,
  level: 'intermediate',
  notebook: 'notebooks/m07-l03-memory.ipynb',
  youWillLearn: [
    'The four things that fill GPU memory during training',
    'Why activations are usually the biggest',
    'What bf16 is and what it gives up',
    'How to make a run fit: batch, clip length, model size, precision',
  ],
  readouts: [
    { id: 'params', label: 'Parameters', value: '108.79 M', tone: 'violet' },
    { id: 'total', label: 'Memory needed', value: '—', tone: 'red' },
    { id: 'gpu', label: 'GPU', value: '24 GB', tone: 'green' },
  ],
  legend: [
    { label: 'weights', tone: 'sand', shape: 'square' },
    { label: 'gradients', tone: 'amber', shape: 'square' },
    { label: 'AdamW state', tone: 'violet', shape: 'square' },
    { label: 'activations', tone: 'blue', shape: 'square' },
    { label: 'over capacity', tone: 'red', shape: 'ring' },
  ],
  Stage: MemoryStage,
  steps: [
    {
      title: 'Out of memory',
      short: 'OOM',
      kind: 'problem',
      body: (
        <>
          <p>The sfs base model is only 109 million numbers. You want to train it on clips like your hello, on a 24 GB RTX 4090 <Cite to={['compute:R1']} />. Press Start training.</p>
          <p>It stops at once: out of memory. Compare Memory needed with the GPU readout. What filled the GPU?</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Start training button' },
        { op: '+', text: 'Memory bar against a 24 GB line, and the out-of-memory error' },
      ],
    },
    {
      title: 'The weights fill the GPU, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a model is its weights, so a model that runs out of memory must have too many of them. Make the model smaller and it fits.</p>
          <p>The bar splits the memory into four parts. The next four steps add them one by one, starting with the weights.</p>
        </>
      ),
    },
    {
      title: 'Weights',
      short: 'Weights',
      kind: 'idea',
      body: (
        <>
          <p>
            Every <b>parameter</b>, or weight, is stored as a 32-bit number, called fp32: 4 bytes each. The first part of the bar is the weights.
          </p>
          <p>sfs base has 108 787 712 parameters, so its weights take about 0.4 GB, a sliver of the GPU. Switch the model size to compare.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Bar · four parts → weights only' },
        { op: '+', text: '4 bytes per parameter' },
      ],
    },
    {
      title: 'Gradients',
      short: 'Gradients',
      kind: 'idea',
      body: (
        <>
          <p>
            The training loop from module 3 computes a <b>gradient</b> for every weight: which way to nudge it. That is one more number per weight, the amber block.
          </p>
          <p>Now 8 bytes per parameter.</p>
        </>
      ),
      changed: [{ op: '~', text: 'Bytes per parameter 4 → 8' }],
    },
    {
      title: 'Optimiser state',
      short: 'AdamW',
      kind: 'idea',
      body: (
        <>
          <p>
            sfs trains with the <b>AdamW</b> optimiser. For every weight it keeps two running averages, of recent gradients and of their squares: the violet part, 8 more bytes.
          </p>
          <p>Weights, gradients and optimiser state together: 16 bytes per parameter, about 1.7 GB for sfs base. Still far from 24 GB.</p>
        </>
      ),
      changed: [{ op: '~', text: 'Bytes per parameter 8 → 16' }],
    },
    {
      title: 'Activations',
      short: 'Outputs',
      kind: 'idea',
      body: (
        <>
          <p>
            The backward pass needs the numbers each layer produced on the way forward. These saved numbers are <b>activations</b>: the blue part, and it dwarfs the rest.
          </p>
          <p>Drag the clips slider: every clip adds more. We measured an sfs Conformer block: about 51 × d_model numbers per frame, plus 7 per head for each pair of frames.</p>
        </>
      ),
      aside: { label: 'So', body: 'Activations grow with batch size, clip length and depth. They are usually the biggest part.' },
      changed: [
        { op: '+', text: 'Blue activations · 24 clips of 15 s' },
        { op: '+', text: 'Clips slider · 1 to 40' },
      ],
      code: {
        language: 'python',
        source: `import torch
from sfs.models import ConformerBlock

block = ConformerBlock(512, 8)
weights = {p.data_ptr() for p in block.parameters()}
saved = {}
def pack(t):
    if t.data_ptr() not in weights:              # weights are not activations
        saved[t.data_ptr(), t.numel()] = t.numel()   # count each tensor once
    return t

with torch.autograd.graph.saved_tensors_hooks(pack, lambda t: t):
    block(torch.randn(1, 375, 512, requires_grad=True))
print(sum(saved.values()))   # numbers kept for backward`,
        highlight: [12, 13],
      },
    },
    {
      title: 'Check: what to shrink first',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'shrink-activations-first',
        question: 'Training runs out of GPU memory. Which part is usually the biggest, so you shrink it first?',
        choices: ['The weights', 'The optimiser state', 'The activations'],
        answer: 2,
        explain: 'Weights, gradients and AdamW state are 16 bytes per parameter, about 1.7 GB for sfs base. The blue activations dwarfed all three.',
      },
    },
    {
      title: 'Fill the GPU',
      short: 'Fill it',
      kind: 'try',
      body: (
        <>
          <p>Pick a model size and a GPU. Change the audio per batch and the clip length.</p>
          <p>Every part of the bar is computed from the parameter counts and the measured activation sizes. Find the biggest batch that fits on a 24 GB card.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Model and GPU switches' },
        { op: '+', text: 'Sliders · audio per batch 30 to 600 s, clip length 5 to 30 s' },
      ],
    },
    {
      title: 'Guess what bf16 saves',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>bf16 stores each number in 16 bits instead of 32. Mixed precision uses it for the forward pass and keeps the weights in fp32.</p>
          <p>Turn it on for sfs base. What happens to the blue activations?</p>
        </>
      ),
      choices: ['They halve', 'They shrink by about a third', 'No change'],
      changed: [{ op: '~', text: 'Back to sfs base · 24 clips of 15 s · fp32' }],
    },
    {
      title: 'Half the bits: bf16',
      short: 'bf16',
      kind: 'try',
      body: (
        <>
          <p>Toggle bf16. The blue part shrinks to about 0.65 of its fp32 size, not half: layer norm and softmax still keep fp32. That is <b>mixed precision</b>.</p>
          <p>bf16 keeps fp32's 8 violet exponent bits, so it covers the same range, but has only 7 bits of precision.</p>
        </>
      ),
      aside: { label: 'So', body: 'Training stays stable because the weights, gradients and AdamW state stay in fp32.' },
      changed: [
        { op: '+', text: 'Bit rows · fp32, fp16, bf16' },
        { op: '+', text: 'bf16 toggle' },
      ],
    },
    {
      title: 'How sfs picks',
      short: 'sfs',
      kind: 'case',
      body: (
        <>
          <p>
            sfs uses PyTorch's <b>autocast</b>. With <code>precision: auto</code> it picks bf16 on GPUs that support it, fp16 on older CUDA GPUs, and fp32 on a CPU or a Mac.
          </p>
          <p>The table shows four sizes with 2 minutes of audio per batch. The largest has about as many parameters as Parakeet v3.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Table · tiny to large, fp32 → bf16' }],
      code: {
        language: 'python',
        source: `from sfs.train import pick_device, pick_precision

device = pick_device("auto")
amp = pick_precision("auto", device)     # torch.bfloat16 on an A100
with torch.autocast(device.type, dtype=amp, enabled=amp is not None):
    log_probs, out_lens = model(feats, lengths)`,
        highlight: [4, 5],
      },
    },
    {
      title: 'Check: what bf16 saves',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'bf16-share',
        question: 'Mixed precision with bf16 stores numbers in 16 bits instead of 32. What happens to the saved activations?',
        choices: ['They halve', 'They shrink to about 0.65 of their fp32 size', 'They stay the same'],
        answer: 1,
        explain: 'Not half: layer norm and softmax still keep fp32. The weights, gradients and AdamW state stay in fp32 too.',
      },
    },
    {
      title: 'Shrink the biggest part first',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Weights, gradients, AdamW: 16 bytes a parameter.</li>
          <li>The myth broke: blue activations dwarfed them.</li>
          <li>bf16 shrank the blue by a third.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
