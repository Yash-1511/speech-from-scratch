import type { Lesson } from '../../../engine/types'
import { MemoryStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm07-l03',
  title: 'Mixed precision and GPU memory',
  summary: 'Weights, gradients, optimiser state and activations fill a GPU. bf16 shrinks the biggest of them.',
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
    { id: 'params', label: 'Parameters', value: '108.79 M' },
    { id: 'total', label: 'Memory needed', value: '—' },
    { id: 'gpu', label: 'GPU', value: '24 GB' },
  ],
  Stage: MemoryStage,
  steps: [
    {
      title: 'Out of memory',
      kind: 'problem',
      body: (
        <>
          <p>You start training the sfs base model on a rented RTX 4090. It has 24 GB of memory (docs/research/compute.md). The run stops at once with an out-of-memory error.</p>
          <p>The model itself is only 109 million numbers. What filled the GPU?</p>
        </>
      ),
      keyIdea: 'Training needs much more memory than the model’s own size.',
    },
    {
      title: 'Weights',
      kind: 'concept',
      body: (
        <>
          <p>
            Every <b>parameter</b>, or weight, is stored as a 32-bit number, called <b>fp32</b>. That is 4 bytes each.
          </p>
          <p>sfs base has 108 787 712 parameters, so its weights take about 0.4 GB. That is the part you download when you share a model.</p>
        </>
      ),
      keyIdea: 'Weights: 4 bytes per parameter.',
    },
    {
      title: 'Gradients',
      kind: 'concept',
      body: (
        <>
          <p>
            The training loop from module 3 computes a <b>gradient</b> for every weight: which way to nudge it. That is one more number per weight.
          </p>
          <p>Now 8 bytes per parameter.</p>
        </>
      ),
      keyIdea: 'Gradients: another 4 bytes per parameter.',
    },
    {
      title: 'Optimiser state',
      kind: 'concept',
      body: (
        <>
          <p>
            sfs trains with the <b>AdamW</b> optimiser. For every weight it keeps two running averages: of recent gradients, and of their squares. That is 8 more bytes.
          </p>
          <p>Weights, gradients and optimiser state together: 16 bytes per parameter, about 1.7 GB for sfs base. Still far from 24 GB.</p>
        </>
      ),
      keyIdea: 'AdamW state: 8 bytes per parameter. The model-sized parts total 16 bytes per parameter.',
    },
    {
      title: 'Activations',
      kind: 'concept',
      body: (
        <>
          <p>
            To compute gradients, the backward pass needs the numbers each layer produced on the way forward. These saved numbers are <b>activations</b>.
          </p>
          <p>Every clip, every frame and every block adds more. We measured an sfs Conformer block: it keeps about 51 × d_model numbers per frame, plus 7 per head for each pair of frames.</p>
        </>
      ),
      keyIdea: 'Activations grow with batch size, clip length and depth. They are usually the biggest part.',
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
      title: 'Fill the GPU',
      kind: 'try',
      body: (
        <>
          <p>Pick a model size and a GPU. Change the audio per batch and the clip length. Turn bf16 on and off.</p>
          <p>Every bar is computed from the parameter counts and the measured activation sizes. Find the biggest batch that fits on a 24 GB card.</p>
        </>
      ),
      keyIdea: 'Activations decide how big a batch fits. Precision, clip length and batch size all change them.',
    },
    {
      title: 'Half the bits: bf16',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>bf16</b> stores a number in 16 bits. It keeps fp32's 8 exponent bits, so it covers the same range, but has only 7 bits of precision.
          </p>
          <p>
            <b>Mixed precision</b> runs the forward pass in bf16 and keeps the weights in fp32. Most saved activations are half the size, but layer norm and softmax keep fp32. We measured about 0.65 of the fp32 size. Toggle it and watch the orange part.
          </p>
        </>
      ),
      keyIdea: 'bf16 cuts the activations by about a third. Training stays stable because the weights are kept in fp32.',
    },
    {
      title: 'How sfs picks',
      kind: 'case',
      body: (
        <>
          <p>
            sfs uses PyTorch's <b>autocast</b>. With <code>precision: auto</code> it picks bf16 on GPUs that support it, fp16 on older CUDA GPUs, and fp32 on a CPU or a Mac.
          </p>
          <p>The table shows four sizes with 2 minutes of audio per batch. The largest has about as many parameters as Parakeet v3.</p>
        </>
      ),
      keyIdea: 'One setting, precision: auto, and sfs uses bf16 wherever the GPU supports it.',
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
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Weights, gradients and AdamW state take 16 bytes per parameter.</li>
            <li>Activations grow with batch, clip length and depth, and are usually the biggest part.</li>
            <li>bf16 keeps fp32's range with less precision.</li>
            <li>Mixed precision cuts the activations by about a third and keeps the weights in fp32.</li>
          </ul>
          <p>Next, measure memory in the notebook. It runs on a CPU and shows the GPU path for RunPod.</p>
        </>
      ),
      keyIdea: 'Know what fills the GPU, then shrink the biggest part first.',
    },
  ],
}

export default lesson
