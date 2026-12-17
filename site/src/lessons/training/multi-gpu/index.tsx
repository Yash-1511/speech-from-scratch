import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { MultiGpuStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 7.4.
const lesson: Lesson = {
  id: 'm07-l04',
  title: 'Training on many GPUs',
  summary: 'Data parallel training: every GPU holds the model, gets its own slice of the batch, and the gradients are averaged before each step.',
  mystery: 'Every GPU sees a different slice of the batch and gets different gradients. How do they end up with one model, not several?',
  cliffhanger: 'You can train big now. But most audio in the world has no transcript. Can a model learn anything from sound alone?',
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
    { id: 'gpus', label: 'GPUs', value: 1, tone: 'green' },
    { id: 'epoch', label: 'Time per epoch', value: '6.0 min', tone: 'blue' },
    { id: 'cost', label: 'Cost per epoch', value: '$0.03', tone: 'amber' },
  ],
  legend: [
    { label: 'clips to each GPU', tone: 'blue', shape: 'square' },
    { label: 'gradients swapped', tone: 'violet', shape: 'dot' },
    { label: 'one tone per GPU', tone: 'amber', shape: 'ring' },
  ],
  Stage: MultiGpuStage,
  steps: [
    {
      title: 'One GPU is slow',
      short: 'Problem',
      kind: 'problem',
      body: (
        <>
          <p>One epoch over 100 hours of audio, clips like your hello, takes 6.0 minutes on one GPU. A small model might need 100 epochs: 10 hours. Drag Epochs. How do you make that faster?</p>
          <p>These numbers use the course’s own throughput estimate, and only for a small model. Larger models and datasets multiply them many times over.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'One GPU · 6.0 min per epoch, 10 h for 100' },
        { op: '+', text: 'Epochs slider · 10 to 200' },
      ],
    },
    {
      title: 'Copy the model',
      short: 'Copy',
      kind: 'idea',
      body: (
        <>
          <p>
            In <b>data parallel</b> training, every GPU gets a full copy of the model: the four cards. The copies start with the same weights and the same optimiser state.
          </p>
          <p>This only works if the whole model and its training state fit on one GPU, as in the last lesson.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'GPUs 1 → 4' },
        { op: '+', text: 'A full model copy on each' },
      ],
    },
    {
      title: 'Split the batch',
      short: 'Split',
      kind: 'idea',
      body: (
        <>
          <p>Each GPU gets a different slice of the data. With 4 GPUs and a batch of 8 clips, the blue wires hand each one 2 clips.</p>
          <p>All four run their forward and backward passes at the same time. In sfs every GPU gets a whole batch of its own, so one step covers 4 times as much audio.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Arrows · 2 clips into each GPU' }],
    },
    {
      title: 'Different gradients',
      short: 'Gradients',
      kind: 'idea',
      body: (
        <>
          <p>Each GPU computes a gradient from its own clips, so the gradients differ. Here a tiny model with two weights fits 16 points, 4 per GPU.</p>
          <p>The four arrows, one colour per GPU, are their real gradients, also listed in the table. Press New points: the arrows never agree.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'If each GPU stepped on its own gradient, the copies would drift apart.' },
      changed: [
        { op: '+', text: 'Four gradient arrows, one per GPU' },
        { op: '+', text: 'New points button' },
        { op: '-', text: 'GPU blocks' },
      ],
    },
    {
      title: 'Check: what each GPU holds',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'each-gpu-holds',
        question: 'In data parallel training on four GPUs, how much of the model does each GPU hold?',
        choices: ['A full copy', 'A quarter of it', 'None, only its clips'],
        answer: 0,
        explain: 'Every GPU holds the whole model with the same starting weights. Only the data is split: each gets its own slice of the batch.',
      },
    },
    {
      title: 'Each GPU learns its own model, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: four GPUs with four different gradients take four different steps. After a while you have four different models, and you must pick one or blend them at the end.</p>
          <p>The arrows do point four ways. The next two steps test what happens before the step.</p>
        </>
      ),
    },
    {
      title: 'Guess what the average gives',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Before stepping, the GPUs can swap their four gradients and average them.</p>
          <p>How does that average compare with the gradient one GPU would compute from all 16 points?</p>
        </>
      ),
      choices: ['Clearly different', 'Close but not equal', 'Exactly the same'],
    },
    {
      title: 'Average them',
      short: 'Average',
      kind: 'idea',
      body: (
        <>
          <p>
            Exactly the same. The arrows slide to their average, which lands on the open circle: the whole-batch gradient. Swapping and averaging is <b>all-reduce</b>.
          </p>
          <p>It holds when the 4 slices are the same size, as the table's last two rows show, for any New points. Every copy takes the same step and stays identical.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Arrows slide to their average' },
        { op: '+', text: 'Open circle · gradient of all 16 points' },
        { op: '+', text: 'Table rows · average, all 16 on one GPU' },
      ],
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
      title: 'Check: what is averaged, and when',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'average-gradients',
        question: 'Four GPUs train one model on different clips. What do they average, and when, so the copies stay identical?',
        choices: ['The weights, once at the end', 'The gradients, before every step', 'The losses, once per epoch'],
        answer: 1,
        explain: 'All-reduce averages the gradients before each step. The average equals the whole-batch gradient, so every copy takes the same step.',
      },
    },
    {
      title: 'Add GPUs',
      short: 'Add GPUs',
      kind: 'try',
      body: (
        <>
          <p>Drag the GPUs from 1 to 128. The grey dashed line is perfect splitting. The blue line adds the time to swap a full gradient every step.</p>
          <p>Slow the link to 1 GB/s: a second GPU barely helps (6.0 to 5.7 minutes) and almost doubles the cost. Then try 100 GB/s.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'More GPUs is not always faster. On a slow link, GPUs spend most of each step waiting.' },
      changed: [
        { op: '+', text: 'Time-per-epoch plot · 1 to 128 GPUs' },
        { op: '+', text: 'Sliders · GPUs, link speed' },
      ],
    },
    {
      title: 'Parakeet’s run',
      short: 'Parakeet',
      kind: 'case',
      body: (
        <>
          <p>Each violet box is one GPU. NVIDIA trained Parakeet v3 for 150 000 steps on 128 A100 GPUs, then fine-tuned it for 5 000 steps on 4.</p>
          <p>NVIDIA has not published how long that took <Cite to={['models:P1', 'models:P7']} />.</p>
        </>
      ),
      changed: [{ op: '+', text: '128 violet boxes · one per A100' }],
    },
    {
      title: 'One command in sfs',
      short: 'torchrun',
      kind: 'idea',
      body: (
        <>
          <p>
            <b>torchrun</b> starts one process per GPU. Each gets a number, its rank, shown on each block, and the total count, the world size.
          </p>
          <p>sfs reads them, gives each rank every N-th batch, and wraps the model in DistributedDataParallel. Nothing else in the config changes.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Ranks 0 to 3, linked in a ring' }],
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
      title: 'Check: a slow link',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'slow-link',
        question: 'The GPUs are joined by a slow 1 GB/s link. You add a second GPU. What happens to training?',
        choices: ['The epoch time halves', 'It barely gets faster and costs almost twice as much', 'Training stops'],
        answer: 1,
        explain: 'Every step swaps a full gradient. At 1 GB/s an epoch only fell from 6.0 to 5.7 minutes, on twice the GPUs.',
      },
    },
    {
      title: 'Copy, split, average, step',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Four GPU blocks each held the whole model.</li>
          <li>The myth broke: four arrows met on the circle.</li>
          <li>At 1 GB/s, 6.0 minutes fell only to 5.7.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
