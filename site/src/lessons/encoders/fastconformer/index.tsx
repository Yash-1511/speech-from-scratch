import type { Lesson } from '../../../engine/types'
import { FastConformerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm05-l04',
  title: 'FastConformer and long audio',
  summary: '8× subsampling and limited-context attention make an hour of audio affordable for one encoder pass.',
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
    { id: 'audio', label: 'Audio', value: '1 h' },
    { id: 'frames', label: 'Frames', value: 90000 },
    { id: 'pairs', label: 'Pairs, one layer', value: '8.1 billion' },
    { id: 'memory', label: 'Score memory', value: '130 GB' },
  ],
  Stage: FastConformerStage,
  steps: [
    {
      title: 'An hour of audio',
      kind: 'problem',
      body: (
        <>
          <p>A lecture or a meeting can run an hour. After 4× subsampling that is 90 000 frames. Full attention scores every pair: 8.1 billion scores per layer.</p>
          <p>
            Store each score in <b>bf16</b>, a 2-byte number format, for 8 attention <b>heads</b>. That alone needs more memory than a whole 80 GB GPU.
          </p>
        </>
      ),
      keyIdea: 'Full attention memory grows with the square of the audio length. An hour does not fit.',
    },
    {
      title: 'Subsample 8×',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>FastConformer</b> is NVIDIA's Conformer that downsamples 8× at the input, not 4×. Its encoder reads 12.5 frames a second instead of 25. Its downsampling stage also uses cheaper depthwise-separable convolutions (see <code>docs/research/models.md</code>).
          </p>
          <p>Half the frames means a quarter of the pairs. That helps a lot, but an hour still needs tens of gigabytes per layer.</p>
          <p>
            The course's <code>ConformerEncoder(subsampling=8)</code> keeps plain convolutions and full attention, so it stands in for FastConformer rather than copying it.
          </p>
        </>
      ),
      keyIdea: '8× subsampling gives 4 times fewer attention pairs than 4×.',
      code: {
        language: 'python',
        source: `from sfs.models import ConformerEncoder

enc = ConformerEncoder(n_mels=80, d_model=144, n_layers=8,
                       n_heads=4, subsampling=8)     # 12.5 frames/s`,
        highlight: [4],
      },
    },
    {
      title: 'Limited context',
      kind: 'concept',
      body: (
        <>
          <p>
            Most of what a frame needs is nearby. With <b>limited-context attention</b>, each frame only scores a window of frames on each side.
          </p>
          <p>The scored pairs form a band along the diagonal. Switch between full and limited to compare. The band's width does not depend on how long the audio is.</p>
        </>
      ),
      keyIdea: 'Limited context scores a fixed number of neighbours per frame, not every frame.',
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
      title: 'Push the length',
      kind: 'try',
      body: (
        <>
          <p>Drag the audio length from 10 seconds to an hour. Switch between 4× and 8×, and between full and limited attention.</p>
          <p>The chart counts only attention scores for one layer: frames × frames for full, frames × window for limited, 8 heads, 2 bytes each.</p>
        </>
      ),
      keyIdea: 'At one hour, full attention overflows the GPU. Limited context needs well under 1 GB per layer.',
    },
    {
      title: 'A straight line',
      kind: 'concept',
      body: (
        <>
          <p>With full attention, twice the audio costs 4 times as much. With limited context, twice the audio costs twice as much.</p>
          <p>Cost that grows in proportion to length is called <b>linear</b>. That is what makes hour-long audio possible.</p>
        </>
      ),
      keyIdea: 'Limited context turns a square cost into a linear one.',
    },
    {
      title: 'Seeing far through depth',
      kind: 'try',
      body: (
        <>
          <p>A frame still needs some far context: the topic, the speaker's voice. Limited context does not cut it off completely.</p>
          <p>Layer 2 reads frames that already read their neighbours in layer 1. Add layers and watch the reach widen.</p>
        </>
      ),
      keyIdea: 'Each stacked layer widens how far a frame can see by one window.',
    },
    {
      title: 'What NVIDIA reports',
      kind: 'case',
      body: (
        <>
          <p>The FastConformer paper reports it as 2.8× faster than Conformer. Parakeet v3 uses it.</p>
          <p>
            On an A100 80GB, Parakeet v3 handles up to 24 minutes with full attention and up to 3 hours with local attention. These facts are from <code>docs/research/models.md</code>.
          </p>
          <p>Our chart counts only the scores. A real model also needs memory for weights and other activations, so its limits arrive sooner.</p>
        </>
      ),
      keyIdea: 'Full attention: 24 minutes. Local attention: 3 hours. Same model, same GPU.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Full attention memory grows with the square of the length.</li>
            <li>8× subsampling gives 4 times fewer pairs than 4×.</li>
            <li>Limited-context attention scores a fixed window, so cost grows linearly.</li>
            <li>Stacked layers still connect distant frames.</li>
            <li>Together they let FastConformer read hours of audio in one pass.</li>
          </ul>
          <p>Next, measure the cost in the notebook. Then go on to training at scale.</p>
        </>
      ),
      keyIdea: 'Fewer frames, fewer pairs per frame: long audio fits.',
    },
  ],
}

export default lesson
