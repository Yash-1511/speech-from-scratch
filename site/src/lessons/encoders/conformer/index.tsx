import type { Lesson } from '../../../engine/types'
import { ConformerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm05-l03',
  title: 'The Conformer',
  summary: 'Add a convolution module to every block so each frame sees its neighbourhood as well as the whole utterance.',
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
    { id: 'width', label: 'd_model', value: 144 },
    { id: 'block', label: 'Params per block', value: 506736 },
    { id: 'total', label: 'Encoder params', value: 4656960 },
  ],
  Stage: ConformerStage,
  steps: [
    {
      title: 'Attention has no sense of near',
      kind: 'problem',
      body: (
        <>
          <p>A click like "t" lasts one or two frames. To read it, a frame needs the frames right next to it.</p>
          <p>Attention scores frames by content, not distance. From the click, it spreads its weight over look-alike frames all over the clip. A <b>convolution</b> reads a fixed window of neighbours and nothing else.</p>
        </>
      ),
      keyIdea: 'Attention is good at the whole utterance. Convolution is good at the neighbourhood. Speech needs both.',
    },
    {
      title: 'A kernel slides along time',
      kind: 'concept',
      body: (
        <>
          <p>
            The Conformer's convolution slides a 31-frame <b>kernel</b> along time. At 40 ms a frame, that is 1.24 seconds of context around each frame.
          </p>
          <p>
            It is <b>depthwise</b>: each of the d_model numbers in a frame, called a <b>channel</b>, has its own 31 weights. Drag the slider to change the window.
          </p>
        </>
      ),
      keyIdea: 'A depthwise convolution gives each channel its own small window over time.',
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
      title: 'Inside the conv module',
      kind: 'concept',
      body: (
        <>
          <p>The depthwise layer sits inside a small pipeline. Two <b>pointwise</b> convolutions mix the numbers within each frame. <b>GLU</b> lets the layer switch features on or off.</p>
          <p>
            <b>Batch norm</b> keeps each channel in range. <b>Swish</b> is a smooth bend. Watch the packet go through.
          </p>
        </>
      ),
      keyIdea: 'Only the depthwise step looks across time. The others shape what it sees and what it passes on.',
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
      title: 'The macaron sandwich',
      kind: 'concept',
      body: (
        <>
          <p>
            A Conformer block splits the feed-forward layer into two halves, one at each end. Each half adds ½ of its output. People call this shape a <b>macaron</b>, after the biscuit.
          </p>
          <p>Attention and convolution sit in the middle. Every module adds its output back to its input, and one layer norm closes the block.</p>
        </>
      ),
      keyIdea: 'Feed-forward ½, attention, convolution, feed-forward ½, norm.',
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
      title: 'Step through a block',
      kind: 'try',
      body: (
        <>
          <p>Move the packet one station at a time. The panel shows what each station does, its shape and its parameter count.</p>
          <p>Switch sizes and change the number of blocks. Which station holds the most parameters?</p>
        </>
      ),
      keyIdea: 'The two feed-forward halves hold about two thirds of a Conformer block. The conv module is the smallest of the four modules.',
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
      title: 'Next to a Transformer',
      kind: 'concept',
      body: (
        <>
          <p>At the same width and depth, a Conformer has 1.8 to 1.9 times the parameters of a Transformer. Most of the extra is the second feed-forward layer.</p>
          <p>Change the size and depth to compare. Every number is computed from the layer sizes in <code>sfs.models</code>.</p>
        </>
      ),
      keyIdea: 'A Conformer block costs more than a Transformer block of the same width, mostly in feed-forward weights.',
    },
    {
      title: 'Positions by distance',
      kind: 'concept',
      body: (
        <>
          <p>
            The Transformer from lesson 2 adds absolute positions once. The Conformer uses <b>relative positions</b> instead: inside every attention layer, each score gets a term for the distance between the two frames.
          </p>
          <p>"Two frames back" then means the same at the start of a clip and at the end. That can also help on clips longer than any it trained on.</p>
        </>
      ),
      keyIdea: 'Relative positions score distance, not place, so the same pattern works anywhere in the clip.',
    },
    {
      title: 'Who uses it',
      kind: 'case',
      body: (
        <>
          <p>NVIDIA's Parakeet and Canary models use FastConformer, a Conformer that subsamples 8×. It is the subject of the next lesson.</p>
          <p>
            AI4Bharat's IndicConformer is a 600M-parameter Conformer for Indian languages. These facts come from <code>docs/research/models.md</code>.
          </p>
        </>
      ),
      keyIdea: 'Parakeet, Canary and IndicConformer all use encoders built from Conformer blocks.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Attention sees the whole utterance but has no built-in sense of near.</li>
            <li>A depthwise convolution gives each frame its neighbourhood.</li>
            <li>The conv module wraps it with pointwise layers, GLU, batch norm and Swish.</li>
            <li>The block is a macaron: FF ½, attention, convolution, FF ½, norm.</li>
            <li>Relative positions score distance between frames.</li>
          </ul>
          <p>Next, build a Conformer block in the notebook and count its parameters yourself.</p>
        </>
      ),
      keyIdea: 'Global plus local, in every block.',
    },
  ],
}

export default lesson
