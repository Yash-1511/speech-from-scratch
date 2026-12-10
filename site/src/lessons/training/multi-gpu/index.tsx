import type { Lesson } from '../../../engine/types'
import { MultiGpuStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm07-l04',
  title: 'Training on many GPUs',
  summary: 'Data parallel training: every GPU holds the model, gets its own slice of the batch, and the gradients are averaged before each step.',
  minutes: 13,
  level: 'intermediate',
  notebook: 'notebooks/m07-l04-multi-gpu.ipynb',
  youWillLearn: [
    'Why one GPU is too slow for big runs',
    'How data parallel training splits the work',
    'Why averaging gradients keeps every copy identical',
    'Why adding GPUs stops paying off at some point',
  ],
  readouts: [
    { id: 'gpus', label: 'GPUs', value: 1 },
    { id: 'epoch', label: 'Time per epoch', value: '6.0 min' },
    { id: 'cost', label: 'Cost per epoch', value: '$0.03' },
  ],
  Stage: MultiGpuStage,
  steps: [
    {
      title: 'One GPU is slow',
      kind: 'problem',
      body: (
        <>
          <p>Training goes over the data many times. A small model on 100 hours of audio might need 100 epochs.</p>
          <p>The numbers here use the estimate in docs/research/compute.md, and they are only for a small model. Larger models and datasets multiply them many times over.</p>
        </>
      ),
      keyIdea: 'Training time is epochs × data ÷ speed. The simplest way to more speed is more GPUs.',
    },
    {
      title: 'Copy the model',
      kind: 'concept',
      body: (
        <>
          <p>
            In <b>data parallel</b> training, every GPU gets a full copy of the model. The copies start with the same weights and the same optimiser state.
          </p>
          <p>This only works if the whole model and its training state fit on one GPU, as in the last lesson.</p>
        </>
      ),
      keyIdea: 'Data parallel: one full model copy per GPU.',
    },
    {
      title: 'Split the batch',
      kind: 'concept',
      body: (
        <>
          <p>Each GPU gets a different slice of the data. With 4 GPUs and a batch of 8 clips, each runs the forward and backward pass on 2 clips.</p>
          <p>All four work at the same time. In sfs every GPU gets a whole batch of its own, so one step covers 4 times as much audio.</p>
        </>
      ),
      keyIdea: 'Every GPU runs the same model on different clips, all at once.',
    },
    {
      title: 'Different gradients',
      kind: 'concept',
      body: (
        <>
          <p>Each GPU computes a gradient from its own clips. Since the clips differ, so do the gradients.</p>
          <p>Here a tiny model with two weights fits 16 points. Each GPU sees 4 points. The arrows are their real gradients.</p>
        </>
      ),
      keyIdea: 'If each GPU stepped on its own gradient, the copies would drift apart.',
    },
    {
      title: 'Average them',
      kind: 'concept',
      body: (
        <>
          <p>
            Before stepping, the GPUs swap gradients and average them. This is called <b>all-reduce</b>.
          </p>
          <p>When the 4 slices are the same size, their average equals the gradient of the whole batch, as the table shows. Every copy takes the same step and stays identical.</p>
        </>
      ),
      keyIdea: 'Averaging gives every GPU the full-batch gradient. Same start, same steps, same model.',
      code: {
        language: 'python',
        source: `import torch.distributed as dist

for p in model.parameters():                 # DistributedDataParallel does this
    dist.all_reduce(p.grad)                  # sum across GPUs
    p.grad /= dist.get_world_size()          # ... then divide: the average
optimizer.step()`,
        highlight: [4, 5],
      },
    },
    {
      title: 'Add GPUs',
      kind: 'try',
      body: (
        <>
          <p>Drag the number of GPUs from 1 to 128. Each GPU brings its own batch, so an epoch needs fewer steps. But every step still swaps a full gradient, however many GPUs share the work.</p>
          <p>Slow the link to 1 GB/s. A second GPU now barely helps (6.0 to 5.7 minutes) and almost doubles the cost, because averaging takes most of each step. Then try 100 GB/s.</p>
        </>
      ),
      keyIdea: 'More GPUs cut compute time. Every step still swaps a full gradient, so a slow link leaves GPUs waiting.',
    },
    {
      title: 'Parakeet’s run',
      kind: 'case',
      body: (
        <>
          <p>NVIDIA trained Parakeet v3 for 150 000 steps on 128 A100 GPUs, then fine-tuned it for 5 000 steps on 4.</p>
          <p>NVIDIA has not published how long that took. The facts are in docs/research/models.md.</p>
        </>
      ),
      keyIdea: 'Big models train on many GPUs at once. Each one sees a different slice of every batch.',
    },
    {
      title: 'One command in sfs',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>torchrun</b> starts one process per GPU. Each process gets a number, its <b>rank</b>, and the total count, the <b>world size</b>.
          </p>
          <p>sfs reads them, gives each rank every N-th batch, and wraps the model in DistributedDataParallel. Nothing else in the config changes, so each step now covers N batches.</p>
        </>
      ),
      keyIdea: 'Same training script, launched with torchrun.',
      code: {
        language: 'text',
        title: 'Shell',
        source: `# one GPU
sfs-train --config recipes/tiny-ctc/config.yaml

# four GPUs on one machine
torchrun --nproc_per_node=4 -m sfs.train --config recipes/tiny-ctc/config.yaml`,
        highlight: [5],
      },
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Data parallel puts a full model copy on every GPU.</li>
            <li>Each GPU trains on its own slice of the batch.</li>
            <li>All-reduce averages the gradients, so every copy stays the same.</li>
            <li>Every step swaps a full gradient. On a slow link, GPUs spend most of their time waiting for it.</li>
          </ul>
          <p>Next, see the averaging in the notebook. It runs on a CPU and shows the RunPod path for real GPUs.</p>
        </>
      ),
      keyIdea: 'Copy, split, average, step.',
    },
  ],
}

export default lesson
