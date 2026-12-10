import type { Lesson } from '../../../engine/types'
import { BalanceStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm06-l06',
  title: 'Balancing many languages',
  summary: 'Sample small languages up and big ones down with one number, the temperature, so no language is drowned out or memorised.',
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
    { id: 'alpha', label: 'Alpha', value: 1 },
    { id: 'en', label: 'English share', value: '—', unit: '%' },
    { id: 'hi', label: 'Hindi share', value: '—', unit: '%' },
    { id: 'te', label: 'Telugu repeats', value: '—', unit: '×' },
  ],
  Stage: BalanceStage,
  steps: [
    {
      title: 'One language fills every batch',
      kind: 'problem',
      body: (
        <>
          <p>
            Take the validated hours of Common Voice 27.0 for English and ten Indian languages (<code>docs/research/datasets.md</code>). English is 2 826.8 hours. Telugu is 0.9.
          </p>
          <p>
            Training reads data in <b>batches</b>, small random handfuls of clips. Draw 100 clips at random from everything. Almost all of them are English.
          </p>
        </>
      ),
      keyIdea: 'Mixed at natural size, the biggest language takes almost every turn.',
    },
    {
      title: 'Natural sampling',
      kind: 'concept',
      body: (
        <>
          <p>
            Sampling each language in proportion to its hours is <b>natural sampling</b>. Each hour of audio is seen about equally often.
          </p>
          <p>The model hears English 87% of the time and Telugu 0.03% of the time. It learns English well and the small languages hardly at all.</p>
        </>
      ),
      keyIdea: 'Natural sampling is fair to hours and unfair to languages.',
    },
    {
      title: 'Equal sampling',
      kind: 'concept',
      body: (
        <>
          <p>Now give every language the same share of each batch: one eleventh each.</p>
          <p>
            Telugu's 0.9 hours must then fill a share as large as English's. Over 1 000 hours of training, each Telugu clip is seen about 100 times. The model memorises those clips, which is <b>overfitting</b> (module 3).
          </p>
        </>
      ),
      keyIdea: 'Equal shares are fair to languages but repeat small ones until the model memorises them.',
    },
    {
      title: 'Temperature sampling',
      kind: 'concept',
      body: (
        <>
          <p>
            Raise each language's hours to a power α between 0 and 1, then turn the results into shares. This is <b>temperature sampling</b>.
          </p>
          <p>α = 1 is natural sampling. α = 0 is equal sampling. α = 0.5 uses the square root of the hours, which shrinks the gap between large and small.</p>
        </>
      ),
      keyIdea: 'One number, α, slides between natural and equal sampling.',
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
      kind: 'try',
      body: (
        <>
          <p>Drag α. The left chart shows each language's share of a batch. The right chart shows how many times each language's audio is repeated.</p>
          <p>Change the training budget too. More training means more repeats for the same share.</p>
        </>
      ),
      keyIdea: 'Lower α helps small languages until their few hours start repeating too often.',
    },
    {
      title: 'Two levels: corpus, then language',
      kind: 'concept',
      body: (
        <>
          <p>Real mixes also combine corpora of very different sizes and quality. So sampling happens twice: first pick a corpus, then a language inside it.</p>
          <p>
            Parakeet v3's model card lists about 660 000 hours of Granary pseudo-labels and about 10 000 hours of human transcripts. Its paper samples corpora and then languages with α = β = 0.5, over a larger mix of corpora (<code>docs/research/models.md</code>). β is the temperature for corpora.
          </p>
        </>
      ),
      keyIdea: 'Balance corpora with one temperature and languages with another.',
    },
    {
      title: 'Parakeet v3 in numbers',
      kind: 'case',
      body: (
        <>
          <p>In Parakeet v3's mix, English is about 285 000 hours, about 40% of the speech data. Ukrainian, the smallest, is about 790 hours.</p>
          <p>At natural size English would be sampled 361 times as often as Ukrainian. With α = 0.5 that falls to about 19 times.</p>
        </>
      ),
      keyIdea: 'Temperature 0.5 shrank a 361 to 1 imbalance to about 19 to 1.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Mixed at natural size, the largest language fills almost every batch.</li>
            <li>Equal shares repeat small languages until the model memorises them.</li>
            <li>Temperature sampling uses hours to the power α. NVIDIA used 0.5 for Parakeet v3.</li>
            <li>Large mixes balance corpora first, then languages.</li>
          </ul>
          <p>Next, sample a mixed batch in the notebook. Module 7 then trains on it at scale.</p>
        </>
      ),
      keyIdea: 'Small languages need more turns than their hours give them, but not so many that they repeat.',
    },
  ],
}

export default lesson
