import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { AttentionStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 3.4.
const lesson: Lesson = {
  id: 'm03-l04',
  title: 'Attention',
  summary: 'Each frame of sound looks at every other frame, scores how useful each one is, and borrows a weighted mix of what they hold.',
  mystery: 'One 40 ms frame of your hello holds a sliver of one sound. How can that frame know which word it is part of?',
  cliffhanger: 'Your model reads hundreds of frames and must write a handful of letters. Nobody says which frame is which letter. Now what?',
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
    { id: 'frames', label: 'Frames', value: '—', tone: 'blue' },
    { id: 'weights', label: 'Attention weights', value: '—', tone: 'amber' },
    { id: 'query', label: 'Asking frame', value: '—', tone: 'green' },
  ],
  legend: [
    { label: 'the frame asking', tone: 'green', shape: 'square' },
    { label: 'blue · query, shares borrowed', tone: 'blue' },
    { label: 'violet · key', tone: 'violet' },
  ],
  Stage: AttentionStage,
  steps: [
    {
      title: 'One 40 ms frame is not enough',
      short: '1 frame',
      kind: 'problem',
      body: (
        <>
          <p>
            This made-up utterance, "a i s a u", repeats its sounds more plainly than your hello. It is cut into 24 <b>frames</b> of 40 ms each, the row of cells under the picture.
          </p>
          <p>One frame holds only its own 40 ms. To know which word it belongs to, it needs what came before and after. How can it get that?</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Features of "a i s a u"' },
        { op: '+', text: 'Frame row · 24 blocks of 40 ms' },
      ],
    },
    {
      title: 'A query and a key give a match score',
      short: 'Match',
      kind: 'try',
      body: (
        <>
          <p>Every frame makes a query, the blue bars: what it is looking for. Every frame also makes a key, the violet bars: what it holds.</p>
          <p>
            Multiply them number by number and add up. That is a <b>dot product</b>, and a big result means a good match. Drag the sliders and compare two "a" frames with an "a" and an "s".
          </p>
        </>
      ),
      aside: { label: 'Good to know', body: "Here the query and key are simply the frame's own features. A trained layer first multiplies the features by learned matrices to make them." },
      changed: [
        { op: '+', text: 'Blue query bars and violet key bars' },
        { op: '+', text: 'Match score · two frame sliders' },
      ],
    },
    {
      title: 'A frame only needs its neighbours, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a sound lasts a few frames, so a frame only needs the frames right next to it. Frame 4 should look at frames 3 and 5 and ignore the rest of the clip.</p>
          <p>The next two steps test the belief with frame 4, an "a".</p>
        </>
      ),
    },
    {
      title: 'Guess which frames an "a" borrows from',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Frame 4 is an "a". It is about to score all 24 frames and take in a share of each. Frames 15 to 19 are another "a", far away.</p>
          <p>Which frames will get the biggest shares?</p>
        </>
      ),
      choices: ['Its neighbours, frames 3 and 5', 'The other "a" frames, even far away', 'Every frame about equally'],
      changed: [
        { op: '~', text: 'Asking frame → 4 (a)' },
        { op: '-', text: 'Query and key bars' },
      ],
    },
    {
      title: 'Scores become shares',
      short: 'Softmax',
      kind: 'try',
      body: (
        <>
          <p>The grey bars are frame 4's raw scores, some below zero. The blue bars are the shares: the "a" frames take most, near and far alike.</p>
          <p>
            <b>Softmax</b> made them: it turns every score positive and scales them to add up to 100%. Each share is an attention weight. Raise the sharpness and the top scores take almost everything.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Grey raw scores and blue shares' },
        { op: '+', text: 'Sharpness slider' },
      ],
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
      title: 'Check: near or far',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'attention-near-or-far',
        question: 'A frame of an "a" scores every frame in the clip. Which frames get the biggest shares of its attention?',
        choices: ['Other "a" frames, near or far', 'Only its neighbours', 'Every frame about equally'],
        answer: 0,
        explain: 'Frame 4 gave its biggest shares to the "a" frames, including frames 15 to 19, far away.',
      },
    },
    {
      title: 'Who borrows from whom',
      short: 'The grid',
      kind: 'try',
      body: (
        <>
          <p>Put every frame's row together and you get a grid of 576 weights: one row per frame asking, one column per frame answering. Stronger colour means a bigger share.</p>
          <p>Hover a row, or click a block in the row below. An "a" borrows from the other "a" frames, even far ones. Silence borrows from silence.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Attention grid · 24 × 24' },
        { op: '+', text: 'Top three frames the asking frame borrows from' },
      ],
    },
    {
      title: 'Borrow the values',
      short: 'Values',
      kind: 'try',
      body: (
        <>
          <p>
            Each frame also makes a <b>value</b>: what it gives when chosen. A frame's output is the average of every value, weighted by its row of the grid.
          </p>
          <p>Compare the two pictures: after attention, each frame carries a blend of the frames that matched it. Move the sharpness and watch the blend change.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Features before and after attention' },
        { op: '-', text: 'Grid' },
      ],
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
      title: 'Position lets a frame prefer its neighbours',
      short: 'Position',
      kind: 'idea',
      body: (
        <>
          <p>Attention alone ignores order: shuffle the frames and each finds the same matches. But speech needs order: "a s" is not "s a".</p>
          <p>
            So models add <b>position</b> information. This head scores frames by distance alone, and its grid becomes a strong band along the diagonal: each frame looks at its neighbours.
          </p>
        </>
      ),
      changed: [{ op: '~', text: 'Grid: same sound → nearby frames' }],
    },
    {
      title: 'Many heads at once',
      short: 'Heads',
      kind: 'try',
      body: (
        <>
          <p>
            A layer runs several grids side by side. Each is a <b>head</b> with its own queries and keys, so one can match sounds while another watches neighbours.
          </p>
          <p>Switch between the three heads: same sound, neighbours, one back. A trained model learns what each head should look for.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Head switch · same sound, neighbours, one back' }],
    },
    {
      title: 'Check: what the shares add up to',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'softmax-shares-sum',
        question: 'Softmax turns one frame’s match scores into shares. What do the shares add up to?',
        choices: ['100%', 'The number of frames', 'It depends on the scores'],
        answer: 0,
        explain: 'Softmax makes every score positive and scales them to add up to 100%. Each row of the grid sums to 1.',
      },
    },
    {
      title: 'The cost of long audio',
      short: 'Cost',
      kind: 'case',
      body: (
        <>
          <p>The grid has one weight for every pair of frames, so ten times the frames means a hundred times the weights. Drag the audio length and watch the blue bars.</p>
          <p>That is why encoders shrink the frame rate first. NVIDIA's FastConformer, used in Parakeet, shrinks it 8×. Module 05 shows how.</p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: (
          <>
            The 8× figure is from the FastConformer paper: <Cite bare to={['models:P6']} />.
          </>
        ),
      },
      changed: [
        { op: '+', text: 'Weights for 100, 25 and 12.5 frames a second' },
        { op: '+', text: 'Audio length slider · 10 s' },
      ],
    },
    {
      title: 'Each frame borrows from the frames it matches',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Match: blue query times violet key gave a score; two "a" frames scored high.</li>
          <li>The myth broke: frame 4's shares went to the "a" frames, near and far.</li>
          <li>Values: after attention, each frame was a blend of its matches.</li>
          <li>Position and heads: one head lit the diagonal, another matched sounds.</li>
          <li>Cost: ten times the frames meant a hundred times the weights.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
