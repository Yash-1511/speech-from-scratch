import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { ConformerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 5.3.
const lesson: Lesson = {
  id: 'm05-l03',
  title: 'The Conformer',
  summary: 'Add a convolution module to every block so each frame sees its neighbourhood as well as the whole utterance.',
  mystery: 'Attention has no sense of near. A sound in your hello lasts a few frames. How does an encoder see that local detail too?',
  cliffhanger: 'Your hello is a few seconds long. A podcast is an hour. What happens when you feed an hour to this encoder?',
  minutes: 16,
  level: 'intermediate',
  notebook: 'notebooks/m05-l03-conformer.ipynb',
  youWillLearn: [
    'Why attention alone is weak at short, local patterns',
    'What the convolution module does, step by step',
    'How the macaron sandwich splits the feed-forward in two',
    'What a Conformer costs next to a Transformer',
  ],
  readouts: [
    { id: 'width', label: 'd_model', value: 144, tone: 'blue' },
    { id: 'block', label: 'Params per block', value: 506736, tone: 'teal' },
    { id: 'total', label: 'Encoder params', value: 4656960, tone: 'green' },
  ],
  legend: [
    { label: 'frames', tone: 'blue', shape: 'square' },
    { label: 'attention', tone: 'pink', shape: 'dot' },
    { label: 'convolution', tone: 'teal', shape: 'dot' },
    { label: 'feed-forward', tone: 'blue', shape: 'dot' },
    { label: 'skip', tone: 'green', shape: 'ring' },
  ],
  Stage: ConformerStage,
  steps: [
    {
      title: 'Attention has no sense of near',
      short: 'Near',
      kind: 'problem',
      body: (
        <>
          <p>Every sound in your hello lasts a few frames, a click like "t" only one or two. Reading it needs the frames beside it. Where does attention look from the outlined click?</p>
          <p>
            All over the clip: it scores frames by content, not distance, and puts only 18% of its weight on its 5 nearest neighbours. A <b>convolution</b>, the tinted window, reads a fixed set of neighbours and nothing else.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Seeing every frame is not the same as favouring the near ones. Attention has to learn locality. A convolution has it built in.' },
      changed: [
        { op: '+', text: '30 frames with the click outlined' },
        { op: '+', text: 'Attention weights from the click · convolution window' },
      ],
    },
    {
      title: 'A 31-frame kernel sees 1.24 seconds',
      short: 'Kernel',
      kind: 'try',
      body: (
        <>
          <p>The Conformer's convolution slides a 31-frame kernel along time, the tinted frames. At 40 ms a frame, that is 1.24 seconds of context. Drag the slider to change the window.</p>
          <p>
            It is <b>depthwise</b>: each channel, one of the d_model numbers in a frame, has its own 31 weights.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Kernel slider · 3 to 31 frames' },
        { op: '+', text: 'Tinted window around the current frame' },
      ],
      code: {
        language: 'python',
        source: `from torch import nn

d = 144
depthwise = nn.Conv1d(d, d, kernel_size=31, padding=15, groups=d)
print(sum(p.numel() for p in depthwise.parameters()))   # 4 608`,
        highlight: [4],
      },
    },
    {
      title: 'Only the depthwise step looks across time',
      short: 'Conv',
      kind: 'idea',
      body: (
        <>
          <p>
            The depthwise layer, in blue, sits inside a small pipeline. Two <b>pointwise</b> convolutions mix the numbers within each frame, before and after it.
          </p>
          <p>GLU lets the layer switch features on or off, batch norm keeps each channel in range, and Swish is a smooth bend. Watch the packet go through.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Stations · Norm, Point, GLU, Depth, Batch, Swish, Point' }],
      code: {
        language: 'python',
        source: `def forward(self, x, mask=None):
    x = self.glu(self.pointwise_in(self.norm(x).transpose(1, 2)))
    if mask is not None:
        x = x.masked_fill(~mask[:, None, :], 0.0)
    x = self.act(self.batch_norm(self.depthwise(x)))
    return self.dropout(self.pointwise_out(x).transpose(1, 2))`,
        highlight: [5],
        title: 'sfs/models/conformer.py · ConvModule',
      },
    },
    {
      title: 'Check: what a 31-frame kernel sees',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'kernel-31-time',
        question: 'A Conformer’s depthwise convolution has a 31-frame kernel, and each frame is 40 ms. How much audio does one kernel see?',
        choices: ['1.24 seconds', '31 milliseconds', '0.31 seconds', '12.4 seconds'],
        answer: 0,
        explain: '31 frames × 40 ms = 1 240 ms. That is the tinted window around each frame.',
      },
    },
    {
      title: 'The macaron sandwich',
      short: 'Macaron',
      kind: 'idea',
      body: (
        <>
          <p>
            A Conformer block splits the feed-forward layer into two halves, one at each end, each adding ½ of its output. People call this shape a <b>macaron</b>, after the biscuit.
          </p>
          <p>Attention and convolution sit in the middle. Every module adds its output back to its input, and one layer norm closes the block.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Stations · FF ½, Attend, Conv, FF ½, Norm' }],
      code: {
        language: 'python',
        source: `def forward(self, x, mask=None):
    x = x + 0.5 * self.ff1(x)
    x = x + self.attn_dropout(self.attn(self.attn_norm(x), mask))
    x = x + self.conv(x, mask)
    x = x + 0.5 * self.ff2(x)
    return self.out_norm(x)`,
        highlight: [2, 4, 5],
        title: 'sfs/models/conformer.py · ConformerBlock',
      },
    },
    {
      title: 'Attention holds most of the weights, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: attention is the clever part, the one that lets every frame of your hello look at every other, so it must hold most of the weights.</p>
          <p>It sits right in the middle of the block. The next two steps count the parameters of each part and test the belief.</p>
        </>
      ),
    },
    {
      title: 'Guess where the weights are',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>The convolution module is what makes a Conformer different, and attention is what made Transformers famous.</p>
          <p>In one sfs tiny block of 506 736 parameters, which part holds the most?</p>
        </>
      ),
      choices: ['Attention', 'The convolution module', 'The two feed-forward halves'],
    },
    {
      title: 'The feed-forward halves hold two thirds',
      short: 'Explore',
      kind: 'try',
      body: (
        <>
          <p>Move the packet one station at a time. The panel shows each station's shape and parameter count. The two feed-forward halves hold about two thirds of the block.</p>
          <p>The convolution module is the smallest of the four. Switch sizes and change the number of blocks to watch the totals.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Station picker · size · blocks' },
        { op: '~', text: 'Encoder params follow your choice' },
      ],
      code: {
        language: 'python',
        source: `from sfs.models import ConformerEncoder, count_parameters, model_config

enc = ConformerEncoder(n_mels=80, **model_config("tiny"))
for name, part in enc.layers[0].named_children():
    print(name, count_parameters(part))
print("total", count_parameters(enc))    # 4 656 960`,
        highlight: [4, 5],
      },
    },
    {
      title: 'Check: where a Conformer keeps its weights',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'conformer-weights-in-ff',
        question: 'Which part of a Conformer block holds the most parameters?',
        choices: ['The two feed-forward halves', 'Attention', 'The convolution module'],
        answer: 0,
        explain: 'Together the two halves held about two thirds of a 506 736-parameter sfs tiny block. The convolution module was the smallest.',
      },
    },
    {
      title: 'Positions by distance',
      short: 'Relative',
      kind: 'idea',
      body: (
        <>
          <p>
            Lesson 2's Transformer adds absolute positions once. The Conformer uses <b>relative positions</b>: inside every attention layer, each score gets a term for the distance between the two frames, one diagonal of this grid.
          </p>
          <p>"Two frames back", the outlined diagonal, then means the same at the start and the end of a clip.</p>
        </>
      ),
      aside: { label: 'So', body: 'That can also help on clips longer than any the model trained on.' },
      changed: [{ op: '+', text: 'Distance grid · 9 × 9 · distance 2 outlined' }],
    },
    {
      title: 'A Conformer costs 1.8 to 1.9 Transformers',
      short: 'Compare',
      kind: 'try',
      body: (
        <>
          <p>At the same width and depth, a Conformer has 1.8 to 1.9 times the parameters of a Transformer. Most of the extra is the second blue feed-forward layer.</p>
          <p>Change the size and depth to compare the two towers. Every number is computed from the layer sizes in <code>sfs.models</code>.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Towers · Transformer vs Conformer, to scale' },
        { op: '+', text: 'Size and blocks controls' },
      ],
      legend: [
        { label: 'subsampling', tone: 'sand', shape: 'square' },
        { label: 'attention', tone: 'pink', shape: 'square' },
        { label: 'feed-forward', tone: 'blue', shape: 'square' },
        { label: 'convolution', tone: 'teal', shape: 'square' },
      ],
    },
    {
      title: 'Parakeet, Canary and IndicConformer use it',
      short: 'Users',
      kind: 'case',
      body: (
        <>
          <p>NVIDIA's Parakeet and Canary models use FastConformer, a Conformer that subsamples 8×. It is the subject of the next lesson.</p>
          <p>
            AI4Bharat's IndicConformer is a 600M-parameter Conformer for Indian languages <Cite to={['models:A1']} />.
          </p>
        </>
      ),
    },
    {
      title: 'Global plus local, in every block',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Attention wires from the click spread far; the window stayed near.</li>
          <li>A 31-frame teal window gave each frame 1.24 s of neighbours.</li>
          <li>Two feed-forward halves wrapped attention and convolution.</li>
          <li>The two halves held two thirds of a block; the conv module the least.</li>
          <li>One diagonal of the grid meant "two frames back" everywhere.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
