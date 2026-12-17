import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { TdtStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, guess, cliffhanger) come from docs/STORY.md, chapter 4.5. It has no myth: the guess carries the surprise.
const lesson: Lesson = {
  id: 'm04-l05',
  title: 'Token-and-Duration Transducer',
  summary: 'Walk the same grid as a transducer, but also predict how many frames to skip. Most steps of a transducer are blanks, and TDT jumps over them.',
  mystery: 'Only 3 of 27 transducer steps write anything. Why walk every frame when most of them say nothing?',
  cliffhanger: 'CTC, transducers and TDT all walk the frames. Whisper does not walk them at all. How else could a model write?',
  minutes: 15,
  level: 'advanced',
  notebook: 'notebooks/m04-l05-tdt.ipynb',
  youWillLearn: [
    'Why most transducer steps are blanks',
    'What the duration output adds to the joint network',
    'How skips of 0 to 4 frames walk the grid',
    'How many decoder steps TDT saves',
    'Why this makes Parakeet fast',
  ],
  readouts: [
    { id: 'rnnt', label: 'RNN-T steps', value: '—', tone: 'orange' },
    { id: 'tdt', label: 'TDT steps', value: '—', tone: 'blue' },
    { id: 'saved', label: 'Fewer by', value: '—', tone: 'green' },
    { id: 'max', label: 'Longest skip', value: '—', tone: 'violet' },
  ],
  legend: [
    { label: 'write step, tokens written', tone: 'blue' },
    { label: 'blank step', tone: 'sand', shape: 'ring' },
    { label: 'skip chosen', tone: 'green', shape: 'square' },
  ],
  Stage: TdtStage,
  steps: [
    {
      title: 'Only 3 of 27 steps write anything',
      short: 'Blanks',
      kind: 'problem',
      body: (
        <>
          <p>A transducer reads 24 frames of "the cat sat", one word per token, a sentence shorter to draw than your hello. It takes 27 steps, and only the 3 blue write steps produce anything.</p>
          <p>Each grey blank step still runs the joint network, only to learn that nothing happens on that frame. Speech is full of such frames: inside long sounds, and in pauses.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'RNN-T path · 24 frames' },
        { op: '+', text: 'Bars · 3 write steps · 24 blank steps' },
      ],
    },
    {
      title: 'Predict a duration too',
      short: 'Duration',
      kind: 'idea',
      body: (
        <>
          <p>
            A Token-and-Duration Transducer, or <b>TDT</b>, gives its joint network a second output: how many frames to skip next, from 0 to 4.
          </p>
          <p>At the start the first word is three frames away, so the joint says blank, skip 3. Drag the duration to see where each choice lands.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Two outputs · what to write · how far to skip' },
        { op: '+', text: 'Duration slider · 1 to 4' },
      ],
      code: {
        language: 'python',
        source: `logits = joint(enc[t], pred(text))         # one vector per step
token_logits = logits[:vocab + 1]          # tokens and the blank
dur_logits = logits[vocab + 1:]            # durations 0, 1, 2, 3, 4
token = token_logits.argmax()
skip = dur_logits.argmax()`,
        highlight: [3, 5],
      },
    },
    {
      title: 'Guess how many steps TDT needs',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Back to the full grid. The transducer took 27 steps over these 24 frames.</p>
          <p>If every step can now skip up to 4 frames, how many steps does TDT need for the same text?</p>
        </>
      ),
      choices: ['About 20', 'About 14', '7'],
      changed: [{ op: '~', text: 'Back to the 24-frame grid' }],
    },
    {
      title: 'Seven jumps instead of 27 steps',
      short: 'Jumps',
      kind: 'idea',
      body: (
        <>
          <p>Seven. A blank jumps ahead to where the next word starts. A word is written and the decoder skips past its sound.</p>
          <p>Same grid, same text, 3.9 times fewer steps. Watch the path jump.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Skipping does not drop audio. The encoder still read every frame. TDT only skips running the joint network on frames where nothing happens.' },
      changed: [
        { op: '+', text: 'TDT path, one jump at a time' },
        { op: '~', text: 'TDT steps — → 7 · Fewer by — → 3.9×' },
      ],
      code: {
        language: 'text',
        source: `t, text = 0, []
while t < frames:
    token, skip = joint(encoder[t], predictor(text))
    if token != BLANK:
        text.append(token)
    t += skip                  # a blank always skips at least 1`,
        highlight: [6],
      },
    },
    {
      title: 'Check: what TDT predicts',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'tdt-predicts-skip',
        question: 'At every step a Token-and-Duration Transducer predicts the next token or a blank. What else does it predict?',
        choices: ['How many frames to skip next', 'How loud the next frame is', 'The next three tokens at once'],
        answer: 0,
        explain: 'A second output picks a skip of 0 to 4 frames. On "the cat sat" that cut 27 steps to 7.',
      },
    },
    {
      title: 'Pauses save the most steps, not the biggest share',
      short: 'Savings',
      kind: 'try',
      body: (
        <>
          <p>Drag the longest skip from 1 to 4 and switch how the speech is paced. The blue bar is TDT's steps.</p>
          <p>Pauses leave the most empty frames, so they save the most steps. But no skip covers more than 4 frames, so a long pause still costs one step per 4 frames, and the share saved barely moves.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Longest skip slider · 1 to 4' },
        { op: '+', text: 'Speech · fast / normal / with pauses' },
      ],
    },
    {
      title: 'Skip zero lets two tokens share a frame',
      short: 'Skip 0',
      kind: 'idea',
      body: (
        <>
          <p>A duration of 0 means: write this token and stay on the same frame. The next token can then be written there too.</p>
          <p>Here "c" and "a" share frame 3. A blank can never skip 0, or the decoder would never move.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Path with c and a on one frame' }],
    },
    {
      title: 'Training adds every path with jumps',
      short: 'Training',
      kind: 'idea',
      body: (
        <>
          <p>From one point there are now nine moves, the dashed lines: write and skip 0 to 4, or blank and skip 1 to 4.</p>
          <p>Training still adds up every path that writes the true text. A move's chance is the token chance times the skip chance, so the model learns both at once.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Nine dashed moves from one point' }],
    },
    {
      title: 'Check: why a blank never skips 0',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'blank-never-skips-zero',
        question: 'In a TDT, a written token can skip 0 frames, but a blank always skips at least 1. Why?',
        choices: ['A blank that skips 0 would leave the decoder stuck on one frame', 'Blanks are always exactly one frame long', 'The encoder cannot read the same frame twice'],
        answer: 0,
        explain: 'A token with skip 0 lets the next token share the frame, as "c" and "a" did. A blank writes nothing, so skip 0 would never move.',
      },
    },
    {
      title: 'This is what makes Parakeet fast',
      short: 'Parakeet',
      kind: 'case',
      body: (
        <>
          <p>
            The TDT paper reports up to 2.82× faster inference than a standard transducer, at similar or better accuracy. NVIDIA's parakeet-tdt-0.6b-v3 uses a TDT decoder on a FastConformer encoder <Cite to={['models:P5', 'models:P1']} />.
          </p>
          <p>The toy saves more than that, because a real model also spends time in its encoder, which skipping does not shorten.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Cards · Parakeet · two savings' }],
    },
    {
      title: 'Predict the token and the skip',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The transducer spent 24 of its 27 steps on grey blanks.</li>
          <li>TDT's joint also chose a skip: blank, skip 3 at the start.</li>
          <li>The same grid took 7 jumps instead of 27 steps.</li>
          <li>Skip 0 put "c" and "a" on one frame. A blank always moved on.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
