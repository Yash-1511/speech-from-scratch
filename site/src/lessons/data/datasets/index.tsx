import type { Lesson } from '../../../engine/types'
import { DatasetsStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm06-l01',
  title: 'The open dataset landscape',
  summary: 'What open speech data exists, in which languages, how many hours, and what each licence lets you do with it.',
  minutes: 14,
  level: 'beginner',
  notebook: 'notebooks/m06-l01-datasets.ipynb',
  youWillLearn: [
    'What labelled and unlabelled hours mean',
    'Which licences allow commercial use',
    'Where English and multilingual data comes from',
    'Why Indian-language data is scarce, and where it does exist',
  ],
  readouts: [
    { id: 'count', label: 'Datasets shown', value: '—' },
    { id: 'hours', label: 'Largest set shown', value: '—', unit: 'h' },
  ],
  Stage: DatasetsStage,
  steps: [
    {
      title: 'Speech data comes in pairs',
      kind: 'problem',
      body: (
        <>
          <p>
            To learn speech to text, a model needs audio together with the words that were said. One audio clip and its transcript is a <b>pair</b>.
          </p>
          <p>Before you pick a dataset, answer three questions about it. How many hours? Which languages? What does its licence allow?</p>
        </>
      ),
      keyIdea: 'A speech dataset is a pile of audio and transcript pairs. Hours, languages and licence decide if it is useful to you.',
    },
    {
      title: 'Labelled and unlabelled hours',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Labelled</b> audio comes with a transcript. <b>Unlabelled</b> audio is sound alone. Recording speech is cheap. Writing down every word is slow and costly.
          </p>
          <p>
            VoxPopuli, a set of European Parliament speeches, has 1.8K labelled hours and 400K unlabelled hours (<code>docs/research/datasets.md</code>). Switch the axis to see both bars.
          </p>
        </>
      ),
      keyIdea: 'Unlabelled audio is plentiful. Labelled audio is the scarce part.',
    },
    {
      title: 'Licences decide what you can do',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>licence</b> is the set of rules the owner attaches to the data. Most open speech data uses a Creative Commons licence.
          </p>
          <p>
            <b>CC0</b> has no conditions. <b>CC BY</b> asks you to credit the source. <b>CC BY-SA</b> also makes anything derived from the data carry the same licence. Some datasets sit behind an access form whose terms you must read first.
          </p>
        </>
      ),
      keyIdea: 'Check the licence before the hours. A large dataset you cannot use is worth nothing to a product.',
    },
    {
      title: 'Explore the open datasets',
      kind: 'try',
      body: (
        <>
          <p>Every open dataset the course considers is in this chart. Filter by language group, by who wrote the labels, and by licence. Click a row for its details.</p>
          <p>
            Some labels come from a model, not from people. Granary is the largest of these. Lessons 4 and 5 show how it was built.
          </p>
        </>
      ),
      keyIdea: 'The biggest open sets are labelled by a model or by web captions. Sets labelled by people are much smaller.',
    },
    {
      title: 'English: LibriSpeech',
      kind: 'case',
      body: (
        <>
          <p>
            <b>LibriSpeech</b> is about 1 000 hours of people reading audiobooks aloud, under CC BY 4.0.
          </p>
          <p>
            Its <code>train-clean-100</code> subset is 100 hours and a 6.3 GB download. That is the training set for <code>sfs-tiny</code>, the first model you build in module 9.
          </p>
        </>
      ),
      keyIdea: 'Small, clean and permissively licensed: LibriSpeech train-clean-100 is where sfs-tiny starts.',
      code: {
        language: 'text',
        source: `uv run python data/scripts/librispeech.py --subsets train-clean-100 dev-clean
# writes 16 kHz audio and a manifest per subset`,
      },
    },
    {
      title: 'Indian languages are small',
      kind: 'case',
      body: (
        <>
          <p>
            <b>Common Voice</b> is recorded by volunteers in 295 locales, under CC0. For Indian languages it is tiny.
          </p>
          <p>Hindi has 15.7 validated hours. Telugu has 0.9. Gujarati and Kannada are not in release 27.0 at all.</p>
        </>
      ),
      keyIdea: 'Common Voice holds 15.7 validated hours of Hindi. That is far too little to train a model on.',
    },
    {
      title: 'Where Indian data does exist',
      kind: 'case',
      body: (
        <>
          <p>
            <b>AI4Bharat</b>, a research group in India, released three large labelled sets: IndicVoices, Shrutilipi and Kathbath. Together they hold about 19.3K hours.
          </p>
          <p>
            Keep a separate set of recordings for testing, and never train on them. Lahaja and Svarah are for testing only.
          </p>
        </>
      ),
      keyIdea: 'Indian-language training data comes from AI4Bharat. Granary has under about 45 hours per Indian language.',
    },
    {
      title: 'Hours cost disk',
      kind: 'concept',
      body: (
        <>
          <p>Every hour of audio takes space on disk. A large web dataset is far bigger than a laptop drive.</p>
          <p>
            VoxPopuli's full unlabelled set is 6.4 TB. The YODAS repositories on Hugging Face are 34.9 TB and 60.3 TB. Plan a subset you can store.
          </p>
        </>
      ),
      keyIdea: 'Storage, not hours on paper, often decides how much data you can train on.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A dataset is audio paired with transcripts. Labelled hours are the scarce part.</li>
            <li>The licence decides if you can use it in a product. CC0, CC BY and OpenMDW allow it.</li>
            <li>English has plenty of clean data. LibriSpeech feeds sfs-tiny.</li>
            <li>Indian languages are small in Common Voice and Granary. AI4Bharat holds about 19.3K hours.</li>
            <li>Large sets cost terabytes of storage.</li>
          </ul>
          <p>Next, open the notebook and chart these numbers yourself. Then learn how a dataset is listed in a manifest.</p>
        </>
      ),
      keyIdea: 'Hours, languages, licence, size. Check all four before you download.',
    },
  ],
}

export default lesson
