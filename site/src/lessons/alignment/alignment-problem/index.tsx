import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { AlignmentProblemStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 4.1.
const lesson: Lesson = {
  id: 'm04-l01',
  title: 'The alignment problem',
  summary: 'A recording has hundreds of frames and its transcript has a handful of letters, and nobody says which frame is which letter.',
  mystery: '400 frames of audio, 12 letters of text, and no map between them. How do you train a model when nobody says which frame is which letter?',
  cliffhanger: 'There are more alignments than anyone could list. What if the model never picks one, and adds them all up instead?',
  minutes: 15,
  level: 'beginner',
  notebook: 'notebooks/m04-l01-alignment-problem.ipynb',
  youWillLearn: [
    'Why frames and letters do not line up one to one',
    'What an alignment is, and the rules it follows',
    'How fast the number of possible alignments grows',
    'Why silence and double letters need a "nothing" symbol',
    'The three ways speech models get around the problem',
  ],
  readouts: [
    { id: 'frames', label: 'Frames', value: '—', tone: 'orange' },
    { id: 'letters', label: 'Letters', value: '—', tone: 'pink' },
    { id: 'right', label: 'Frames right', value: '—', unit: '%', tone: 'green' },
  ],
  legend: [
    { label: 'frame of sound', tone: 'blue', shape: 'square' },
    { label: 'letter', tone: 'pink', shape: 'square' },
    { label: 'right wire', tone: 'green' },
    { label: 'wrong wire', tone: 'orange', shape: 'ring' },
  ],
  Stage: AlignmentProblemStage,
  steps: [
    {
      title: '400 frames, 12 letters, no map',
      short: 'No map',
      kind: 'problem',
      body: (
        <>
          <p>Your hello reaches a model the same way as any recording: as frames. Four seconds of speech is 400 frames of 10 ms, the grey marks along the top. Its transcript, "speech model", has 12 characters along the bottom.</p>
          <p>
            Which frames belong to which character? Training data gives the sound and the text, but never that link. The missing link is the <b>alignment problem</b>.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: '400 frame marks · 12 characters' },
        { op: '+', text: 'Dashed lines from one character to the frames it could own' },
      ],
    },
    {
      title: 'Just split the frames evenly, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common first idea: share the frames out evenly. Five letters and 31 frames, so each letter gets its 6 or 7 frames in a row, and the map is done.</p>
          <p>We use the short word "oasis", because one word is easier to see frame by frame than your whole hello. The next two steps test the even split on it.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Frames 400 → 31 · Letters 12 → 5' },
        { op: '+', text: 'Even split · wires from frames to letters' },
      ],
    },
    {
      title: 'Guess how well an even split does',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>"oasis" has 31 frames of 40 ms and 5 letters. A standard Conformer encoder works at 40 ms <Cite to={['models:P6']} />.</p>
          <p>The simplest guess gives each letter 6 or 7 frames in a row. How many frames does that get right?</p>
        </>
      ),
      choices: ['Nearly all of them', 'About 6 in 10', 'Fewer than 1 in 4'],
    },
    {
      title: 'An even split gets 4 frames in 10 wrong',
      short: 'Even split',
      kind: 'idea',
      body: (
        <>
          <p>The even split gets 61% of frames right. Green wires are right, orange wires wrong.</p>
          <p>Turn on the real answer and compare. The "a" lasts 6 frames but the first "s" only 4, and the silence at each end belongs to no letter at all.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Frames right — → 61%' },
        { op: '+', text: 'Orange wires mark wrong frames' },
        { op: '+', text: 'Toggle: where the sounds really are' },
      ],
    },
    {
      title: 'Check: why the even split fails',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'even-split-fails',
        question: 'Sharing a word’s frames out evenly among its letters gets many frames wrong. Why?',
        choices: ['Letters last different times, and silence belongs to no letter', 'The frames are too short to hold a letter', 'The model has not been trained yet'],
        answer: 0,
        explain: 'In "oasis" the "a" lasted 6 frames and the first "s" only 4, and the silence at each end belonged to no letter. The even split got 61% right.',
      },
    },
    {
      title: 'Draw the alignment by hand',
      short: 'Draw it',
      kind: 'try',
      body: (
        <>
          <p>Pick a letter, then click or drag across the frames it covers. A vowel is a stack of bands, an s is a hiss high up, silence is empty.</p>
          <p>
            A label for every frame is an <b>alignment</b>. You can find this one because you can see it. A model starts with no idea where anything is.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Paint row · one button per frame' },
        { op: '~', text: 'Frames right 61% → your score' },
      ],
    },
    {
      title: 'Every alignment is a path down a grid',
      short: 'Path',
      kind: 'idea',
      body: (
        <>
          <p>Put letters down the side and frames along the top. Each frame fills one cell, and the filled cells make a <b>path</b> from top left to bottom right. Outlined cells are the real answer.</p>
          <p>A valid path follows the three rules on the cards, and the cards check yours.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Letters × frames grid with your path' },
        { op: '+', text: 'Three rule cards' },
      ],
      legend: [
        { label: 'filled: this frame is this letter', tone: 'orange', shape: 'square' },
        { label: 'outlined: the real answer', tone: 'sand', shape: 'ring' },
      ],
    },
    {
      title: 'The count passes 10 to the 20',
      short: 'Count',
      kind: 'try',
      body: (
        <>
          <p>With 6 frames and 3 letters there are 10 paths, all listed here. Every extra frame or letter multiplies the count.</p>
          <p>Drag the sliders to 400 frames and 12 letters. The count passes 10 to the power 20, so no computer can try them one at a time.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Frames 31 → 6 · Letters 5 → 3' },
        { op: '+', text: 'Frames and Letters sliders' },
      ],
    },
    {
      title: 'Silence and double letters need a blank',
      short: 'Blank',
      kind: 'idea',
      body: (
        <>
          <p>Pauses belong to no letter. And the "oo" in "too" runs together: five o frames in a row spell one o, not two.</p>
          <p>
            Both need a symbol that means "no letter here", the <b>blank</b>, written {'∅'}. Turn it on and the two o's come apart.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: '"too" · 8 frames' },
        { op: '+', text: 'Blank toggle' },
      ],
    },
    {
      title: 'Check: why speech needs a blank',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'why-blank',
        question: 'Frame labels use letters plus one extra symbol, the blank. Which two problems does the blank solve?',
        choices: ['Silence, and double letters like the "oo" in "too"', 'Capital letters, and punctuation', 'Noise, and loud frames'],
        answer: 0,
        explain: 'Pauses belong to no letter, and five o frames in a row spell one o. A blank between the runs splits them into two.',
      },
    },
    {
      title: 'Speech models take three ways out',
      short: 'Ways out',
      kind: 'idea',
      body: (
        <>
          <p>
            <b>CTC</b> labels every frame with a letter or a blank and adds up every alignment at once. A transducer walks the grid and decides at each point.
          </p>
          <p>An encoder-decoder writes the text like a language model and never builds an alignment. The next five lessons take them one by one.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Three cards: CTC · Transducer · Encoder-decoder' }],
    },
    {
      title: 'With the text known, find the best path',
      short: 'Forced',
      kind: 'case',
      body: (
        <>
          <p>
            Once a model is trained, ask it for the single best path that spells a known text. That is <b>forced alignment</b>.
          </p>
          <p>The model's guesses here are noisy. Turn on the true sounds: the best path still lands on them. Module 06 uses this to cut long recordings into training pieces.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Best path · shade = model confidence' },
        { op: '+', text: 'Toggle: the true sounds for comparison' },
      ],
      code: {
        language: 'python',
        source: `from sfs.ctc import viterbi_alignment, alignment_segments

path, logp = viterbi_alignment(log_probs, target)   # one id per frame
for token, start, end in alignment_segments(path):
    print(tok.id_to_token(token), start * 0.04, end * 0.04)  # seconds`,
        highlight: [3],
      },
    },
    {
      title: 'Sound and text, but no alignment',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>400 grey frame marks faced 12 characters, with no link between them.</li>
          <li>The even split broke: it got only 61% of the frames of "oasis" right.</li>
          <li>Your painted alignment became a path down the letters-by-frames grid.</li>
          <li>At 400 frames and 12 letters the count passed 10 to the 20. The blank split "too" into two o's.</li>
          <li>CTC, transducers and encoder-decoders each get around the problem.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
