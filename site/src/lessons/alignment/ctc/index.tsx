import type { Lesson } from '../../../engine/types'
import { CtcStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm04-l02',
  title: 'CTC',
  summary: 'Predict a letter or a blank for every frame, then merge repeats and drop blanks. Training adds up every path that spells the right text.',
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
    { id: 'frames', label: 'Frames', value: '—' },
    { id: 'out', label: 'Letters out', value: '—' },
    { id: 'prob', label: 'P(text)', value: '—' },
    { id: 'loss', label: 'CTC loss', value: '—' },
  ],
  Stage: CtcStage,
  steps: [
    {
      title: 'One symbol per frame',
      kind: 'problem',
      body: (
        <>
          <p>The last lesson ended with a question: how do 31 frames become 5 letters?</p>
          <p>
            <b>CTC</b>, short for Connectionist Temporal Classification, has a simple answer. The model writes exactly one symbol for every frame: a letter, or the <b>blank</b> {'∅'} when no letter fits. A fixed rule then shortens that row to the text.
          </p>
        </>
      ),
      keyIdea: 'A CTC model outputs one symbol per frame. The text comes from shortening that row.',
    },
    {
      title: 'The collapse rule',
      kind: 'concept',
      body: (
        <>
          <p>
            The rule has two moves, always in this order. First, merge every run of the same symbol into one. Then remove every blank. Together they are the <b>collapse</b>.
          </p>
          <p>Watch the row of 12 frames turn into "hello".</p>
        </>
      ),
      keyIdea: 'Merge repeats, then drop blanks.',
      code: {
        language: 'python',
        source: `from sfs.ctc import collapse

# ids: 0 = blank, 1 = h, 2 = e, 3 = l, 4 = o
collapse([1, 1, 2, 0, 3, 3, 0, 3, 4, 4, 0, 0])   # [1, 2, 3, 3, 4]: hello`,
        highlight: [4],
      },
    },
    {
      title: 'Edit the frames',
      kind: 'try',
      body: (
        <>
          <p>Click a frame, then pick a symbol. The output below changes as you edit.</p>
          <p>Right now the row spells "helo". Make it spell "hello". Then try the other goals. Which ones need a blank, and where?</p>
        </>
      ),
      keyIdea: 'Two equal letters in a row only survive the collapse if a blank sits between them.',
    },
    {
      title: 'Two jobs for the blank',
      kind: 'concept',
      body: (
        <>
          <p>The blank separates double letters. It also fills every frame where no new letter starts.</p>
          <p>So a model does not have to hold a letter for its whole sound. It can say each letter once and then wait. Switch between the two rows. Both collapse to "oasis".</p>
        </>
      ),
      keyIdea: 'The blank means "no new letter here". It lets letters be short spikes.',
    },
    {
      title: 'Many paths, one text',
      kind: 'concept',
      body: (
        <>
          <p>
            A row of symbols is a <b>path</b>. Many different paths collapse to the same text. With 5 frames, dozens of paths spell "cat".
          </p>
          <p>Nobody knows which path is right, because nobody knows the alignment. CTC does not choose. It treats every one of them as a correct answer.</p>
        </>
      ),
      keyIdea: 'Every path that collapses to the transcript counts as correct.',
    },
    {
      title: 'Chances, frame by frame',
      kind: 'concept',
      body: (
        <>
          <p>A real model does not output one symbol per frame. It outputs a chance for every symbol at every frame, here as a percentage.</p>
          <p>
            The chance of one path is the product of its cells. The chance of the text is the <b>sum over all paths</b> that spell it. Pick a path and compare.
          </p>
        </>
      ),
      keyIdea: 'P(text) = the sum of P(path) over every path that collapses to the text.',
    },
    {
      title: 'Add them up with a lattice',
      kind: 'concept',
      body: (
        <>
          <p>Listing paths does not scale. Instead, write the text with blanks around every letter and fill a grid one frame at a time.</p>
          <p>
            Each cell adds the cells it can be reached from: the same row, the row above, or two rows above across a blank. This is the <b>forward algorithm</b>. The last column holds the total.
          </p>
        </>
      ),
      keyIdea: 'The lattice adds every path in one pass, frame by frame, instead of listing them.',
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
      title: 'The loss picks the right text',
      kind: 'try',
      body: (
        <>
          <p>
            <b>CTC loss</b> is minus the logarithm of P(text). Training pushes it down for the true transcript.
          </p>
          <p>Switch the target text. The lattice changes shape and the loss changes. The text the model heard has the lowest loss. Turn on the best path to see the single most likely alignment.</p>
        </>
      ),
      keyIdea: 'CTC loss is low when the model gives high chance to paths that spell the true text.',
    },
    {
      title: 'A CTC model',
      kind: 'case',
      body: (
        <>
          <p>A CTC speech model is an encoder plus one linear layer that scores each token and the blank, on every frame.</p>
          <p>
            NVIDIA's Parakeet family includes CTC versions at 0.6 and 1.1 billion parameters, for English (<code>docs/research/models.md</code>). The course's first model in module 09 is CTC too.
          </p>
        </>
      ),
      keyIdea: 'Encoder, one linear layer, CTC loss. That is a complete speech recogniser.',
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
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A CTC model outputs a letter or a blank for every frame.</li>
            <li>Collapse: merge repeats, then drop blanks.</li>
            <li>The blank splits double letters and fills the gaps.</li>
            <li>P(text) sums every path that collapses to it. The lattice computes it fast.</li>
            <li>CTC loss is −log P(text).</li>
          </ul>
          <p>Next, run the forward algorithm yourself in the notebook. Then learn to decode.</p>
        </>
      ),
      keyIdea: 'Predict a letter or a blank for every frame, then merge repeats and drop blanks.',
    },
  ],
}

export default lesson
