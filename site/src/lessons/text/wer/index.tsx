import type { Lesson } from '../../../engine/types'
import { WerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm02-l03',
  title: 'Measuring errors: WER and CER',
  summary: 'Line up what was said with what the model wrote, count the fewest edits between them, and divide by the length of the reference.',
  minutes: 18,
  level: 'beginner',
  notebook: 'notebooks/m02-l03-wer.ipynb',
  youWillLearn: [
    'Why comparing word by word position fails',
    'What substitutions, deletions and insertions are',
    'How the edit-distance grid fills cell by cell',
    'How the backtrace recovers the alignment',
    'Why WER is summed over a corpus, and when CER is the better measure',
  ],
  readouts: [
    { id: 's', label: 'S', value: '—' },
    { id: 'd', label: 'D', value: '—' },
    { id: 'i', label: 'I', value: '—' },
    { id: 'wer', label: 'WER', value: '—' },
  ],
  Stage: WerStage,
  steps: [
    {
      title: 'Counting by position fails',
      kind: 'problem',
      body: (
        <>
          <p>A person said "the cat sat on the mat". The model wrote "the cat sat on mat". It made one mistake: it left out a word.</p>
          <p>Compare the two word by word, by position, and every word after the gap looks wrong. You need to line the words up first.</p>
        </>
      ),
      keyIdea: 'One missing word shifts everything after it. Errors must be counted after lining the words up.',
    },
    {
      title: 'Three kinds of mistake',
      kind: 'concept',
      body: (
        <>
          <p>Once the words are lined up, every mistake is one of three kinds.</p>
          <p>
            A <b>substitution</b> (S) is a wrong word. A <b>deletion</b> (D) is a word the model left out. An <b>insertion</b> (I) is a word the model added.
          </p>
          <p>
            The <b>word error rate</b> is the number of mistakes divided by N, the number of words in the reference.
          </p>
        </>
      ),
      keyIdea: 'WER = (S + D + I) / N. It counts the fewest edits that turn the reference into the model output.',
    },
    {
      title: 'The edit-distance grid',
      kind: 'concept',
      body: (
        <>
          <p>How do you find the best way to line words up? Build a grid. The reference runs down the side, the model output across the top.</p>
          <p>
            Each cell holds the fewest edits that turn the first few reference words into the first few output words. That number is the <b>edit distance</b>.
          </p>
        </>
      ),
      keyIdea: 'Cell [i, j] answers a small question: how many edits turn the first i reference words into the first j output words?',
    },
    {
      title: 'Fill it cell by cell',
      kind: 'concept',
      body: (
        <>
          <p>Each cell looks at three neighbours that are already filled.</p>
          <p>From the diagonal, add 0 if the two words match, or 1 for a substitution. From above, add 1 for a deletion. From the left, add 1 for an insertion. Keep the smallest.</p>
        </>
      ),
      keyIdea: 'Every cell is the cheapest of three moves. Small answers build up into the full answer.',
      code: {
        language: 'python',
        source: `D = [[0] * (len(hyp) + 1) for _ in range(len(ref) + 1)]
for i in range(len(ref) + 1): D[i][0] = i      # delete everything
for j in range(len(hyp) + 1): D[0][j] = j      # insert everything
for i in range(1, len(ref) + 1):
    for j in range(1, len(hyp) + 1):
        D[i][j] = min(D[i-1][j] + 1,                            # deletion
                      D[i][j-1] + 1,                            # insertion
                      D[i-1][j-1] + (ref[i-1] != hyp[j-1]))     # match or S`,
        highlight: [6, 7, 8],
      },
    },
    {
      title: 'Walk back to find the errors',
      kind: 'concept',
      body: (
        <>
          <p>The bottom-right cell holds the total: 3 edits.</p>
          <p>
            To see which edits, walk back from the corner to the start. At each cell, step to the neighbour it came from. This walk is the <b>backtrace</b>. A diagonal step is a match or an S, a step up is a D and a step left is an I.
          </p>
        </>
      ),
      keyIdea: 'The grid gives the number of errors. The backtrace tells you which words they were.',
    },
    {
      title: 'Edit the output',
      kind: 'try',
      body: (
        <>
          <p>Change the model output. Delete a word, add one, misspell one. The grid, the alignment and the WER update as you type.</p>
          <p>Press <b>Add extra words</b>. Insertions have no limit, so the WER can pass 100%.</p>
        </>
      ),
      keyIdea: 'WER is not a percentage of words wrong. Extra words push it above 100%.',
    },
    {
      title: 'Count characters instead',
      kind: 'try',
      body: (
        <>
          <p>
            The <b>character error rate</b> (CER) runs the same grid on characters instead of words, spaces included.
          </p>
          <p>In the Hindi example, two small marks make two whole words wrong. CER shows the model was close. It suits languages where words are long or are not split by spaces.</p>
        </>
      ),
      keyIdea: 'CER is WER on characters. It gives partial credit for a word that is almost right.',
    },
    {
      title: 'Add up before you divide',
      kind: 'case',
      body: (
        <>
          <p>A test set has many clips. Add up the errors over all clips, add up the reference words, then divide once. This is <b>corpus WER</b>, what the course's <code>wer</code> computes.</p>
          <p>
            Averaging each clip's rate lets one short clip count as much as a long one. ElevenLabs reports WER that way, per clip, so its numbers do not compare with corpus WER (see <code>docs/research/models.md</code>).
          </p>
        </>
      ),
      keyIdea: 'Sum the errors and the words over the whole test set, then divide. Check how a published WER was computed.',
      code: {
        language: 'python',
        source: `from sfs.metrics import align, wer, cer

ops = align("the cat sat on the mat".split(), "a big cat sat on mat".split())
print([o.op for o in ops])   # ['ins', 'sub', 'ok', 'ok', 'ok', 'del', 'ok']
print(wer(refs, hyps))        # corpus WER over lists of sentences
print(cer(refs, hyps))`,
        highlight: [5],
      },
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Line the words up before counting. Mistakes are substitutions, deletions and insertions.</li>
            <li>The edit-distance grid finds the fewest edits, one cell at a time.</li>
            <li>The backtrace turns the grid into an alignment.</li>
            <li>WER = (S + D + I) / N. It can pass 100%.</li>
            <li>CER does the same on characters. Corpus WER sums before dividing.</li>
          </ul>
          <p>Build the grid yourself in the notebook. With sound and text both covered, module 3 turns to how models learn.</p>
        </>
      ),
      keyIdea: 'Error rate = fewest edits / reference length, counted over the whole test set.',
    },
  ],
}

export default lesson
