import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { WerStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 2.3.
const lesson: Lesson = {
  id: 'm02-l03',
  title: 'Measuring errors: WER and CER',
  summary: 'Line up what was said with what the model wrote, count the fewest edits between them, and divide by the length of the reference.',
  mystery: 'The model dropped one word, and a simple side-by-side check counts two mistakes. How do you count errors fairly?',
  cliffhanger: 'We have the start, a picture, and the finish, scored text. What sits in between, and how does it learn anything at all?',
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
    { id: 's', label: 'S', value: '—', tone: 'orange' },
    { id: 'd', label: 'D', value: '—', tone: 'orange' },
    { id: 'i', label: 'I', value: '—', tone: 'orange' },
    { id: 'wer', label: 'WER', value: '—', tone: 'violet' },
  ],
  legend: [
    { label: 'reference', tone: 'teal', shape: 'square' },
    { label: 'model output', tone: 'blue', shape: 'square' },
    { label: 'a mistake', tone: 'orange', shape: 'square' },
  ],
  Stage: WerStage,
  steps: [
    {
      title: 'One missing word looks like two mistakes',
      short: 'Shifted',
      kind: 'problem',
      body: (
        <>
          <p>A person said "the cat sat on the mat", a test sentence with shorter words than your hello. The model wrote "the cat sat on mat": one word left out. Yet position by position, 2 of 6 words look wrong, the orange struck-through tiles.</p>
          <p>Every word after the gap shifts one place. To count real mistakes, you need to line the words up first.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Reference and output, position by position' },
        { op: '+', text: 'Wrong by position 2 · real mistakes 1' },
      ],
    },
    {
      title: 'Three kinds of mistake',
      short: 'S, D, I',
      kind: 'idea',
      body: (
        <>
          <p>Lined up, each orange column is one of three mistakes, dropped in its own orange bin: a substitution (S) is a wrong word, a deletion (D) a word left out, an insertion (I) a word added.</p>
          <p>
            The <b>word error rate</b> (WER) adds them and divides by N, the number of reference words. Here: (1 + 1 + 1) / 6 = 50%.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Alignment · reference on top, output below' },
        { op: '~', text: 'Output → "a big cat sat on mat" · S 1, D 1, I 1, WER 50%' },
      ],
    },
    {
      title: 'Guess the number in the corner',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            To find the best line-up, build a grid: reference down the side, output across the top. Each cell holds the fewest edits that turn the first few reference words into the first few output words: the <b>edit distance</b>.
          </p>
          <p>When the grid is full, what will the bottom-right corner hold?</p>
        </>
      ),
      choices: ['1', '3', '6'],
      changed: [
        { op: '+', text: 'Edit-distance grid · first row and column filled' },
        { op: '-', text: 'Readouts' },
      ],
    },
    {
      title: 'Fill it cell by cell',
      short: 'Fill',
      kind: 'idea',
      body: (
        <>
          <p>Each cell looks at three filled neighbours. From the diagonal, add 0 if the words match or 1 for a substitution. From above, add 1 for a deletion. From the left, add 1 for an insertion. Keep the smallest.</p>
          <p>Watch the outlined cell move. The corner ends at 3: the three mistakes you counted.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Grid filling one cell at a time' },
        { op: '+', text: 'The three ways in, cheapest marked' },
      ],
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
      title: 'Check: three kinds of mistake',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'three-kinds-of-mistake',
        question: 'Which three kinds of mistake does the word error rate count?',
        choices: ['Substitutions, deletions and insertions', 'Spelling, grammar and punctuation', 'Wrong, missing and repeated letters'],
        answer: 0,
        explain: 'A wrong word is an S, a word left out a D, a word added an I. WER adds them and divides by the reference words.',
      },
    },
    {
      title: 'Walk back to find the errors',
      short: 'Trace',
      kind: 'idea',
      body: (
        <>
          <p>The corner gives how many edits. To see which, walk back from the corner to the start, stepping each time to the neighbour the cell came from.</p>
          <p>
            That walk, the solid green cells, is the <b>backtrace</b>. A diagonal step is a match or an S, a step up is a D, a step left is an I.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Green backtrace path, corner to start' },
        { op: '+', text: 'Alignment built from the path' },
      ],
    },
    {
      title: 'An error rate stops at 100%, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: WER is the share of words the model got wrong. A share stops at 100%, so even a model that writes nonsense can score no worse than that.</p>
          <p>Every example so far fits: 50% for three mistakes in six words. The next two steps test the belief.</p>
        </>
      ),
    },
    {
      title: 'Guess whether WER can pass 100%',
      short: '100%+?',
      kind: 'predict',
      body: (
        <>
          <p>This model wrote all 6 reference words, then 8 words nobody said. What is its WER?</p>
        </>
      ),
      choices: ['0%: every word is there', '100% at most', 'More than 100%'],
      changed: [{ op: '+', text: 'A copy of the reference plus 8 extra words' }],
    },
    {
      title: 'Edit the output',
      short: 'Edit',
      kind: 'try',
      body: (
        <>
          <p>Press Add extra words: (0 + 0 + 8) / 6 = 133.3%. Insertions have no limit, so WER is not a share of words wrong.</p>
          <p>Now change the output yourself: delete a word, add one, misspell one. The grid, the alignment and the WER update as you type.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Text boxes for reference and output' },
        { op: '+', text: 'Live grid, alignment and formula' },
      ],
    },
    {
      title: 'Check: past 100%',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'wer-over-100',
        question: 'Can a word error rate go above 100%?',
        choices: ['No, it is a share of words', 'Yes, added words have no limit', 'Only for very short clips'],
        answer: 1,
        explain: 'Eight extra words on a 6-word reference scored (0 + 0 + 8) / 6 = 133.3%.',
      },
    },
    {
      title: 'Count characters instead',
      short: 'CER',
      kind: 'try',
      body: (
        <>
          <p>
            The <b>character error rate</b> (CER) runs the same grid on characters, spaces included.
          </p>
          <p>In the Hindi example, two small marks make two whole words wrong, but only three characters. Switch between words and characters: CER shows the model was close. It suits languages with long words or no spaces between them.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Hindi example · WER and CER cards' },
        { op: '+', text: 'Switch · words / characters' },
      ],
    },
    {
      title: 'Add up before you divide',
      short: 'Corpus',
      kind: 'case',
      body: (
        <>
          <p>
            A test set has many clips. Add up the errors over all clips and the reference words over all clips, then divide once: <b>corpus WER</b>, what the course's <code>wer</code> computes.
          </p>
          <p>Averaging each clip's rate lets the two-word clip count as much as the long one. Compare the two cards.</p>
        </>
      ),
      aside: {
        label: 'Watch out',
        body: (
          <>
            ElevenLabs reports WER per clip, averaged, so its numbers do not compare with corpus WER <Cite to={['models:E4']} />.
          </>
        ),
      },
      changed: [
        { op: '+', text: 'Three clips · one short, one long' },
        { op: '+', text: 'Average of rates vs corpus WER' },
      ],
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
      title: 'Line up, count, divide',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Position: one missing word made 2 of 6 look wrong.</li>
          <li>Grid: the corner held 3, the fewest edits.</li>
          <li>Backtrace: the green path showed which words were S, D and I.</li>
          <li>The myth broke: eight extra words scored 133.3%.</li>
          <li>CER and corpus WER: count characters for close words, and sum before you divide.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
