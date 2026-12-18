import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { EvaluateStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 9.4.
const lesson: Lesson = {
  id: 'm09-l04',
  title: 'Evaluate like a lab',
  summary: 'Score every model on the same clips with the same normaliser and the same formula, per language, and treat published numbers as context.',
  mystery: 'One model, two different English WERs. Nobody cheated. How?',
  cliffhanger: 'You can train and measure a model. What would the strong one, in 36 languages, cost, and who would pay for it?',
  minutes: 15,
  level: 'intermediate',
  notebook: 'notebooks/m09-l04-evaluate.ipynb',
  youWillLearn: [
    'Why the same model can have two different WERs',
    'What normalising the text does to the score',
    'Why corpus WER is not the mean of clip WERs',
    'How the choice of normaliser can reorder models',
    'When a published number can sit next to yours',
  ],
  readouts: [
    { id: 'normaliser', label: 'Normaliser', value: '—', tone: 'green' },
    { id: 'best', label: 'Best model', value: '—', tone: 'blue' },
    { id: 'wer', label: 'WER', value: '—', tone: 'orange' },
  ],
  legend: [
    { label: 'blue · clips, the score', tone: 'blue' },
    { label: 'pink · transcripts', tone: 'pink', shape: 'square' },
    { label: 'green · normaliser on', tone: 'green', shape: 'square' },
    { label: 'orange · errors', tone: 'orange' },
  ],
  Stage: EvaluateStage,
  steps: [
    {
      title: 'One model, two numbers',
      short: 'Numbers',
      kind: 'problem',
      body: (
        <>
          <p>
            Is Parakeet v3's English <b>WER</b>, word error rate, 6.34 or 7.04? The sand bar is its model card; the blue bar is the Open ASR Leaderboard, version 1.18.2. Same weights.
          </p>
          <p>Nothing about the model changed. The leaderboard swapped its English test sets. Your hello would get a different score from each, too.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>Both numbers and the test-set change are published: <Cite bare to={['models:P1', 'leaderboard:L1']} />.</> },
      changed: [{ op: '+', text: 'English WER bars · 6.34 and 7.04' }],
    },
    {
      title: 'Normalise both sides',
      short: 'Clean up',
      kind: 'try',
      body: (
        <>
          <p>The reference says “25 to 30 year.” Parakeet wrote “25-30 years.” Compared as raw text, every comma and full stop is an orange error.</p>
          <p>
            A <b>normaliser</b> rewrites both texts the same way first: <code>normalize_text</code> lowercases and turns punctuation into spaces. Turn it on and see which errors are left.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'Normalising removes differences in writing style and keeps the differences in words.' },
      changed: [
        { op: '-', text: 'WER bars' },
        { op: '+', text: 'Word alignment of one clip' },
        { op: '+', text: 'Switch · normalise both sides' },
      ],
      code: {
        language: 'python',
        source: `from sfs.metrics import wer
from sfs.text import normalize_text

refs = [normalize_text(r) for r in refs]
hyps = [normalize_text(h) for h in hyps]
print(wer(refs, hyps))`,
        highlight: [4, 5],
      },
    },
    {
      title: 'Count over the whole set',
      short: 'All clips',
      kind: 'try',
      body: (
        <>
          <p>
            The blue number is <b>corpus WER</b>: add up every clip's errors, then divide by all the reference words. Flip the switch to average the three clip WERs instead.
          </p>
          <p>The two differ because clips have different lengths. Some publishers average per clip, so their numbers are not corpus WER.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Word alignment' },
        { op: '+', text: 'Errors and words per clip' },
        { op: '+', text: 'Switch · average the clip WERs' },
      ],
    },
    {
      title: 'Per language, per test set',
      short: 'Split',
      kind: 'idea',
      body: (
        <>
          <p>
            Each dot in the grid is a model scored on a language. The recipe reports WER per language on <b>FLEURS</b> test, read sentences in all 36 languages, and on IndicVoices valid for the 11 Indian ones.
          </p>
          <p>Each model is scored only on languages it supports. An average would hide the one that failed.</p>
        </>
      ),
      aside: { label: 'Needs', body: 'IndicVoices has no public test split, so its valid split is held out and nothing trains on it.' },
      changed: [
        { op: '-', text: 'Per-clip table' },
        { op: '+', text: 'Model × language grid' },
      ],
      code: {
        language: 'text',
        source: `uv run --project recipes/parakeet-indic python recipes/parakeet-indic/evaluate.py \\
    --models sfs-indic=runs/sfs-indic/sfs-indic.nemo parakeet-v3 nemotron indicconformer \\
    --suite indic --out runs/sfs-indic/eval`,
      },
    },
    {
      title: 'Check: corpus WER',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'corpus-wer-sum',
        question: 'Clip A has 1 error in 4 words. Clip B has 1 error in 96 words. What is the corpus WER?',
        choices: ['2%', 'About 13%', '25%'],
        answer: 0,
        explain: 'Corpus WER adds the errors and the words: 2 errors over 100 words is 2%. Averaging the clip WERs, 25% and about 1%, gives about 13%.',
      },
    },
    {
      title: 'The lower WER is the better model, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: put the models on the same clips, sort by WER, and the top one is the best. Here the blue bar on top is the one to ship, and the pink Model C, last, is out.</p>
          <p>The next two steps change one thing that is not a model and watch the order.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Language grid' },
        { op: '+', text: 'Ranking of 3 models · no normaliser' },
        { op: '~', text: 'Normaliser — → None' },
      ],
    },
    {
      title: 'Guess where Model C lands',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Three models, three clips, no normaliser. Model C, in pink, is made up: it writes plain lower case with no punctuation and two real word errors. Right now it comes last.</p>
          <p>Apply the full normaliser to every model. Where does Model C land?</p>
        </>
      ),
      choices: ['Still last', 'In the middle', 'First'],
    },
    {
      title: 'Change the normaliser, change the winner',
      short: 'Ranking',
      kind: 'try',
      body: (
        <>
          <p>With normalize_text, Model C wins, in blue: once capitals and commas stop counting, it has the fewest real word errors. With no normaliser, every missing capital and comma counted against it.</p>
          <p>Switch through the four normalisers and watch the order change. The transcripts never do.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Compare models only under one normaliser, applied to every model and every reference.' },
      changed: [
        { op: '+', text: 'Normaliser switch · 4 options' },
        { op: '~', text: 'Normaliser None → normalize_text' },
      ],
    },
    {
      title: 'Check: what a normaliser can change',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'normaliser-reorders',
        question: 'Three models are scored on the same clips. You switch from no normaliser to one that drops capitals and punctuation. What can change?',
        choices: ['Only the WER numbers, never the order', 'The order of the models', 'Nothing, because the transcripts are the same'],
        answer: 1,
        explain: 'Model C went from last to first: once capitals and commas stopped counting, it had the fewest real word errors.',
      },
    },
    {
      title: 'Three clips rank nothing',
      short: 'Too few',
      kind: 'case',
      body: (
        <>
          <p>The laptop check scored Parakeet v3 at 4.11 and the 4-step model, in blue, at 5.48 on three English clips.</p>
          <p>Those clips hold 73 words. 3 errors is 4.11%, 4 errors is 5.48%. The whole gap is one dropped “and”.</p>
        </>
      ),
      aside: { label: 'So', body: 'With 73 words, one word is 1.37 points of WER. Small gaps need thousands of words per language before they mean anything.' },
      changed: [
        { op: '-', text: 'Ranking' },
        { op: '+', text: 'WER bars · 4.11 and 5.48' },
      ],
    },
    {
      title: 'Compare fairly',
      short: 'Fair',
      kind: 'idea',
      body: (
        <>
          <p>A published number joins your table only with the same test set, normaliser and formula. Of the four Hindi numbers, only the green last one passes. The Hindi leaderboard uses Voice Arena sets, not FLEURS.</p>
          <p>
            So <code>evaluate.py</code> runs IndicConformer and nemotron itself, on the same clips, and prints published numbers underneath as context.
          </p>
        </>
      ),
      changed: [
        { op: '-', text: 'WER bars' },
        { op: '+', text: 'Published Hindi numbers vs the recipe' },
      ],
      legend: [
        { label: 'red · not comparable', tone: 'red', shape: 'square' },
        { label: 'green · same clips, same rules', tone: 'green', shape: 'square' },
      ],
    },
    {
      title: 'Check: three clips',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'three-clips-rank-nothing',
        question: 'Two models score 4.11% and 5.48% WER on three clips that hold 73 words. What does the gap tell you?',
        choices: ['The second model is clearly worse', 'Almost nothing: it is one word', 'The normaliser was wrong'],
        answer: 1,
        explain: 'With 73 words, one word is 1.37 points of WER. The whole gap was one dropped “and”.',
      },
    },
    {
      title: 'Same clips, same rules',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The same weights scored 6.34 and 7.04 on two sets of English tests.</li>
          <li>Normalising both sides cleared the punctuation errors, not the word ones.</li>
          <li>Corpus WER sums errors and words; the clip average gave a different number.</li>
          <li>The myth broke: Model C went from last to first when only the normaliser changed.</li>
          <li>On 73 words, the gap between two models was one word.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
