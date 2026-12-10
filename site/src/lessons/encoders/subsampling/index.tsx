import type { Lesson } from '../../../engine/types'
import { SubsamplingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm05-l01',
  title: 'Convolutional subsampling',
  summary: 'Shrink 100 frames a second down to 25 or 12.5 with strided convolutions, so attention has far fewer pairs to compare.',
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
    { id: 'fps', label: 'Frames / s', value: 100 },
    { id: 'len', label: 'Sequence length', value: 1000, unit: 'frames' },
    { id: 'pairs', label: 'Attention pairs', value: 1000000 },
  ],
  Stage: SubsamplingStage,
  steps: [
    {
      title: 'Too many frames',
      kind: 'problem',
      body: (
        <>
          <p>
            The features from module 1 have 100 <b>frames</b> a second. A frame is one column of 80 numbers, 10 ms of sound.
          </p>
          <p>
            <b>Attention</b>, from module 3, compares every frame with every other frame. Ten seconds is 1 000 frames, so 1 000 × 1 000 = one million pairs.
          </p>
          <p>Double the audio and the pairs grow four times.</p>
        </>
      ),
      keyIdea: 'Attention cost grows with the square of the number of frames. Fewer frames make everything after them cheaper.',
    },
    {
      title: 'A kernel reads a small patch',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>convolution</b> slides a small grid of weights, the <b>kernel</b>, over the features. Here the kernel is 3 frames wide and 3 bands tall.
          </p>
          <p>At each position it multiplies the 9 cells by its 9 weights and adds them up. That sum is one output cell.</p>
          <p>With a step of 1 cell, the output has as many cells as the input.</p>
        </>
      ),
      keyIdea: 'A convolution turns each small patch of the input into one number, using the same weights everywhere.',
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
      title: 'Stride 2 skips every other cell',
      kind: 'concept',
      body: (
        <>
          <p>
            Now let the kernel jump 2 cells at a time. The jump is the <b>stride</b>.
          </p>
          <p>The patches still overlap, so no frame is ignored. But there is only one output for every two frames and every two bands.</p>
          <p>16 frames become 8. 10 bands become 5.</p>
        </>
      ),
      keyIdea: 'Stride 2 halves the length of each axis. The kernel still reads every input cell.',
      code: {
        language: 'python',
        source: `conv = nn.Conv2d(1, 1, kernel_size=3, stride=2, padding=1)
print(conv(feats).shape)             # [1, 1, 8, 5]: half in each axis`,
        highlight: [1],
      },
    },
    {
      title: 'Stack the layers',
      kind: 'concept',
      body: (
        <>
          <p>One stride-2 layer gives 50 frames a second. A second layer gives 25. A third gives 12.5.</p>
          <p>
            The total shrink is the <b>subsampling factor</b>: 2, 4 or 8. Each picture shows the same 0.64 s. Cells grow wider as there are fewer of them.
          </p>
          <p>These kernels only average. A trained model learns weights that keep what matters for speech.</p>
        </>
      ),
      keyIdea: 'Each stride-2 layer halves the frame rate. Two layers give 4×, three give 8×.',
    },
    {
      title: 'Change the factor',
      kind: 'try',
      body: (
        <>
          <p>Pick a subsampling factor and an audio length. The readouts above show the frame rate, the sequence length and the attention pairs.</p>
          <p>Try one hour at 1×, then at 8×. The bars show the pairs for every factor at that length.</p>
        </>
      ),
      keyIdea: 'Subsampling by f cuts attention pairs by f². At 8× that is 64 times less work.',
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
      kind: 'concept',
      body: (
        <>
          <p>
            A real layer has many kernels, not one. Each kernel writes its own output grid, called a <b>channel</b>. The sfs tiny model uses 144.
          </p>
          <p>
            After two layers there are 144 channels × 20 bands per frame. A <b>linear layer</b> squeezes those 2 880 numbers into 144, the model width <code>d_model</code>.
          </p>
        </>
      ),
      keyIdea: 'Time and frequency shrink. The channels keep what the kernels found. A linear layer gives one vector per frame.',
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
      title: 'How far can you shrink?',
      kind: 'try',
      body: (
        <>
          <p>
            <b>CTC</b>, from module 4, writes at most one letter per frame. It also needs a blank frame between two equal letters, such as the two l's in "hello".
          </p>
          <p>Change the factor and the speaking speed. Find where the frames run out.</p>
        </>
      ),
      keyIdea: 'Each output token needs its own frame. Too much subsampling leaves fast speech without enough frames.',
    },
    {
      title: 'What real models use',
      kind: 'case',
      body: (
        <>
          <p>
            Whisper starts with two 1-D convolutions. The second has stride 2, so its encoder reads 50 frames a second.
          </p>
          <p>
            The Conformer downsamples 4×. NVIDIA's FastConformer, the encoder in Parakeet, downsamples 8× (see <code>docs/research/models.md</code>). Lesson 4 shows why 8× matters for long audio.
          </p>
        </>
      ),
      keyIdea: 'Whisper uses 2×, the Conformer 4× and FastConformer 8×.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Attention compares every pair of frames, so its cost grows with the square of the length.</li>
            <li>A 3 × 3 convolution with stride 2 halves time and frequency.</li>
            <li>Two layers give 4× fewer frames, three give 8×.</li>
            <li>Channels keep the detail. A linear layer makes one vector per frame.</li>
            <li>Shrink too far and there are fewer frames than letters.</li>
          </ul>
          <p>Next, build the layers in the notebook. Then see what the encoder does with these frames.</p>
        </>
      ),
      keyIdea: 'Fewer, richer frames: that is what subsampling buys.',
    },
  ],
}

export default lesson
