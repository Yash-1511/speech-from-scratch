import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { TransducerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 4.4.
const lesson: Lesson = {
  id: 'm04-l04',
  title: 'RNN-Transducer',
  summary: 'A small decoder remembers what it already wrote. At each frame the model writes the next token or moves on, so text comes out while audio streams in.',
  mystery: 'CTC forgets what it already wrote. Can a model remember its words and still write while you are talking?',
  cliffhanger: 'Walking the grid, only 3 of 11 moves wrote anything. The rest were blanks. Could the model skip the empty ones?',
  minutes: 20,
  level: 'intermediate',
  notebook: 'notebooks/m04-l04-transducer.ipynb',
  youWillLearn: [
    'What CTC cannot do: remember what it wrote',
    'The three parts: encoder, prediction network, joint network',
    'How decoding walks a grid of frames and tokens',
    'How training adds up every path on that grid',
    'Why transducers can stream',
  ],
  readouts: [
    { id: 'frame', label: 'Frame', value: '—', tone: 'orange' },
    { id: 'written', label: 'Written', value: '—', tone: 'blue' },
    { id: 'steps', label: 'Decoder steps', value: '—', tone: 'amber' },
    { id: 'prob', label: 'P(path)', value: '—', tone: 'green' },
  ],
  legend: [
    { label: 'audio frames', tone: 'orange', shape: 'square' },
    { label: 'joint network, tokens written', tone: 'blue' },
    { label: 'prediction network, its memory', tone: 'violet' },
  ],
  Stage: TransducerStage,
  steps: [
    {
      title: 'CTC forgets what it wrote',
      short: 'Forgets',
      kind: 'problem',
      body: (
        <>
          <p>Back to "the cat sat" from the last lesson. At the last letter, the frame alone says d 50%, t 40%, so CTC writes "sad". It never looks at the letters it wrote.</p>
          <p>
            Turn on the text so far: it makes t 70% and d 5%. Together, t wins at 92%. A <b>transducer</b> builds that memory in. These numbers are made up to show the idea.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Table: frame alone' },
        { op: '+', text: 'Toggle: also use the text so far' },
      ],
    },
    {
      title: 'A second network remembers the text',
      short: 'Predictor',
      kind: 'idea',
      body: (
        <>
          <p>
            The encoder turns audio into frames, as before. The <b>prediction network</b> reads the tokens written so far, like a small language model.
          </p>
          <p>The joint network, in blue, takes one frame and that memory and gives a chance for every token plus the blank. The first version used a recurrent network for prediction, hence RNN-T.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Encoder → Joint ← Prediction' }],
    },
    {
      title: 'Up writes a token, right moves a frame',
      short: 'Grid',
      kind: 'idea',
      body: (
        <>
          <p>
            Decoding walks a <b>grid</b>: 8 frames left to right, tokens written so far from bottom to top.
          </p>
          <p>Each move goes up, writing the next token on the same frame, or right, a blank that moves to the next frame. Unlike CTC, one frame can hold several tokens.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Grid · 8 frames × "cat"' },
        { op: '+', text: 'Blue path from bottom left to top right' },
      ],
    },
    {
      title: 'Walk the grid yourself',
      short: 'Walk it',
      kind: 'try',
      body: (
        <>
          <p>Press Write or Blank to walk from start to end. The bars show what the joint network says at your spot; the blue bar is the likelier move.</p>
          <p>Follow it and your path is likely. Write too early or too late and P(path) drops. Every finished path spells "cat"; they differ in when each letter is written.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Buttons · Write, Blank, Undo' },
        { op: '+', text: 'Joint network bars at your spot' },
      ],
    },
    {
      title: 'Check: up and right on the grid',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'grid-moves',
        question: 'A transducer decodes by walking a grid of frames and tokens. What do a move up and a move right mean?',
        choices: ['Up writes the next token, right is a blank that moves to the next frame', 'Up moves to the next frame, right writes the next token', 'Up is a blank, right writes two tokens'],
        answer: 0,
        explain: 'Up writes a token and stays on the frame, so one frame can hold several tokens. Right writes nothing and moves on.',
      },
    },
    {
      title: 'Guess how many moves greedy needs',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>To transcribe, greedy decoding takes the likelier move at every point until it reaches the top right.</p>
          <p>The grid has 8 frames and 3 tokens. How many moves does it take?</p>
        </>
      ),
      choices: ['8', '11', '24'],
      changed: [{ op: '-', text: 'Your path' }],
    },
    {
      title: 'Greedy takes frames plus tokens moves',
      short: 'Greedy',
      kind: 'idea',
      body: (
        <>
          <p>Eleven. Each frame needs one blank to leave it, and each token needs one write: 8 + 3.</p>
          <p>After each written token, the prediction network updates its memory, so the next choice knows the text so far.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Greedy path, one move at a time' },
        { op: '~', text: 'Decoder steps — → 11' },
      ],
      code: {
        language: 'text',
        source: `t, text = 0, []
while t < frames:
    best = argmax(joint(encoder[t], predictor(text)))
    if best == BLANK:
        t += 1                 # move to the next frame
    else:
        text.append(best)      # write, stay on this frame`,
        highlight: [3],
      },
    },
    {
      title: 'A model that remembers must wait, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a model that uses the text it wrote must hear the whole sentence first, the way you read a page before you sum it up. So it could never caption your hello while you say it.</p>
          <p>The next step lets the frames of "cat" arrive one at a time and tests the belief.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Greedy path on the grid' }],
    },
    {
      title: 'Text while you talk',
      short: 'Live',
      kind: 'try',
      body: (
        <>
          <p>The walk only looks at frames up to the current one. Watch the frames arrive, or drag Frames heard: each token turns blue as soon as its frame is heard.</p>
          <p>
            This is <b>streaming</b>: captions while someone is still speaking. It works when the encoder also looks only backward, or a short way ahead.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Frames arriving one by one' },
        { op: '+', text: 'Text so far, growing · Frames heard slider' },
      ],
    },
    {
      title: 'Check: can it write while you talk?',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'transducer-streams',
        question: 'A transducer remembers the text it already wrote. Can it still write words while you are talking?',
        choices: ['Yes, each token comes out as soon as its frame arrives', 'No, it must hear the whole sentence first', 'Only if it forgets the text it wrote'],
        answer: 0,
        explain: 'The walk only uses frames up to the current one and the tokens already written. The memory looks back, never ahead.',
      },
    },
    {
      title: 'Training adds every path on the grid',
      short: 'Training',
      kind: 'idea',
      body: (
        <>
          <p>Training does not know the alignment either. As with CTC, it adds up the chance of every path that writes the true text.</p>
          <p>
            Each point is reached from the left by a blank or from below by a token. Fill the grid in that order and the top right holds P(text). The <b>transducer loss</b> is minus its logarithm.
          </p>
        </>
      ),
      changed: [
        { op: '-', text: 'Single path' },
        { op: '+', text: 'Every cell shaded by its forward sum' },
      ],
    },
    {
      title: 'Parakeet and Nemotron use transducers',
      short: 'Real use',
      kind: 'case',
      body: (
        <>
          <p>NVIDIA's Parakeet family includes RNN-T versions at 0.6 and 1.1 billion parameters.</p>
          <p>
            Its streaming model, nemotron-3.5-asr-streaming-0.6b, pairs a streaming FastConformer encoder with an RNN-T decoder <Cite to={['models:N1']} />.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Cards · Parakeet RNN-T · Nemotron streaming' }],
    },
    {
      title: 'Remember the text, walk the grid',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Knowing "the cat sa" turned d 50% into t 92%.</li>
          <li>The blue joint mixed one frame with the text's memory.</li>
          <li>Up wrote a token, right moved a frame: 8 + 3 = 11 moves.</li>
          <li>Training summed every path into each cell.</li>
          <li>Myth broken: tokens turned blue as their frames arrived.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
