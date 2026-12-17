import type { Lesson } from '../../../engine/types'
import { TransformerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 5.2.
const lesson: Lesson = {
  id: 'm05-l02',
  title: 'The Transformer encoder',
  summary: 'Self-attention lets every frame borrow from the whole utterance, a feed-forward layer works on each frame, and the block is stacked many times.',
  mystery: 'Attention lets each frame borrow from the whole clip. Shuffle the frames of your hello. Would attention even notice?',
  cliffhanger: 'Attention treats the next frame like one ten seconds away. But one sound lasts only a few frames. Can a block see both?',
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
    { id: 'width', label: 'd_model', value: 144, tone: 'blue' },
    { id: 'block', label: 'Params per block', value: 250704, tone: 'pink' },
    { id: 'total', label: 'Encoder params', value: 2608992, tone: 'green' },
  ],
  legend: [
    { label: 'frames', tone: 'blue', shape: 'square' },
    { label: 'attention', tone: 'pink', shape: 'dot' },
    { label: 'feed-forward', tone: 'blue', shape: 'dot' },
    { label: 'skip, input added back', tone: 'green', shape: 'ring' },
    { label: 'the frame asking', tone: 'orange', shape: 'square' },
  ],
  Stage: TransformerStage,
  steps: [
    {
      title: 'One frame is not enough',
      short: '1 frame',
      kind: 'problem',
      body: (
        <>
          <p>Which sound is the outlined frame part of? After subsampling, your hello is frames like these 18, each 40 ms, shorter than most speech sounds.</p>
          <p>Click through them. A frame in a pause, a hiss or the middle of a vowel looks alike in many words. To name its sound, a frame needs its neighbours, and sometimes frames much further away.</p>
        </>
      ),
      changed: [{ op: '+', text: '18 encoder frames · 40 ms each' }],
    },
    {
      title: 'Attention knows which frame came first, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: attention reads the frames in order, so it knows the "h" of your hello came before the "o". In this grid of attention weights, neighbouring frames often match.</p>
          <p>The next two steps shuffle the frames and test the belief.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Attention weights · 18 × 18 frames' }],
    },
    {
      title: 'Guess what shuffling does',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Watch frame 10, the orange block, and its output in the bottom rows. Attention compares what frames hold.</p>
          <p>If you shuffle all 18 frames into a new order, with no position encodings, does frame 10's output change?</p>
        </>
      ),
      choices: ['Yes, a lot', 'A little', 'Not at all'],
      changed: [{ op: '+', text: "Frame 10's weights and output" }],
    },
    {
      title: 'Attention cannot tell order on its own',
      short: 'Positions',
      kind: 'try',
      body: (
        <>
          <p>Shuffle the frames: frame 10's output stays exactly the same, because its weights move with the frames. Speech order matters, so the model needs positions.</p>
          <p>
            A <b>position encoding</b>, the grid of sine and cosine waves, is added to the frames once, before the first block. Turn it on and shuffle again: now the output changes.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Attention alone treats the frames as a bag. Without positions, "the cat sat" and "sat the cat" look the same to it.' },
      changed: [
        { op: '+', text: 'Toggles · shuffle · positions' },
        { op: '+', text: 'Position grid · 8 × 16' },
      ],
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
      title: 'Check: shuffled frames',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'attention-ignores-order',
        question: 'You shuffle the frames of a clip and run self-attention with no position encodings. What happens to each frame’s output?',
        choices: ['It stays exactly the same', 'It changes a little', 'It changes completely'],
        answer: 0,
        explain: 'The weights move with the frames, so frame 10’s output did not change. Order has to be added, as a position encoding.',
      },
    },
    {
      title: 'Self-attention borrows from matching frames',
      short: 'Attention',
      kind: 'idea',
      body: (
        <>
          <p>
            In <b>self-attention</b> each frame asks a query, what am I looking for, and every frame offers a key, what do I hold. A good match gives a high score.
          </p>
          <p>Softmax turns each row of scores into weights that add up to 1, and the frame takes that weighted mix. These weights come from the real features. Hover a cell.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Weights grid · 18 × 18 frames' }],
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
      title: 'Attend, add, then think, add',
      short: 'Block',
      kind: 'idea',
      body: (
        <>
          <p>
            A Transformer <b>encoder block</b> has two parts. Self-attention lets frames share information. A feed-forward layer then works on each frame alone.
          </p>
          <p>Each part has a layer norm before it and a green dashed skip line around it. Watch the orange parcel of frames move through the stations.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Stations · Norm, Attend, +, Norm, FF, +' }],
    },
    {
      title: 'Feed-forward thinks alone',
      short: 'Per token',
      kind: 'try',
      body: (
        <>
          <p>
            The feed-forward layer takes one frame, widens it to 4 times its size, bends it with <b>ReLU</b>, and squeezes it back. ReLU sets negatives to 0: the dashed cells.
          </p>
          <p>Turn ReLU off and the two layers collapse into one straight multiplication. The same weights serve every frame.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Frame 20 → widened 80 → out 20' },
        { op: '+', text: 'Toggle · ReLU bend' },
      ],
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
      title: 'Skips let the input through',
      short: 'Skips',
      kind: 'idea',
      body: (
        <>
          <p>
            A <b>skip connection</b>, the green dashed line, adds a sub-block's input to its output. The block learns a change to each frame, not a whole new frame.
          </p>
          <p>Layer norm rescales each frame before every sub-block. Together they make a stack of 16 or more blocks trainable.</p>
        </>
      ),
      aside: { label: 'So', body: 'out = x + sublayer(norm(x)). The input always gets through.' },
      changed: [{ op: '~', text: 'The two skip lines are marked' }],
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
      title: 'Check: what a skip adds',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'skip-adds-input',
        question: 'In an encoder block, a skip connection adds something to a sub-block’s output. What does it add?',
        choices: ['The sub-block’s own input', 'A position encoding', 'The output of the next block'],
        answer: 0,
        explain: 'out = x + sublayer(norm(x)). The block learns a change to each frame, and the input always gets through.',
      },
    },
    {
      title: 'Step through a block',
      short: 'Explore',
      kind: 'try',
      body: (
        <>
          <p>Move the packet one station at a time. The panel gives what each station does, the shape of the data and its parameters.</p>
          <p>Switch between the three sfs sizes and change the number of stacked blocks. The readouts above update. The shape never changes inside a block.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Station picker · size · blocks' },
        { op: '~', text: 'Encoder params follow your choice' },
      ],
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
      title: 'Feed-forward holds most of the weights',
      short: 'Stack',
      kind: 'idea',
      body: (
        <>
          <p>An encoder is the subsampling layers, a position encoding, and the same block repeated. sfs tiny stacks 8. The small and base sizes stack 16.</p>
          <p>The bar shows where the parameters are: the blue feed-forward part holds about two thirds of every block, the pink attention most of the rest.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Stack of blocks' },
        { op: '+', text: 'Parameter bar · subsampling, attention, feed-forward, norms' },
      ],
    },
    {
      title: 'Check: where the weights are',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'transformer-weights-in-ff',
        question: 'Which part of a Transformer encoder block holds most of its weights?',
        choices: ['The feed-forward layer', 'Self-attention', 'The layer norms', 'The skip connections'],
        answer: 0,
        explain: 'The feed-forward layer widens each frame 4 times and back: about two thirds of every block. Skips add no weights at all.',
      },
    },
    {
      title: 'Attend, think, repeat',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: shuffled frames gave frame 10 the same output until positions were added.</li>
          <li>One outlined 40 ms frame could not name its sound alone.</li>
          <li>Each row of the 18 × 18 attention grid was a weighted mix adding to 1.</li>
          <li>ReLU's dashed zeros were the bend in the feed-forward layer.</li>
          <li>Stacked 8 times, tiny keeps most weights in the blue feed-forward part.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
