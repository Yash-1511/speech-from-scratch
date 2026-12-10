import type { Lesson } from '../../../engine/types'
import { TdtStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm04-l05',
  title: 'Token-and-Duration Transducer',
  summary: 'Walk the same grid as a transducer, but also predict how many frames to skip. Most steps of a transducer are blanks, and TDT jumps over them.',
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
    { id: 'rnnt', label: 'RNN-T steps', value: '—' },
    { id: 'tdt', label: 'TDT steps', value: '—' },
    { id: 'saved', label: 'Fewer by', value: '—' },
    { id: 'max', label: 'Longest skip', value: '—' },
  ],
  Stage: TdtStage,
  steps: [
    {
      title: 'Most steps say nothing',
      kind: 'problem',
      body: (
        <>
          <p>Here is a transducer reading 24 frames of "the cat sat", one word per token. It takes 27 steps. Only 3 of them write anything.</p>
          <p>Each blank step still runs the joint network, only to learn that nothing happens on that frame. Speech has many such frames: inside long sounds, and in pauses.</p>
        </>
      ),
      keyIdea: 'A transducer pays one step for every frame, even the empty ones.',
    },
    {
      title: 'Predict a duration too',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>Token-and-Duration Transducer</b>, or <b>TDT</b>, gives its joint network a second output: how many frames to skip next. This is the <b>duration</b>, here from 0 to 4.
          </p>
          <p>At the start, the first word is three frames away. So the joint says blank, and skip 3. Drag the duration to see where each choice goes.</p>
        </>
      ),
      keyIdea: 'Each TDT step outputs a token or blank, plus how far to jump.',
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
      title: 'Walk with jumps',
      kind: 'concept',
      body: (
        <>
          <p>Now the walk moves in jumps. A blank skips ahead to where the next word starts. A word is written and the decoder skips past its sound.</p>
          <p>The same grid, the same text, in a handful of steps.</p>
        </>
      ),
      keyIdea: 'Same grid, same answer, far fewer steps.',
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
      title: 'Count the steps saved',
      kind: 'try',
      body: (
        <>
          <p>Drag the longest skip from 1 to 4 frames and switch how the speech is paced. The bars compare decoder steps.</p>
          <p>Long skips matter most where little happens: long sounds and pauses. Fast speech leaves fewer empty frames to skip. Compare how many steps each one saves. Pauses save the most steps, but not a bigger share of them: no skip covers more than 4 frames, so a long pause still costs one step for every 4 frames.</p>
        </>
      ),
      keyIdea: 'The longer the allowed skip, the fewer steps. Pauses save the most steps, though not the biggest share.',
    },
    {
      title: 'Skip zero',
      kind: 'concept',
      body: (
        <>
          <p>A duration of 0 means: write this token and stay on the same frame. The next token can then be written there too.</p>
          <p>Here "c" and "a" share a frame. A blank cannot skip 0, or the decoder would never move.</p>
        </>
      ),
      keyIdea: 'Duration 0 lets two tokens share one frame. A blank always moves forward.',
    },
    {
      title: 'Training with jumps',
      kind: 'concept',
      body: (
        <>
          <p>From each point there are now many moves: a token or a blank, each with several skips. Training still adds up every path that writes the true text.</p>
          <p>The chance of a move is the token chance times the skip chance. The model learns both at once.</p>
        </>
      ),
      keyIdea: 'TDT loss sums over paths with jumps, so the model learns tokens and durations together.',
    },
    {
      title: 'This is what makes Parakeet fast',
      kind: 'case',
      body: (
        <>
          <p>
            The TDT paper reports up to 2.82× faster inference than a standard transducer, at similar or better accuracy. NVIDIA's parakeet-tdt-0.6b-v3 uses a TDT decoder on a FastConformer encoder (<code>docs/research/models.md</code>).
          </p>
          <p>The toy here saves more than that. A real model also spends time in its encoder, which skipping does not shorten.</p>
        </>
      ),
      keyIdea: 'Fewer frames from the encoder, then fewer steps over those frames.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Most transducer steps are blanks that only move to the next frame.</li>
            <li>TDT's joint network also predicts how many frames to skip.</li>
            <li>A token can skip 0 to stay on its frame. A blank skips at least 1.</li>
            <li>Training adds every path with jumps, like the transducer loss.</li>
          </ul>
          <p>Next, count the steps yourself in the notebook. Then see Whisper's very different approach.</p>
        </>
      ),
      keyIdea: 'Also predict how many frames to skip. This is what makes Parakeet fast.',
    },
  ],
}

export default lesson
