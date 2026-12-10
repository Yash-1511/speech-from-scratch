import type { Lesson } from '../../../engine/types'
import { AttentionStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm03-l04',
  title: 'Attention',
  summary: 'Each frame of sound looks at every other frame, scores how useful each one is, and borrows a weighted mix of what they hold.',
  minutes: 18,
  level: 'intermediate',
  notebook: 'notebooks/m03-l04-attention.ipynb',
  youWillLearn: [
    'Why one frame on its own is not enough',
    'How a query and a key give a match score',
    'How softmax turns scores into shares',
    'What heads and positions add',
    'Why attention gets expensive on long audio',
  ],
  readouts: [
    { id: 'frames', label: 'Frames', value: '—' },
    { id: 'weights', label: 'Attention weights', value: '—' },
    { id: 'query', label: 'Asking frame', value: '—' },
  ],
  Stage: AttentionStage,
  steps: [
    {
      title: 'One frame is not enough',
      kind: 'problem',
      body: (
        <>
          <p>
            Here is a made-up utterance, "a i s a u", cut into 24 <b>frames</b> of 40 ms each. Speech models see audio as a row of frames like this.
          </p>
          <p>A single frame holds 40 ms of sound. To know which word it belongs to, it needs what came before and after. Attention is how a frame gets that.</p>
        </>
      ),
      keyIdea: 'A frame alone is a tiny slice. Its meaning depends on the frames around it.',
    },
    {
      title: 'Ask and answer',
      kind: 'concept',
      body: (
        <>
          <p>
            Every frame makes a <b>query</b>: a list of numbers that says what it is looking for. Every frame also makes a <b>key</b>: a list that says what it holds. In this demo both are simply the frame's own features. A trained layer first multiplies the features by learned matrices to make them.
          </p>
          <p>
            Multiply a query and a key number by number and add up. This is a <b>dot product</b>. A big result means a good match. Drag both sliders and compare two "a" frames with an "a" and an "s".
          </p>
        </>
      ),
      keyIdea: 'Match score = query · key. Similar lists give a big score.',
    },
    {
      title: 'Scores become shares',
      kind: 'concept',
      body: (
        <>
          <p>One frame scores every frame, including itself. Some scores are negative, and they do not add up to anything useful yet.</p>
          <p>
            <b>Softmax</b> fixes that. It makes every score positive and scales them to add up to 100%. Each share is an <b>attention weight</b>. Raise the sharpness and the biggest scores take almost everything.
          </p>
        </>
      ),
      keyIdea: 'Softmax turns any list of scores into shares that sum to one.',
      code: {
        language: 'python',
        source: `import torch

q, k = x @ Wq, x @ Wk                 # [frames, d] each
scores = q @ k.T / d ** 0.5           # one score per pair of frames
weights = scores.softmax(dim=-1)      # each row sums to 1`,
        highlight: [5],
      },
    },
    {
      title: 'Who borrows from whom',
      kind: 'try',
      body: (
        <>
          <p>Put all rows together and you get a grid: one row per frame asking, one column per frame answering.</p>
          <p>Hover a row, or click a frame. An "a" frame borrows mostly from the other "a" frames, even the ones far away. Silence borrows from silence.</p>
        </>
      ),
      keyIdea: 'The attention grid shows, for every frame, which frames it takes information from.',
    },
    {
      title: 'Borrow the values',
      kind: 'concept',
      body: (
        <>
          <p>
            Each frame also makes a <b>value</b>: what it gives when chosen. The output for a frame is the weighted average of every value, using its row of weights.
          </p>
          <p>Compare the two pictures. After attention, each frame carries a blend of the frames that matched it. Move the sharpness and see the blend change.</p>
        </>
      ),
      keyIdea: 'Output of a frame = sum over all frames of (attention weight × value).',
      code: {
        language: 'python',
        source: `from sfs.models import MultiHeadSelfAttention

attn = MultiHeadSelfAttention(d_model=144, n_heads=4)
out = attn(x)                    # x: [batch, frames, 144]
grid = attn.last_weights         # [batch, heads, frames, frames]`,
        highlight: [4, 5],
      },
    },
    {
      title: 'Where is each frame',
      kind: 'concept',
      body: (
        <>
          <p>Attention alone ignores order. Shuffle the frames and each one finds the same matches. Speech needs order: "a s" is not "s a".</p>
          <p>
            So models add <b>position</b> information. Here a head scores frames by distance alone. Its grid is a bright band along the diagonal: each frame looks at its neighbours.
          </p>
        </>
      ),
      keyIdea: 'Position information lets attention prefer nearby frames and know what came first.',
    },
    {
      title: 'Many heads at once',
      kind: 'concept',
      body: (
        <>
          <p>
            A layer runs several attention grids side by side. Each is a <b>head</b> with its own queries and keys. One head can match sounds while another watches neighbours.
          </p>
          <p>Switch between three heads. A trained model learns what each head should look for.</p>
        </>
      ),
      keyIdea: 'Several heads let one layer look for several kinds of help at once.',
    },
    {
      title: 'The cost of long audio',
      kind: 'case',
      body: (
        <>
          <p>The grid has one weight for every pair of frames. Ten times more frames means a hundred times more weights.</p>
          <p>
            That is why encoders first shrink the frame rate. NVIDIA's FastConformer, used in Parakeet, shrinks it 8× (<code>docs/research/models.md</code>). Module 05 shows how. Drag the audio length.
          </p>
        </>
      ),
      keyIdea: 'Attention cost grows with the square of the number of frames.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Each frame makes a query, a key and a value.</li>
            <li>Query times key gives a score. Softmax turns scores into weights.</li>
            <li>Each frame's output is a weighted mix of all values.</li>
            <li>Position information and several heads make it useful for speech.</li>
            <li>The cost grows with the square of the frame count.</li>
          </ul>
          <p>Next, look inside real attention weights in the notebook. Then module 04 turns frames into text.</p>
        </>
      ),
      keyIdea: 'Each frame looks at every other frame and decides what to borrow.',
    },
  ],
}

export default lesson
