import type { Lesson } from '../../../engine/types'
import { TransformerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm05-l02',
  title: 'The Transformer encoder',
  summary: 'Self-attention lets every frame borrow from the whole utterance, a feed-forward layer works on each frame, and the block is stacked many times.',
  minutes: 16,
  level: 'intermediate',
  notebook: 'notebooks/m05-l02-transformer-encoder.ipynb',
  youWillLearn: [
    'Why one frame on its own is not enough',
    'What self-attention and the feed-forward layer each do',
    'Why skip connections, layer norm and positions are needed',
    'Where the parameters of an encoder live',
  ],
  readouts: [
    { id: 'width', label: 'd_model', value: 144 },
    { id: 'block', label: 'Params per block', value: 250704 },
    { id: 'total', label: 'Encoder params', value: 2608992 },
  ],
  Stage: TransformerStage,
  steps: [
    {
      title: 'One frame is not enough',
      kind: 'problem',
      body: (
        <>
          <p>After subsampling, each frame covers 40 ms. That is shorter than most speech sounds.</p>
          <p>Click through the frames. A frame in a pause, a hiss or the middle of a vowel looks alike from many words. To name the sound, a frame needs its neighbours, and sometimes frames much further away.</p>
        </>
      ),
      keyIdea: 'An encoder turns each frame into a version that knows about the rest of the utterance.',
    },
    {
      title: 'The block at a glance',
      kind: 'concept',
      body: (
        <>
          <p>
            A Transformer <b>encoder block</b> has two parts. <b>Self-attention</b> lets frames share information. A <b>feed-forward</b> layer then works on each frame alone.
          </p>
          <p>Each part has a layer norm before it and a skip line around it. Watch the packet of frames move through.</p>
        </>
      ),
      keyIdea: 'Attention mixes information across frames. Feed-forward processes each frame on its own.',
    },
    {
      title: 'Self-attention borrows',
      kind: 'concept',
      body: (
        <>
          <p>
            Each frame makes a <b>query</b>: what am I looking for? Every frame also offers a <b>key</b>: what do I contain? A query that matches a key gives a high score.
          </p>
          <p>Softmax turns each row of scores into weights that add up to 1. The frame then takes that weighted mix of the others.</p>
          <p>Here the weights are computed from the real features. Hover a cell to read it.</p>
        </>
      ),
      keyIdea: 'Self-attention gives every frame a weighted average of all frames, weighted by how well they match.',
      code: {
        language: 'python',
        source: `from sfs.models import MultiHeadSelfAttention

attn = MultiHeadSelfAttention(d_model=144, n_heads=4)
y = attn(x)                    # x: [batch, frames, 144]
w = attn.last_weights          # [batch, heads, frames, frames]
print(w[0, 0].sum(-1))         # every row sums to 1`,
        highlight: [5],
      },
    },
    {
      title: 'Feed-forward thinks alone',
      kind: 'concept',
      body: (
        <>
          <p>
            The <b>feed-forward</b> layer takes one frame, widens it to 4 times its size, bends it with <b>ReLU</b>, and squeezes it back.
          </p>
          <p>ReLU sets negative numbers to 0. Turn it off and the two layers collapse into one straight multiplication.</p>
          <p>The same weights are used for every frame.</p>
        </>
      ),
      keyIdea: 'Widen, bend, squeeze. The bend is what lets the layer learn curved rules.',
      code: {
        language: 'python',
        source: `from torch import nn

d = 144
ff = nn.Sequential(nn.Linear(d, 4 * d), nn.ReLU(), nn.Linear(4 * d, d))
print(sum(p.numel() for p in ff.parameters()))   # 166 608`,
        highlight: [4],
      },
    },
    {
      title: 'Skips and norms',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>skip connection</b>, also called a <b>residual</b>, adds a sub-block's input to its output. The block then learns a change to each frame, not a whole new frame.
          </p>
          <p>
            <b>Layer norm</b> rescales each frame before every sub-block. Both make it possible to train a stack of 16 or more blocks.
          </p>
        </>
      ),
      keyIdea: 'out = x + sublayer(norm(x)). The input always gets through.',
      code: {
        language: 'python',
        source: `def forward(self, x, mask=None):
    x = x + self.dropout(self.attn(self.attn_norm(x), mask))
    return x + self.dropout(self.ff(self.ff_norm(x)))`,
        highlight: [2, 3],
        title: 'sfs/models/transformer.py · TransformerBlock',
      },
    },
    {
      title: 'Where am I?',
      kind: 'concept',
      body: (
        <>
          <p>Attention compares contents only. Shuffle the frames and each one still gets the same mix: watch frame 10's output stay the same. Speech order matters, so the model needs to know positions.</p>
          <p>
            The fix is a <b>position encoding</b>: a pattern of sine and cosine waves, one row per position. It is added to the frames once, before the first block. Turn it on and shuffle again: now the output changes.
          </p>
        </>
      ),
      keyIdea: 'Position encodings stamp each frame with where it sits, so attention can tell order.',
      code: {
        language: 'python',
        source: `import torch
from sfs.models.attention import sinusoidal_encoding

pos = sinusoidal_encoding(torch.arange(16), d_model=16)
print(pos.shape)               # [16, 16]: one row per position`,
        highlight: [4],
      },
    },
    {
      title: 'Step through a block',
      kind: 'try',
      body: (
        <>
          <p>Move the packet one station at a time. The panel says what each station does, the shape of the data and how many parameters it has.</p>
          <p>Switch between the three sfs sizes. Change the number of stacked blocks and watch the totals above.</p>
        </>
      ),
      keyIdea: 'The shape never changes inside a block: frames in, the same number of frames out.',
      code: {
        language: 'python',
        source: `from sfs.models import TransformerEncoder, count_parameters, model_config

cfg = model_config("tiny")
cfg.pop("conv_kernel")              # a Transformer has no conv module
enc = TransformerEncoder(n_mels=80, **cfg)
print(count_parameters(enc))        # 2 608 992`,
        highlight: [6],
      },
    },
    {
      title: 'Stack the blocks',
      kind: 'concept',
      body: (
        <>
          <p>An encoder is the subsampling layers, a position encoding, and the same block repeated. sfs tiny stacks 8. The small and base sizes stack 16.</p>
          <p>The bar shows where the parameters are. All counts are computed from the layer sizes in <code>sfs.models</code>.</p>
        </>
      ),
      keyIdea: 'Depth gives frames many rounds of borrowing and thinking. Most parameters sit in the feed-forward layers.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>One 40 ms frame needs context to be understood.</li>
            <li>Self-attention gives each frame a weighted mix of all frames.</li>
            <li>The feed-forward layer widens, bends and squeezes each frame.</li>
            <li>Skips, layer norm and position encodings make a deep stack work.</li>
            <li>An encoder is the same block, stacked 8 to 16 times or more.</li>
          </ul>
          <p>Next, build a block in the notebook. Then see what the Conformer adds.</p>
        </>
      ),
      keyIdea: 'Attend, then think, then repeat.',
    },
  ],
}

export default lesson
