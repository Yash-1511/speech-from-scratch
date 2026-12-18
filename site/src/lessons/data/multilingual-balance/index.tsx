import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { BalanceStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 6.6.
const lesson: Lesson = {
  id: 'm06-l06',
  title: 'Balancing many languages',
  summary: 'Sample small languages up and big ones down with one number, the temperature, so no language is drowned out or memorised.',
  mystery: 'One language fills almost every batch. The small ones barely appear. How do you share the batches fairly?',
  cliffhanger: 'The mix is ready. But the model sees each clip again every epoch. Will it just learn them by heart?',
  minutes: 12,
  level: 'intermediate',
  notebook: 'notebooks/m06-l06-multilingual-balance.ipynb',
  youWillLearn: [
    'Why mixing all data at its natural size drowns small languages',
    'Why equal shares make small languages repeat too often',
    'How temperature sampling sits between the two',
    'How Parakeet v3 balanced corpora and languages',
  ],
  readouts: [
    { id: 'alpha', label: 'Alpha', value: 1, tone: 'amber' },
    { id: 'en', label: 'English share', value: '—', unit: '%', tone: 'sand' },
    { id: 'hi', label: 'Hindi share', value: '—', unit: '%', tone: 'blue' },
    { id: 'te', label: 'Telugu repeats', value: '—', unit: '×', tone: 'pink' },
  ],
  legend: [
    { label: 'English', tone: 'sand', shape: 'dot' },
    { label: 'Hindi', tone: 'blue', shape: 'dot' },
    { label: 'other languages', tone: 'pink', shape: 'dot' },
    { label: 'the batch', tone: 'green', shape: 'square' },
  ],
  Stage: BalanceStage,
  steps: [
    {
      title: 'One language fills every batch',
      short: 'Skew',
      kind: 'problem',
      body: (
        <>
          <p>
            Say your hello in Telugu and English. Which would a model learn better? Here are 100 clips drawn at random from Common Voice's English and ten Indian languages. English has 2 826.8 validated hours, Telugu 0.9.
          </p>
          <p>
            Training reads data in <b>batches</b> like this one: small random handfuls of clips. Press Draw another batch a few times and count the grey English cells.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Hours per language · English 2 826.8 h, Telugu 0.9 h' },
        { op: '+', text: 'A batch of 100 cells · Draw another batch' },
      ],
    },
    {
      title: 'Natural sampling',
      short: 'Natural',
      kind: 'idea',
      body: (
        <>
          <p>
            Sampling each language in proportion to its hours is <b>natural sampling</b>. The left chart is each language's share of a batch: English 87%, Telugu 0.03%.
          </p>
          <p>The right chart counts how often each hour is seen in 1 000 hours of training. Every language sits at the same 0.3×: fair to hours, unfair to languages.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Share chart · alpha = 1' },
        { op: '+', text: 'Repeats chart · 1 000 h of training' },
        { op: '-', text: 'Batch of 100' },
      ],
    },
    {
      title: 'Equal sampling is fairest, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: the fair fix is to give every language the same share of each batch, one eleventh each. The left chart now shows those equal shares.</p>
          <p>Every language gets the same turns. What could go wrong? The next two steps look at the right chart.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Alpha 1 → 0' },
        { op: '~', text: 'English share 87% → 9.1%' },
        { op: '+', text: 'Repeats chart · hidden' },
      ],
    },
    {
      title: 'Guess how often Telugu repeats',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Telugu has 0.9 hours, and it now gets as many turns as English.</p>
          <p>Over 1 000 hours of training, how many times is each Telugu clip seen?</p>
        </>
      ),
      choices: ['About once', 'About 10 times', 'About 100 times'],
    },
    {
      title: 'Equal sampling',
      short: 'Equal',
      kind: 'idea',
      body: (
        <>
          <p>About 100 times. Telugu's 0.9 hours must fill a share as large as English's, so its bar on the right climbs past 100×.</p>
          <p>
            The model memorises those few clips instead of learning Telugu. That is <b>overfitting</b> (module 3): equal shares are fair to languages but wear out the small ones.
          </p>
        </>
      ),
      changed: [{ op: '~', text: 'Telugu repeats ? → about 100×' }],
    },
    {
      title: 'Check: what equal sampling breaks',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'equal-sampling-breaks',
        question: 'Every language gets the same share of each batch, though one has 0.9 hours and another 2 826.8. What goes wrong?',
        choices: ['The big language is never seen', 'The small language repeats until the model memorises it', 'Nothing, it is fair'],
        answer: 1,
        explain: 'Telugu’s 0.9 hours had to fill a share as large as English’s, so each clip was seen about 100 times.',
      },
    },
    {
      title: 'Temperature sampling',
      short: 'Temp',
      kind: 'idea',
      body: (
        <>
          <p>
            Natural drowns Telugu, equal wears it out. Raise each language's hours to a power α between 0 and 1, then turn the results into shares. This is <b>temperature sampling</b>.
          </p>
          <p>α = 1 is natural, α = 0 is equal. The bars use α = 0.5, the square root: Hindi's blue bar climbs from 0.48% of the mix, and the table under them has the numbers.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Bars · share at α 1 (pale) and α 0.5 (solid), with the table under them' },
        { op: '~', text: 'Alpha 0 → 0.5' },
      ],
      code: {
        language: 'python',
        source: `import numpy as np

hours = np.array([2826.8, 234.8, 79.8, 54.4, 18.9, 15.7, 6.3, 4.1, 3.0, 2.4, 0.9])
alpha = 0.5
p = hours ** alpha
p = p / p.sum()                       # sampling share per language`,
        highlight: [5, 6],
      },
    },
    {
      title: 'Choose α',
      short: 'Choose α',
      kind: 'try',
      body: (
        <>
          <p>Drag α. The left chart is each language's share, the right chart counts repeats. Bars turn striped amber once a language repeats more than 50 times.</p>
          <p>Change the training budget too. More training means more repeats for the same share. Find the lowest α with no amber bars.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Alpha slider · 0 to 1' },
        { op: '+', text: 'Budget switch · 100, 1 000, 10 000 h' },
        { op: '+', text: 'Striped amber · over 50 repeats' },
      ],
    },
    {
      title: 'Two levels: corpus, then language',
      short: 'Levels',
      kind: 'idea',
      body: (
        <>
          <p>Real mixes combine corpora of very different sizes and quality, so sampling happens twice: first a corpus, then a language inside it.</p>
          <p>Parakeet v3 mixed about 660 000 hours of Granary pseudo-labels with about 10 000 human-transcribed hours. With β = 0.5, the corpus temperature, the blue bar lifts the small set to about 11%.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>Its paper samples corpora and then languages with α = β = 0.5, over a larger mix of corpora <Cite to={['models:P7']} />.</> },
      changed: [
        { op: '+', text: 'Corpus bars · natural grey, β = 0.5 blue' },
        { op: '-', text: 'Language table' },
      ],
    },
    {
      title: 'Parakeet v3 in numbers',
      short: 'Parakeet',
      kind: 'case',
      body: (
        <>
          <p>In Parakeet v3's mix, English is about 285 000 hours, about 40% of the speech data. Ukrainian, the smallest, is about 790 hours.</p>
          <p>The grey bar: at natural size English would be sampled 361 times as often as Ukrainian. The blue bar: with α = 0.5, about 19 times.</p>
        </>
      ),
      changed: [{ op: '+', text: 'English vs Ukrainian · 361× → 19×' }],
    },
    {
      title: 'Check: what alpha does',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'alpha-half',
        question: 'You lower the sampling temperature α from 1 to 0.5. What happens to a small language’s share of each batch?',
        choices: ['It grows', 'It shrinks', 'It stays the same'],
        answer: 0,
        explain: 'The square root shrinks big hour counts more than small ones, so Hindi climbed from 0.48% of the mix and English fell from 87%.',
      },
    },
    {
      title: 'One number balances the mix',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Grey English cells filled the batch.</li>
          <li>The myth broke: Telugu repeated 100×.</li>
          <li>Parakeet v3: α = 0.5 gave 19 to 1.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
