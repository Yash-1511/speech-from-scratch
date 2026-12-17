import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { SubsamplingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 5.1.
const lesson: Lesson = {
  id: 'm05-l01',
  title: 'Convolutional subsampling',
  summary: 'Shrink 100 frames a second down to 25 or 12.5 with strided convolutions, so attention has far fewer pairs to compare.',
  mystery: 'Your hello arrives as 100 frames a second, and attention compares every frame with every other. What happens to that cost on a long recording?',
  cliffhanger: 'Fewer, richer frames are ready. What does the encoder do with them, block after block?',
  minutes: 14,
  level: 'intermediate',
  notebook: 'notebooks/m05-l01-subsampling.ipynb',
  youWillLearn: [
    'Why 100 frames a second is too many for attention',
    'How a 3 × 3 convolution with stride 2 halves time and frequency',
    'How two or three such layers give 4× or 8× fewer frames',
    'Why shrinking too far drops letters',
  ],
  readouts: [
    { id: 'fps', label: 'Frames / s', value: 100, tone: 'blue' },
    { id: 'len', label: 'Sequence length', value: 1000, unit: 'frames', tone: 'teal' },
    { id: 'pairs', label: 'Attention pairs', value: 1000000, tone: 'orange' },
  ],
  legend: [
    { label: 'frames', tone: 'blue', shape: 'square' },
    { label: 'stride-2 layer', tone: 'blue', shape: 'dot' },
    { label: 'working now', tone: 'green', shape: 'ring' },
  ],
  Stage: SubsamplingStage,
  steps: [
    {
      title: 'Too many frames',
      short: 'Too many',
      kind: 'problem',
      body: (
        <>
          <p>Your hello became log-mel features: 100 frames a second, one column of 80 numbers each. Ten seconds is 1 000 frames.</p>
          <p>
            <b>Attention</b>, from module 3, compares every frame with every other: 1 000 × 1 000, the one million in the readout. Drag the audio length and watch the pairs: double the audio and they grow four times.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Log-mel features · 100 frames/s × 80 bands' },
        { op: '+', text: 'Readouts · 1 000 frames · 1 000 000 pairs' },
        { op: '+', text: 'Audio length slider · 1 s to 1 h' },
      ],
    },
    {
      title: 'A kernel reads a small patch',
      short: 'Kernel',
      kind: 'idea',
      body: (
        <>
          <p>
            A convolution slides a small grid of weights, the <b>kernel</b>, over the features: here 3 frames wide and 3 bands tall, the outlined patch.
          </p>
          <p>At each position it multiplies the 9 cells by its 9 weights and adds them up into one output cell. With a step of 1, the output is as big as the input.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Input crop · 16 frames × 10 bands' },
        { op: '+', text: 'Outlined 3 × 3 patch · output 16 × 10' },
      ],
      code: {
        language: 'python',
        source: `import torch
from torch import nn

conv = nn.Conv2d(1, 1, kernel_size=3, stride=1, padding=1)
feats = torch.randn(1, 1, 16, 10)    # [batch, channel, time, bands]
print(conv(feats).shape)             # [1, 1, 16, 10]: same size`,
        highlight: [4],
      },
    },
    {
      title: 'Fewer frames means lost speech, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: the only way to fewer frames is to throw some away. Pick 8× and the picture turns coarse, so the short hisses and clicks must be gone.</p>
          <p>The next step makes the kernel take bigger steps and checks which input cells it still reads.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Fewer frames by 1× / 2× / 4× / 8×' }],
    },
    {
      title: 'Stride 2 skips every other cell',
      short: 'Stride',
      kind: 'idea',
      body: (
        <>
          <p>
            Now the kernel jumps 2 cells at a time. The jump is the <b>stride</b>. The output drops to 8 × 5: 16 frames become 8, 10 bands become 5.
          </p>
          <p>The patches still overlap, so no input cell is ignored. There is just one output for every two frames and every two bands.</p>
        </>
      ),
      changed: [{ op: '~', text: 'Output 16 × 10 → 8 × 5' }],
      code: {
        language: 'python',
        source: `conv = nn.Conv2d(1, 1, kernel_size=3, stride=2, padding=1)
print(conv(feats).shape)             # [1, 1, 8, 5]: half in each axis`,
        highlight: [1],
      },
    },
    {
      title: 'Check: does stride 2 drop frames?',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'stride-reads-every-cell',
        question: 'A 3 × 3 convolution with stride 2 gives one output for every two input frames. Does it ignore half of the input?',
        choices: ['No, its patches overlap, so every input cell is read', 'Yes, every other frame is thrown away', 'Yes, but only the quiet frames'],
        answer: 0,
        explain: 'The kernel jumps 2 cells but reads 3, so neighbouring patches share cells. 16 × 10 became 8 × 5 with nothing skipped.',
      },
    },
    {
      title: 'Stack the layers',
      short: 'Stack',
      kind: 'idea',
      body: (
        <>
          <p>One stride-2 layer gives 50 frames a second, a second gives 25, a third 12.5. Each picture shows the same 0.64 s, so the cells grow wider as there are fewer.</p>
          <p>
            The total shrink is the <b>subsampling factor</b>: 2, 4 or 8. These kernels only average. A trained model learns weights that keep what matters for speech.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Four panels · 100, 50, 25, 12.5 frames/s' }],
    },
    {
      title: 'Guess how much 8× saves',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Three layers give 8 times fewer frames. Ten seconds is 1 000 frames and one million attention pairs.</p>
          <p>How many times fewer attention pairs does 8× subsampling leave?</p>
        </>
      ),
      choices: ['8 times fewer', '16 times fewer', '64 times fewer'],
    },
    {
      title: 'Change the factor',
      short: 'Factor',
      kind: 'try',
      body: (
        <>
          <p>64 times fewer. At 8×, 10 s is 125 frames and 15 625 pairs: frames shrink by f, pairs by f².</p>
          <p>Pick a factor and an audio length. The blue bar is your factor. Try one hour at 1×, then at 8×.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Attention cost is not proportional to length. Halve the frames and the pairs drop to a quarter.' },
      changed: [
        { op: '+', text: 'Subsampling 1× / 2× / 4× / 8× · audio length slider' },
        { op: '+', text: 'Pairs bar for every factor' },
        { op: '~', text: 'Sequence length 1 000 → 250 at 4×' },
      ],
      code: {
        language: 'python',
        source: `import torch
from sfs.models.subsampling import subsampled_lengths

frames = torch.tensor([360_000])          # one hour at 100 frames/s
for factor in (2, 4, 8):
    n = subsampled_lengths(frames, factor)
    print(factor, int(n), int(n) ** 2)   # frames, attention pairs`,
        highlight: [6],
      },
    },
    {
      title: 'Bands fold into channels',
      short: 'Channels',
      kind: 'idea',
      body: (
        <>
          <p>
            A real layer has many kernels. Each writes its own output grid, a <b>channel</b>. The sfs tiny model uses 144, so the detail the stride squeezed out of time lives on in them.
          </p>
          <p>
            After two layers each frame holds 144 channels × 20 bands. A linear layer squeezes those 2 880 numbers into 144, the model width <code>d_model</code>.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Shapes · [T, 80] → [144, T/4, 20] → [T/4, 144]' }],
      code: {
        language: 'python',
        source: `import torch
from sfs.models import Conv2dSubsampling

sub = Conv2dSubsampling(n_mels=80, d_model=144, factor=4)
feats = torch.randn(1, 1000, 80)          # 10 s of log-mel features
x, lengths = sub(feats, torch.tensor([1000]))
print(x.shape)                            # [1, 250, 144]`,
        highlight: [4, 7],
      },
    },
    {
      title: 'Check: frames per second after 4×',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'fps-after-4x',
        question: 'Log-mel features arrive at 100 frames a second. How many frames a second are left after 4× subsampling?',
        choices: ['25', '50', '400', '12.5'],
        answer: 0,
        explain: 'Two stride-2 layers halve the frames twice: 100, then 50, then 25. A third layer would give 12.5.',
      },
    },
    {
      title: 'How far can you shrink?',
      short: 'Limit',
      kind: 'try',
      body: (
        <>
          <p>CTC, from module 4, writes at most one letter per frame, plus a blank between equal letters. "hello world" needs 12 frames.</p>
          <p>Change the factor and the speaking speed. At 8× and 1.0 s it just fits. Speak a little faster and the frames run out.</p>
        </>
      ),
      changed: [
        { op: '+', text: '"hello world" · 11 letters · 12 frames needed' },
        { op: '+', text: 'Spoken-in slider · 0.4 to 2.0 s' },
      ],
    },
    {
      title: 'What real models use',
      short: 'In use',
      kind: 'case',
      body: (
        <>
          <p>Whisper starts with two 1-D convolutions. The second has stride 2, so its encoder reads 50 frames a second.</p>
          <p>
            The Conformer downsamples 4×. NVIDIA's FastConformer, the encoder in Parakeet, downsamples 8× <Cite to={['models:P6']} />. Lesson 4 shows why 8× matters for long audio.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'One second as 50, 25 and 12.5 frames' }],
    },
    {
      title: 'Fewer, richer frames',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Ten seconds at 100 frames a second made one million attention pairs.</li>
          <li>A 3 × 3 kernel with stride 2 turned 16 × 10 cells into 8 × 5 and skipped none.</li>
          <li>At 8×, 125 frames left 64 times fewer pairs.</li>
          <li>144 channels × 20 bands folded into one 144-number vector per frame.</li>
          <li>"hello world" needed 12 frames. At 8× and faster speech they ran out.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
