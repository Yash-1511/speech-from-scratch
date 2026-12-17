import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { IndicStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, guess, cliffhanger) come from docs/STORY.md, chapter 8.3.
const lesson: Lesson = {
  id: 'm08-l03',
  title: 'Sarvam and Indian-language ASR',
  summary: 'Many scripts, code-switching and scarce data: which models handle Indian languages today, and the datasets that made them possible.',
  mystery: 'One sentence can mix Hindi and English, in two scripts. Which models can write it down, and what data taught them?',
  cliffhanger: 'Some of the strongest models are closed: you can call them but not read them. What can you learn about a model you cannot open?',
  minutes: 16,
  level: 'intermediate',
  notebook: 'notebooks/m08-l03-indic.ipynb',
  youWillLearn: [
    'Why Indian languages are hard for one model: scripts and code-switching',
    'That Parakeet v3 covers no Indian language',
    'Which models do: IndicConformer, Nemotron and Sarvam',
    'How to read Indian-language WER numbers fairly',
  ],
  readouts: [
    { id: 'wer', label: 'Hindi WER', value: '—', tone: 'blue' },
    { id: 'latency', label: 'Chunk', value: '—', unit: 'ms', tone: 'amber' },
  ],
  legend: [
    { label: 'Devanagari, Hindi output', tone: 'blue', shape: 'square' },
    { label: 'Latin, open models, AI4Bharat', tone: 'violet', shape: 'square' },
    { label: 'not covered', tone: 'orange', shape: 'ring' },
  ],
  Stage: IndicStage,
  steps: [
    {
      title: 'Many scripts, mixed in one sentence',
      short: 'Scripts',
      kind: 'problem',
      body: (
        <>
          <p>How many writing systems does a model need for twelve Indian languages? The grid shows ten, each with its letter “ka”. A model that writes all of them needs letters from every one.</p>
          <p>
            Speakers also mix languages inside one sentence: <b>code-switching</b>. Type your hello the way you would say it in Hindi and English. Devanagari words turn blue, Latin words violet.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Ten scripts · letter ka in each' },
        { op: '+', text: 'Sentence box · words coloured by script' },
      ],
    },
    {
      title: 'Parakeet v3 has a gap',
      short: 'The gap',
      kind: 'case',
      body: (
        <>
          <p>The violet chips are Parakeet v3's 25 European languages. The orange chips are twelve Indian languages it does not cover, so the leaderboard has no Hindi score for it.</p>
          <p>Whisper does try Hindi. The blue bar, large-v3, scores 29.86 WER: about three words wrong in every ten.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>Coverage is from the model cards <Cite to={['models:P1', 'models:A1']} />; the scores from the <Cite bare to={['leaderboard:L1']} />, version v1.18.2.</> },
      changed: [
        { op: '-', text: 'Scripts' },
        { op: '+', text: 'Language chips · Hindi WER bars' },
      ],
    },
    {
      title: 'The data that made Indic ASR possible',
      short: 'Data',
      kind: 'case',
      body: (
        <>
          <p>The sand bars are Hindi in volunteer and pseudo-labelled sets: 15.7 hours in Common Voice, 12.3 in Granary v2's public release.</p>
          <p>
            The violet bars are from <b>AI4Bharat</b>, a research lab in India: IndicVoices, Shrutilipi and Kathbath, about 19.3K labelled hours across many languages. Switch to Linear to feel the gap.
          </p>
        </>
      ),
      changed: [
        { op: '-', text: 'Chips' },
        { op: '+', text: 'Labelled hours, log axis · five sets' },
      ],
    },
    {
      title: 'IndicConformer and Indic-Transcribe-core',
      short: 'Models',
      kind: 'case',
      body: (
        <>
          <p>
            AI4Bharat's <b>IndicConformer</b> is a 600M-parameter Conformer for all 22 scheduled Indian languages, under the MIT licence. It is the best open model on the Hindi leaderboard, at 8.78 WER.
          </p>
          <p>Bodhan AI's Indic-Transcribe-core, built with AI4Bharat, is larger. Granary v2 uses it to label Indian languages.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'The bar chart is Bodhan AI’s own benchmark, which its own model leads. No independent replication was found.' },
      changed: [
        { op: '-', text: 'Hours bars' },
        { op: '+', text: 'Two model cards · Voice of India bars' },
      ],
    },
    {
      title: 'Check: where the data lives',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'indian-data-source',
        question: 'Where do most of the open, labelled hours of Indian-language speech come from?',
        choices: ['Common Voice volunteers', 'AI4Bharat’s datasets', 'Granary’s public release'],
        answer: 1,
        explain: 'IndicVoices, Shrutilipi and Kathbath hold about 19.3K labelled hours. Common Voice and Granary v2 hold under 16 hours of Hindi each.',
      },
    },
    {
      title: 'Guess nemotron’s best setting',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            NVIDIA's nemotron-3.5-asr-streaming-0.6b is its first open model that transcribes Hindi. It is a <b>streaming</b> model: it writes text while audio is still arriving, one chunk at a time.
          </p>
          <p>Chunks can be 80 ms or 1.12 s, and the model is either told the language or detects it. Which setting makes the fewest errors?</p>
        </>
      ),
      choices: ['80 ms, told Hindi', '1.12 s, told Hindi', '1.12 s, detects it', '80 ms, detects it'],
      changed: [
        { op: '-', text: 'Model cards' },
        { op: '+', text: 'Four settings, scores hidden' },
      ],
    },
    {
      title: 'NVIDIA adds Hindi',
      short: 'Nemotron',
      kind: 'try',
      body: (
        <>
          <p>Told it is Hindi, with 1.12 s chunks, it scores 6.81 WER on FLEURS Hindi. Detecting the language with 80 ms chunks, 11.47.</p>
          <p>Pick a setting; the blue bar and the readouts follow. Waiting longer per chunk, or being told the language, lowers the error.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'These are NVIDIA’s own numbers on FLEURS, not the leaderboard’s Voice Arena sets.' },
      changed: [
        { op: '+', text: 'Language and chunk switches' },
        { op: '~', text: 'Hindi WER — → 8.13 · Chunk — → 80 ms' },
      ],
    },
    {
      title: 'Sarvam: strong numbers, closed weights',
      short: 'Sarvam',
      kind: 'case',
      body: (
        <>
          <p>
            <b>Sarvam</b> is an Indian company that sells speech recognition through an API. Saaras v3 was trained on more than 1M hours and reports 19.31% WER on IndicVoices across 10 languages.
          </p>
          <p>Saaras v4 covers 22 Indian languages plus English. Its weights are not public, and Sarvam is not on the Open ASR Leaderboard.</p>
        </>
      ),
      aside: { label: 'So', body: 'Without weights or a shared leaderboard, you cannot check Sarvam’s numbers side by side with anyone else’s.' },
      changed: [
        { op: '-', text: 'Nemotron bars' },
        { op: '+', text: 'Saaras v3 and v4 cards · what is not public' },
      ],
    },
    {
      title: 'Check: nemotron’s best setting',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'nemotron-best-setting',
        question: 'NVIDIA’s streaming nemotron model can use 80 ms or 1.12 s chunks, and be told the language or detect it. Which setting made the fewest Hindi errors?',
        choices: ['80 ms, told Hindi', '1.12 s, told Hindi', '1.12 s, detects it', '80 ms, detects it'],
        answer: 1,
        explain: 'Told it is Hindi, with 1.12 s chunks, it scored 6.81 WER on FLEURS Hindi. Detecting the language at 80 ms, 11.47.',
      },
    },
    {
      title: 'The Hindi leaderboard',
      short: 'Ranking',
      kind: 'try',
      body: (
        <>
          <p>This is the Hindi tab of the Open ASR Leaderboard, version v1.18.2: every model on the same two test sets with the same rules. Violet bars are open weights, sand are API only, blue is IndicConformer.</p>
          <p>Toggle to open weights only. Numbers a company publishes for itself do not belong next to these.</p>
        </>
      ),
      legend: [
        { label: 'open weights', tone: 'violet', shape: 'square' },
        { label: 'API only', tone: 'sand', shape: 'square' },
        { label: 'IndicConformer', tone: 'blue', shape: 'square' },
      ],
      changed: [
        { op: '-', text: 'Sarvam cards' },
        { op: '+', text: 'Hindi leaderboard · 14 models' },
        { op: '+', text: 'Open-weights switch' },
      ],
    },
    {
      title: 'What sfs-indic will do',
      short: 'sfs-indic',
      kind: 'idea',
      body: (
        <>
          <p>
            <code>sfs-indic</code> is the course's second model. It fine-tunes Parakeet v3 to add Hindi and other Indian languages, using AI4Bharat's data.
          </p>
          <p>It will report its WER on the same tests as IndicConformer and Nemotron, and say so plainly if it loses.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Leaderboard' },
        { op: '+', text: 'Plan · start, tokenizer, data, evaluate, compare' },
      ],
    },
    {
      title: 'Indian data, shared tests',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Scripts: ten writing systems, and blue and violet words mixed in one sentence.</li>
          <li>Gap: Parakeet v3's orange chips, no Indian language; Whisper large-v3 scored 29.86.</li>
          <li>Data: AI4Bharat's violet bars dwarfed the few hours of Hindi elsewhere.</li>
          <li>Nemotron: told the language with 1.12 s chunks, 6.81; detecting it at 80 ms, 11.47.</li>
          <li>Leaderboard: IndicConformer led the open models at 8.78.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
