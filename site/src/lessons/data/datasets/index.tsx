import type { Lesson } from '../../../engine/types'
import { DatasetsStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 6.1.
const lesson: Lesson = {
  id: 'm06-l01',
  title: 'The open dataset landscape',
  summary: 'What open speech data exists, in which languages, how many hours, and what each licence lets you do with it.',
  mystery: 'A model learns from audio paired with its words. There is plenty of audio in the world. How much of it comes with the words?',
  cliffhanger: 'You downloaded a folder of thousands of clips and transcripts. How does a training run find, filter and read them?',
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
    { id: 'count', label: 'Datasets shown', value: '—', tone: 'teal' },
    { id: 'hours', label: 'Largest set shown', value: '—', unit: 'h', tone: 'pink' },
  ],
  legend: [
    { label: 'audio', tone: 'teal', shape: 'dot' },
    { label: 'labelled by people', tone: 'pink', shape: 'square' },
    { label: 'labelled by a model', tone: 'blue', shape: 'square' },
    { label: 'licence allows selling', tone: 'green', shape: 'ring' },
  ],
  Stage: DatasetsStage,
  steps: [
    {
      title: 'A model learns from audio paired with words',
      short: 'Pairs',
      kind: 'problem',
      body: (
        <>
          <p>
            Press Play. This clip lasts 1.6 seconds and says four words: “go do you hear”. It is made up, so its words are short and easy to see. Your hello works the same way: to learn from it, a model needs the sound and the words. One clip and its transcript is a <b>pair</b>.
          </p>
          <p>Where would you find a million pairs?</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Speaker, mic, waveform · 1.6 s' },
        { op: '+', text: 'Transcript · 4 words' },
      ],
    },
    {
      title: 'Speech data is everywhere, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: speech data is everywhere. People talk on the radio, in parliaments and in videos all day, so finding pairs must be easy.</p>
          <p>The sand cylinder seems to agree. VoxPopuli, a set of European Parliament speeches, holds 400K hours of audio. The next two steps check how much of it comes with words.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Sand cylinder · 400K h of VoxPopuli audio' }],
    },
    {
      title: 'Guess how much audio has a transcript',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>The sand cylinder is VoxPopuli audio with no transcript: 400K hours. The pink cylinder, still hidden, is the audio that comes with one.</p>
          <p>How many hours come with a transcript?</p>
        </>
      ),
      choices: ['About 400K', 'About 100K', 'About 1.8K'],
      changed: [{ op: '+', text: 'Pink cylinder · hidden' }],
    },
    {
      title: 'Only 1.8K hours come with words',
      short: 'Labelled',
      kind: 'try',
      body: (
        <>
          <p>
            The pink cylinder is <b>labelled</b> audio, with a transcript: 1.8K hours. The sand cylinder is unlabelled audio, sound alone. Recording speech is cheap; writing down every word is slow and costly.
          </p>
          <p>Switch the axis to Linear. The pink cylinder almost disappears. Audio is everywhere. Pairs are a sliver.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'A big hour count is not a big training set. Check how many of those hours are labelled.' },
      changed: [
        { op: '~', text: 'Pink cylinder · ? → 1.8K h' },
        { op: '+', text: 'Axis switch · log / linear' },
      ],
    },
    {
      title: 'Licences decide what you can do',
      short: 'Licences',
      kind: 'idea',
      body: (
        <>
          <p>
            Before you download a dataset, read its <b>licence</b>: the rules the owner attaches to the data. Pick a licence to see its gate and the datasets that use it.
          </p>
          <p>CC0 has no conditions. CC BY asks for credit. CC BY-SA also makes anything built from the data carry the same licence. Amber and orange gates need a closer read first.</p>
        </>
      ),
      aside: { label: 'So', body: 'Check the licence before the hours. A large dataset you cannot use is worth nothing to a product.' },
      changed: [
        { op: '+', text: 'Five licences · a gate for each' },
        { op: '-', text: 'VoxPopuli bars' },
      ],
    },
    {
      title: 'Check: how much comes with words',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'labelled-share',
        question: 'VoxPopuli holds 400K hours of European Parliament audio with no transcript. About how many of its hours come with words?',
        choices: ['About 400K', 'About 100K', 'About 1.8K'],
        answer: 2,
        explain: 'Only 1.8K hours are labelled. On a linear axis the pink cylinder almost disappeared next to the grey one.',
      },
    },
    {
      title: 'Explore the open datasets',
      short: 'Explore',
      kind: 'try',
      body: (
        <>
          <p>Every open dataset the course considers is in this chart. Filter by language, by who wrote the labels, and by licence. Bigger and Smaller page through them. Click a row for its details.</p>
          <p>Pink bars were labelled by people, blue bars by a model or by captions. Granary, the largest blue bar, is built in lessons 4 and 5.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'Grey bars are datasets whose licence you must check before commercial use.' },
      changed: [
        { op: '+', text: 'Bar chart of every dataset' },
        { op: '+', text: 'Filters · languages, labels, licence' },
      ],
    },
    {
      title: 'LibriSpeech feeds the first model',
      short: 'Libri',
      kind: 'case',
      body: (
        <>
          <p>
            <b>LibriSpeech</b> is about 1 000 hours of people reading audiobooks aloud, under CC BY 4.0.
          </p>
          <p>
            The blue cylinder, <code>train-clean-100</code>, is 100 hours and a 6.3 GB download. It trains <code>sfs-tiny</code>, the first model you build in module 9.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Three LibriSpeech cylinders · 100, 360, 500 h' }],
      code: {
        language: 'text',
        source: `uv run python data/scripts/librispeech.py --subsets train-clean-100 dev-clean
# writes 16 kHz audio and a manifest per subset`,
      },
    },
    {
      title: 'Indian languages are small in Common Voice',
      short: 'Mozilla',
      kind: 'case',
      body: (
        <>
          <p>
            <b>Common Voice</b> is recorded by volunteers in 295 locales, under CC0. The blue cylinder is Hindi: 15.7 validated hours, against 2 826.8 for English.
          </p>
          <p>Telugu has 0.9. Gujarati and Kannada are not in release 27.0 at all. Switch to Recorded to see how much was never checked.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Common Voice 27.0 hours per language' },
        { op: '+', text: 'Switch · validated / recorded' },
      ],
    },
    {
      title: 'Indian data lives at AI4Bharat',
      short: 'AI4Bharat',
      kind: 'case',
      body: (
        <>
          <p>
            <b>AI4Bharat</b>, a research group in India, released the three labelled sets in the cylinders: IndicVoices, Shrutilipi and Kathbath. Together they hold about 19.3K hours.
          </p>
          <p>The dashed card holds recordings kept apart for testing. Never train on them.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Lahaja and Svarah are for testing only. Training on a test set makes your scores lie.' },
      changed: [
        { op: '+', text: 'Three AI4Bharat sets · 11.2K, 6.4K, 1 684 h' },
        { op: '+', text: 'Train-on and test-only cards' },
      ],
    },
    {
      title: 'Check: what a licence decides',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'licence-decides',
        question: 'A dataset has thousands of hours in your language. What does its licence decide?',
        choices: ['How good the transcripts are', 'What you may do with the data, such as sell a model built from it', 'How many hours you can download'],
        answer: 1,
        explain: 'A licence is the owner’s rules: CC0 has no conditions, CC BY asks for credit, CC BY-SA makes what you build share the same licence.',
      },
    },
    {
      title: 'Hours cost disk',
      short: 'Disk',
      kind: 'idea',
      body: (
        <>
          <p>Every hour of audio takes space. The pink cylinders run from 6.3 GB for LibriSpeech clean-100 to 6.4 TB for VoxPopuli's unlabelled set.</p>
          <p>The sand YODAS cylinders are 34.9 TB and 60.3 TB, far bigger than a laptop drive. Plan a subset you can store.</p>
        </>
      ),
      aside: { label: 'So', body: 'Storage, not hours on paper, often decides how much data you can train on.' },
      changed: [{ op: '+', text: 'Size on disk · 6.3 GB to 60.3 TB' }],
    },
    {
      title: 'Hours, languages, licence, size',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Pink cylinder: 1.8K labelled hours of 400K.</li>
          <li>Green gates: licences that allow selling.</li>
          <li>Hindi: 15.7 hours in Common Voice.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
