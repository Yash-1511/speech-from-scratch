import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { CtcStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 4.2.
const lesson: Lesson = {
  id: 'm04-l02',
  title: 'CTC',
  summary: 'Predict a letter or a blank for every frame, then merge repeats and drop blanks. Training adds up every path that spells the right text.',
  mystery: 'Your model writes one symbol for every frame, so “hello” comes out as a long run of letters and blanks. How does that become “hello”?',
  cliffhanger: 'Training is solved. But at test time, picking the likeliest symbol in each frame can spell the wrong word. How?',
  minutes: 22,
  level: 'intermediate',
  notebook: 'notebooks/m04-l02-ctc.ipynb',
  youWillLearn: [
    'The collapse rule: merge repeats, then drop blanks',
    'Why CTC needs the blank symbol',
    'Why many paths spell the same text',
    'How the forward lattice adds them all up',
    'What CTC loss measures',
  ],
  readouts: [
    { id: 'frames', label: 'Frames', value: '—', tone: 'orange' },
    { id: 'out', label: 'Letters out', value: '—', tone: 'blue' },
    { id: 'prob', label: 'P(text)', value: '—', tone: 'green' },
    { id: 'loss', label: 'CTC loss', value: '—', tone: 'red' },
  ],
  legend: [
    { label: 'frame symbol', tone: 'orange', shape: 'square' },
    { label: 'blank ∅', tone: 'sand', shape: 'square' },
    { label: 'letters out', tone: 'blue', shape: 'square' },
  ],
  Stage: CtcStage,
  steps: [
    {
      title: 'Write one symbol for every frame',
      short: 'Per frame',
      kind: 'problem',
      body: (
        <>
          <p>Your hello has far more frames than letters, and so does the short word "oasis": 31 frames, 5 letters. A short word fits on screen, so we use it.</p>
          <p>
            <b>CTC</b>, short for Connectionist Temporal Classification, writes exactly one symbol under every frame: a letter, or the blank {'∅'} when no letter fits. Some fixed rule must then shorten that row to the text.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'One symbol per frame · 31 frames' },
        { op: '+', text: 'Transcript · 5 letters' },
      ],
    },
    {
      title: 'Every letter it writes ends up in the text, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A natural guess at the rule: drop the blanks and keep every letter. Each l the model writes under a frame becomes one l in the text.</p>
          <p>This row of 12 frames spells part of "hello", with four l's in a row. The next two steps test the guess on it.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Frames 31 → 12' },
        { op: '+', text: 'Row · h h e ∅ l l l l o o ∅ ∅' },
      ],
    },
    {
      title: "Guess how many l's survive",
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>The row has four l frames in a row and no blank between them.</p>
          <p>Once the rule has shortened the row, how many l's are left in the text?</p>
        </>
      ),
      choices: ['Four', 'Two', 'One'],
    },
    {
      title: 'Merge repeats, then drop blanks',
      short: 'Collapse',
      kind: 'idea',
      body: (
        <>
          <p>
            One l. The rule first merges every run of the same symbol into one, then removes every blank. Together they are the <b>collapse</b>.
          </p>
          <p>Watch this row turn into "hello". Here a blank sits between two runs of l, so both l's survive. The blue letters are what is left.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Row · h h e ∅ l l ∅ l o o ∅ ∅' },
        { op: '+', text: 'Rows: frames → merge repeats → drop blanks' },
      ],
      code: {
        language: 'python',
        source: `from sfs.ctc import collapse

# ids: 0 = blank, 1 = h, 2 = e, 3 = l, 4 = o
collapse([1, 1, 2, 0, 3, 3, 0, 3, 4, 4, 0, 0])   # [1, 2, 3, 3, 4]: hello`,
        highlight: [4],
      },
    },
    {
      title: 'Check: collapse a row',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'collapse-a-row',
        question: 'A CTC model writes one symbol per frame: t t o o ∅ o o ∅. What text does that row spell?',
        choices: ['too', 'to', 'ttoooo', 'tooo'],
        answer: 0,
        explain: 'Merging repeats gives t o ∅ o ∅. Dropping blanks gives t o o. The blank between the two o runs keeps both.',
      },
    },
    {
      title: "Four l's collapse to one",
      short: 'Edit',
      kind: 'try',
      body: (
        <>
          <p>Back to the row from your guess: the four l's merge into a single l, so it spells "helo".</p>
          <p>Click a frame, then pick a symbol, and the blue output updates. Make it spell "hello", then try the other goals. Which need a blank, and where?</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Holding a letter for more frames never repeats it. Only a blank between two runs keeps both letters.' },
      changed: [
        { op: '+', text: 'Symbol buttons · ∅ h e l o' },
        { op: '+', text: 'Live collapse and goal list' },
      ],
    },
    {
      title: 'The blank also fills the gaps',
      short: 'Blank',
      kind: 'idea',
      body: (
        <>
          <p>The blank separates double letters. It also fills every frame where no new letter starts.</p>
          <p>So a model need not hold a letter for its whole sound: it can say each letter once and then wait. Switch between the two rows. Both collapse to "oasis".</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Frames 12 → 31 · Letters out → 5' },
        { op: '+', text: 'Toggle · letters as short spikes' },
      ],
    },
    {
      title: 'Dozens of paths spell "cat"',
      short: 'Paths',
      kind: 'idea',
      body: (
        <>
          <p>
            A row of symbols is a <b>path</b>. With 5 frames, dozens of different paths collapse to "cat". Drag the slider to add frames and watch the list grow.
          </p>
          <p>Nobody knows which path is right, because nobody knows the alignment. CTC does not choose: every one of them counts as correct.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Frames 31 → 5 · Letters out 5 → 3' },
        { op: '+', text: 'Frames slider · 3 to 8' },
      ],
    },
    {
      title: 'Multiply along a path, add across paths',
      short: 'Chances',
      kind: 'idea',
      body: (
        <>
          <p>A real model gives a chance for every symbol at every frame, here in percent. Each column adds up to 100.</p>
          <p>
            One path's chance is the product of its outlined cells. The chance of the text is the <b>sum over all paths</b> that spell it. Pick a path and compare.
          </p>
        </>
      ),
      changed: [
        { op: '~', text: 'Frames 5 → 8' },
        { op: '+', text: 'Chance grid · ∅ c a t × 8 frames' },
        { op: '+', text: 'P(text) readout' },
      ],
    },
    {
      title: 'Check: the chance of a text',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'ctc-sum-paths',
        question: 'A CTC model gives a chance for every symbol at every frame. How does it get the chance of the whole text "cat"?',
        choices: ['Multiply along each path, then add across every path that spells "cat"', 'Take the single most likely path', 'Add up the chances of the letters c, a and t'],
        answer: 0,
        explain: 'One path’s chance is the product of its cells. Dozens of paths collapse to "cat", and P(text) is the sum of them all.',
      },
    },
    {
      title: 'A lattice adds every path in one pass',
      short: 'Lattice',
      kind: 'idea',
      body: (
        <>
          <p>Listing paths does not scale. Instead, write the text with blanks around every letter and fill a grid one frame at a time.</p>
          <p>
            Each cell adds the cells it can come from: stay, step down, or skip a blank. This is the <b>forward algorithm</b>. The last column holds the total.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Lattice rows · ∅ c ∅ a ∅ t ∅' },
        { op: '+', text: 'Cards · Stay, Step, Skip' },
      ],
      code: {
        language: 'python',
        source: `from sfs.ctc import ctc_alpha, ctc_log_likelihood

alpha = ctc_alpha(log_probs, target=[1, 2, 3])   # rows: _ c _ a _ t _
# alpha[t, s] = logsumexp(alpha[t-1, s], alpha[t-1, s-1],
#                         alpha[t-1, s-2] if s skips a blank)
#               + log_probs[t, ext[s]]
loss = -ctc_log_likelihood(log_probs, [1, 2, 3])`,
        highlight: [4, 5, 6],
      },
    },
    {
      title: 'The true text gets the lowest loss',
      short: 'Loss',
      kind: 'try',
      body: (
        <>
          <p>
            <b>CTC loss</b> is minus the logarithm of P(text). Training pushes it down for the true transcript.
          </p>
          <p>Switch the target text. The lattice changes shape and the loss bar moves. "cat", the text the model heard, has the shortest bar. The outlined cells are the single most likely path.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Loss bars for cat · act · at · ca · tac' },
        { op: '~', text: 'CTC loss — → value for the picked text' },
      ],
    },
    {
      title: 'Encoder plus one linear layer',
      short: 'Model',
      kind: 'case',
      body: (
        <>
          <p>A CTC speech model is an encoder plus one linear layer that scores each token and the blank, on every frame.</p>
          <p>
            NVIDIA's Parakeet family includes CTC versions at 0.6 and 1.1 billion parameters, for English <Cite to={['models:P4']} />. The course's first model in module 09 is CTC too.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Features → encoder → linear → scores per frame' }],
      code: {
        language: 'python',
        source: `import torch.nn.functional as F
from sfs.ctc import ctc_loss_reference

log_probs, out_lens = model(feats, feat_lens)          # [B, T, vocab]
lp = log_probs.transpose(0, 1)                          # [T, B, vocab]
loss = F.ctc_loss(lp, tokens, out_lens, token_lens, blank=0)
same = ctc_loss_reference(lp, tokens, out_lens, token_lens)  # by hand`,
        highlight: [6, 7],
      },
    },
    {
      title: 'A letter or a blank per frame, then collapse',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The 31 frames of "oasis" each got one symbol: a letter or a blank.</li>
          <li>Not every l survives: four l's in a row became one, and only a blank kept the double l of blue "hello".</li>
          <li>Dozens of paths spelled "cat", and P(text) added them all up.</li>
          <li>The lattice filled that sum one column at a time.</li>
          <li>CTC loss, −log P(text), was lowest for "cat".</li>
        </ul>
      ),
    },
  ],
}

export default lesson
