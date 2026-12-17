import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { FastConformerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 5.4.
const lesson: Lesson = {
  id: 'm05-l04',
  title: 'FastConformer and long audio',
  summary: '8× subsampling and limited-context attention make an hour of audio affordable for one encoder pass.',
  mystery: 'Feed an hour of audio to an encoder and attention must compare every frame with every other. How can one pass over an hour be affordable?',
  cliffhanger: 'The machine is designed, but it knows nothing yet. It needs thousands of hours of recordings like yours, with their words. Where from?',
  minutes: 14,
  level: 'intermediate',
  notebook: 'notebooks/m05-l04-fastconformer.ipynb',
  youWillLearn: [
    'Why full attention cannot hold an hour of audio',
    'What 8× subsampling saves over 4×',
    'How limited-context attention makes cost grow in a straight line',
    'How stacked layers still connect distant frames',
  ],
  readouts: [
    { id: 'audio', label: 'Audio', value: '1 h', tone: 'amber' },
    { id: 'frames', label: 'Frames', value: 90000, tone: 'blue' },
    { id: 'pairs', label: 'Pairs, one layer', value: '8.1 billion', tone: 'pink' },
    { id: 'memory', label: 'Score memory', value: '130 GB', tone: 'red' },
  ],
  legend: [
    { label: 'sound', tone: 'amber', shape: 'dot' },
    { label: 'frames', tone: 'blue', shape: 'square' },
    { label: 'attention scores', tone: 'pink', shape: 'dot' },
    { label: 'GPU memory used', tone: 'green', shape: 'ring' },
  ],
  Stage: FastConformerStage,
  steps: [
    {
      title: 'An hour of audio',
      short: 'One hour',
      kind: 'problem',
      body: (
        <>
          <p>Your hello is a few seconds. Can one encoder pass hold an hour-long meeting? After 4× subsampling it is 90 000 frames, and full attention scores every pair: 8.1 billion per layer.</p>
          <p>Store each score in 2 bytes, for 8 attention heads, and that alone is 130 GB: more than a whole 80 GB GPU.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Readouts · 90 000 frames · 8.1 billion pairs · 130 GB' }],
    },
    {
      title: '8× subsampling leaves a quarter of the pairs',
      short: 'Quarter',
      kind: 'idea',
      body: (
        <>
          <p>
            <b>FastConformer</b> is NVIDIA's Conformer that downsamples 8× at the input, not 4×: 12.5 frames a second instead of 25. Its downsampling also uses cheaper depthwise-separable convolutions <Cite to={['models:P6']} />.
          </p>
          <p>Half the frames on each side leaves a quarter of the square: 2 billion pairs. Still 32 GB for one layer.</p>
        </>
      ),
      aside: { label: 'Watch out', body: <>The course's <code>ConformerEncoder(subsampling=8)</code> keeps plain convolutions and full attention, so it stands in for FastConformer rather than copying it.</> },
      changed: [
        { op: '~', text: 'Frames 90 000 → 45 000' },
        { op: '~', text: 'Pairs 8.1 billion → 2.0 billion · memory 130 → 32 GB' },
      ],
      code: {
        language: 'python',
        source: `from sfs.models import ConformerEncoder

enc = ConformerEncoder(n_mels=80, d_model=144, n_layers=8,
                       n_heads=4, subsampling=8)     # 12.5 frames/s`,
        highlight: [4],
      },
    },
    {
      title: 'Score only a band of neighbours',
      short: 'Band',
      kind: 'idea',
      body: (
        <>
          <p>
            Most of what a frame needs is nearby. With <b>limited-context attention</b>, each frame scores only a window on each side: here 3, so 156 of 576 pairs.
          </p>
          <p>The scored pairs form a pink band along the diagonal. Dashed cells are never computed. Switch to Full to compare. The band's width does not grow with the audio.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Pair grid · 24 × 24 · band of 3 each side' },
        { op: '~', text: 'Readouts at 128 frames each side · pairs 2.0 billion → 11.6 million · memory 32 GB → 185 MB' },
      ],
      code: {
        language: 'python',
        source: `import torch

def local_mask(n, context):
    i = torch.arange(n)[:, None]
    j = torch.arange(n)[None, :]
    return (i - j).abs() <= context        # True where a score is allowed

print(local_mask(6, 1).int())`,
        highlight: [6],
      },
    },
    {
      title: 'Check: half the frames',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'half-frames-quarter-pairs',
        question: 'Going from 4× to 8× subsampling halves the number of frames. What happens to the number of pairs full attention scores?',
        choices: ['It drops to a quarter', 'It halves', 'It stays the same'],
        answer: 0,
        explain: 'Full attention scores frames × frames, so half on each side leaves a quarter: 8.1 billion became 2.0 billion for an hour.',
      },
    },
    {
      title: 'Push the length',
      short: 'Longer',
      kind: 'try',
      body: (
        <>
          <p>Drag the audio length from 10 seconds to an hour. Switch between 4× and 8×, and between full and limited attention. The dashed line is a whole A100.</p>
          <p>The chart counts only one layer's attention scores: frames × frames for full, frames × window for limited, 8 heads, 2 bytes each.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Memory chart, log axes · 80 GB line' },
        { op: '+', text: 'Length, subsampling, attention and context controls' },
      ],
    },
    {
      title: 'Guess how limited context grows',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>With full attention, twice the audio costs 4 times as much memory, because the square grows on both sides.</p>
          <p>With the band of limited context, what does twice the audio cost?</p>
        </>
      ),
      choices: ['4 times as much', 'Twice as much', 'The same'],
      changed: [{ op: '~', text: 'Back to the band of scored pairs' }],
    },
    {
      title: 'Limited context grows in a straight line',
      short: 'Linear',
      kind: 'idea',
      body: (
        <>
          <p>Twice as much. Each new frame adds the same band width of scores, so the blue line rises straight while full attention curves up.</p>
          <p>
            Cost that grows in proportion to length is called <b>linear</b>. That is what makes hour-long audio possible.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Linear chart · full vs limited 128 each side' },
        { op: '+', text: 'Readout tiles at the chosen minutes' },
      ],
    },
    {
      title: 'Check: which cost grows in a straight line',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'limited-context-linear',
        question: 'You double the length of the audio. Which attention cost doubles, instead of growing four times?',
        choices: ['Limited-context attention', 'Full attention', 'Neither, both grow four times'],
        answer: 0,
        explain: 'Each new frame adds the same band of scores, so limited context grows in a straight line. Full attention grows with the square.',
      },
    },
    {
      title: 'A small window means a tiny view, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: if each frame scores only a band of neighbours, the model can only ever see a few seconds around each frame. The topic of the meeting and the speaker's voice are lost.</p>
          <p>The pink band does look narrow. The next step stacks layers and tests the belief.</p>
        </>
      ),
      changed: [{ op: '~', text: 'Back to the band of scored pairs' }],
    },
    {
      title: 'Depth widens the reach',
      short: 'Reach',
      kind: 'try',
      body: (
        <>
          <p>A frame still needs that far context, and limited context does not cut it off.</p>
          <p>Layer 2 reads frames that already read their neighbours in layer 1. Add layers and watch the tinted reach widen by one window per layer.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'A small window per layer is not a small view overall. 3 layers of 128 frames each side already reach about 31 s.' },
      changed: [
        { op: '+', text: 'Reach strip around frame 25' },
        { op: '+', text: 'Layers slider · context slider' },
      ],
    },
    {
      title: 'Check: what a stack of windows sees',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'depth-widens-reach',
        question: 'Each layer of an encoder attends only 128 frames each side. How far can a frame see after several stacked layers?',
        choices: ['One window wider per layer', 'Still only 128 frames each side', 'The whole recording after one layer'],
        answer: 0,
        explain: 'Layer 2 reads frames that already read their neighbours, so the reach grows by one window per layer: about 31 s after 3 layers.',
      },
    },
    {
      title: 'What NVIDIA reports',
      short: 'NVIDIA',
      kind: 'case',
      body: (
        <>
          <p>The FastConformer paper reports it as 2.8× faster than Conformer. On an A100 80GB, Parakeet v3 handles up to 24 minutes with full attention and up to 3 hours with local attention <Cite to={['models:P6', 'models:P1']} />.</p>
          <p>Our chart counts only the scores. A real model also needs memory for weights and other activations, so its limits arrive sooner.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Panels · subsampling · speed · long audio' }],
    },
    {
      title: 'Fewer frames, fewer pairs per frame',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>4×, one hour: 130 GB, red.</li>
          <li>8× cut it to 32 GB.</li>
          <li>The pink band: 156 of 576.</li>
          <li>Each layer widened its reach.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
