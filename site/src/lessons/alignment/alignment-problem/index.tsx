import type { Lesson } from '../../../engine/types'
import { AlignmentProblemStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm04-l01',
  title: 'The alignment problem',
  summary: 'A recording has hundreds of frames and its transcript has a handful of letters, and nobody says which frame is which letter.',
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
    { id: 'frames', label: 'Frames', value: '—' },
    { id: 'letters', label: 'Letters', value: '—' },
    { id: 'right', label: 'Frames right', value: '—', unit: '%' },
  ],
  Stage: AlignmentProblemStage,
  steps: [
    {
      title: 'Many frames, few letters',
      kind: 'problem',
      body: (
        <>
          <p>
            A speech model reads sound as <b>frames</b>: short slices, 10 ms each in the features. Four seconds of speech is 400 frames. Its transcript, "speech model", has 12 characters.
          </p>
          <p>Training data gives you the sound and the text. It does not say which frames belong to which character. That missing link is the <b>alignment problem</b>.</p>
        </>
      ),
      keyIdea: '400 frames, 12 letters, and nobody says which frame is which letter.',
    },
    {
      title: 'Just split it evenly?',
      kind: 'problem',
      body: (
        <>
          <p>
            Here is a shorter example: the word "oasis", made from synthetic sounds. Its frames are 40 ms, the size a standard Conformer encoder works at: it merges every four 10 ms frames into one (see <code>docs/research/models.md</code>). That gives 31 frames for 5 letters.
          </p>
          <p>The simplest guess gives each letter the same number of frames. Turn on the real answer and compare. Sounds last different times, and silence belongs to no letter.</p>
        </>
      ),
      keyIdea: 'Letters do not last the same time. An even split is wrong for most frames.',
    },
    {
      title: 'Draw it by hand',
      kind: 'try',
      body: (
        <>
          <p>Pick a letter, then click or drag across the frames it covers. Use the picture: a vowel is a stack of bands, an s is a hiss high up, silence is empty.</p>
          <p>
            A labelling of every frame is an <b>alignment</b>. You can find this one because you can see it. A model starts with no idea where anything is.
          </p>
        </>
      ),
      keyIdea: 'An alignment says which letter each frame belongs to.',
    },
    {
      title: 'An alignment is a path',
      kind: 'concept',
      body: (
        <>
          <p>Draw the same alignment on a grid: letters down the side, frames along the top. Each frame fills one cell. Together the cells make a path from the top left to the bottom right.</p>
          <p>A valid path follows three rules. The cards check yours.</p>
        </>
      ),
      keyIdea: 'Every alignment is a path through the letters-by-frames grid that never goes back up.',
    },
    {
      title: 'How many alignments?',
      kind: 'concept',
      body: (
        <>
          <p>Count the paths. With 6 frames and 3 letters there are 10, listed here. Every extra frame or letter multiplies the count.</p>
          <p>Drag to 400 frames and 12 letters. The count passes 10 to the power 20. No computer can try them one at a time.</p>
        </>
      ),
      keyIdea: 'The number of alignments explodes. A training method cannot list them.',
    },
    {
      title: 'Silence and double letters',
      kind: 'concept',
      body: (
        <>
          <p>Two more snags. Pauses and the edges of a recording belong to no letter. And a double letter, like the "oo" in "too", runs together into one long sound.</p>
          <p>
            Both need a symbol that means "no letter here". It is called the <b>blank</b>, written {'∅'}. Turn it on and the two o's come apart.
          </p>
        </>
      ),
      keyIdea: 'A blank symbol covers silence and separates repeated letters.',
    },
    {
      title: 'Three ways out',
      kind: 'concept',
      body: (
        <>
          <p>Speech models solve the problem in three ways, and this module covers each.</p>
          <p>
            <b>CTC</b> sums over every alignment at once. A <b>transducer</b> walks the grid and decides at each point. An <b>encoder-decoder</b> writes the text like a language model and never builds an alignment.
          </p>
        </>
      ),
      keyIdea: 'CTC, transducers and encoder-decoders are three answers to the same problem.',
    },
    {
      title: 'When the text is known',
      kind: 'case',
      body: (
        <>
          <p>
            Once a model is trained, you can ask it for the single best path that spells a known text. This is <b>forced alignment</b>.
          </p>
          <p>Here a model's guesses are noisy, yet the best path still finds the letters. Module 06 uses this to cut long recordings into training pieces.</p>
        </>
      ),
      keyIdea: 'With the text known, the best path tells you when each letter was spoken.',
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
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Speech has far more frames than its text has letters.</li>
            <li>An alignment labels every frame. It is a path through a grid.</li>
            <li>There are too many alignments to try one by one.</li>
            <li>A blank symbol covers silence and splits double letters.</li>
            <li>CTC, transducers and encoder-decoders each get around the problem.</li>
          </ul>
          <p>Next, try aligning by hand in the notebook. Then meet CTC.</p>
        </>
      ),
      keyIdea: 'Training data has sound and text but no alignment. Every speech model has to deal with that.',
    },
  ],
}

export default lesson
