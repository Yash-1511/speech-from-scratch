import type { Lesson } from '../../../engine/types'
import { IndicStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm08-l03',
  title: 'Sarvam and Indian-language ASR',
  summary: 'Many scripts, code-switching and scarce data: which models handle Indian languages today, and the datasets that made them possible.',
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
    { id: 'wer', label: 'Hindi WER', value: '—' },
    { id: 'latency', label: 'Chunk', value: '—', unit: 'ms' },
  ],
  Stage: IndicStage,
  steps: [
    {
      title: 'Many scripts, mixed in one sentence',
      kind: 'problem',
      body: (
        <>
          <p>The twelve Indian languages in Granary v2 use ten different writing systems. A model that writes all of them needs letters from every one in its vocabulary.</p>
          <p>
            Speakers also mix languages inside one sentence. This is <b>code-switching</b>. Type a sentence and see each word tagged with its script.
          </p>
        </>
      ),
      keyIdea: 'One Indian-language model must write many scripts, often inside the same sentence.',
    },
    {
      title: 'Parakeet v3 has a gap',
      kind: 'problem',
      body: (
        <>
          <p>
            Parakeet v3 covers 25 European languages and <b>no Indian language</b> (<code>docs/research/models.md</code>). The leaderboard has no Hindi score for it, because it does not support Hindi.
          </p>
          <p>Whisper does try Hindi. On the leaderboard, large-v3 scores 29.86 WER: about three words wrong in every ten.</p>
        </>
      ),
      keyIdea: 'The two best-known open models either skip Indian languages or handle them poorly.',
    },
    {
      title: 'The data that made Indic ASR possible',
      kind: 'case',
      body: (
        <>
          <p>Common Voice has 15.7 validated hours of Hindi. Granary v2's public release has 12.3.</p>
          <p>
            AI4Bharat, a research lab in India, released far more: IndicVoices, Shrutilipi and Kathbath add up to about 19.3K labelled hours across many languages.
          </p>
        </>
      ),
      keyIdea: 'Indian-language ASR became possible when AI4Bharat built thousands of hours of labelled data.',
    },
    {
      title: 'IndicConformer and Indic-Transcribe-core',
      kind: 'case',
      body: (
        <>
          <p>
            AI4Bharat's <b>IndicConformer</b> is a 600M-parameter Conformer for all 22 scheduled Indian languages, under the MIT licence. It is the best open model on the Hindi leaderboard, at 8.78 WER.
          </p>
          <p>Bodhan AI's Indic-Transcribe-core, built with AI4Bharat, is larger. Granary v2 uses it to label Indian languages.</p>
        </>
      ),
      keyIdea: 'The strongest open Indian-language models come from groups that built Indian data first.',
    },
    {
      title: 'NVIDIA adds Hindi',
      kind: 'try',
      body: (
        <>
          <p>
            NVIDIA's nemotron-3.5-asr-streaming-0.6b (June 2026) is its first open model that transcribes Hindi. It is a <b>streaming</b> model: it writes text while audio is still arriving, in chunks.
          </p>
          <p>Change the chunk length and whether the model is told the language. Watch the WER NVIDIA reports on FLEURS Hindi.</p>
        </>
      ),
      keyIdea: 'Waiting longer per chunk, or being told the language, lowers the error rate.',
    },
    {
      title: 'Sarvam: strong numbers, closed weights',
      kind: 'case',
      body: (
        <>
          <p>
            <b>Sarvam</b> is an Indian company that sells speech recognition through an API. Saaras v3 was trained on more than 1M hours and reports 19.31% WER on IndicVoices across 10 languages.
          </p>
          <p>Saaras v4 covers 22 Indian languages plus English. Its weights are not public, and Sarvam is not on the Open ASR Leaderboard.</p>
        </>
      ),
      keyIdea: 'Sarvam publishes results on its own test choices. Without weights or a shared leaderboard, you cannot check them side by side.',
    },
    {
      title: 'The Hindi leaderboard',
      kind: 'try',
      body: (
        <>
          <p>This is the Hindi tab of the Open ASR Leaderboard, version v1.18.2. Every model is scored on the same two test sets with the same rules.</p>
          <p>Toggle to open-weights models only. Numbers that each company publishes for itself use different test sets and text rules. Do not compare them with these.</p>
        </>
      ),
      keyIdea: 'Only compare WER measured on the same test sets with the same normalisation.',
    },
    {
      title: 'What sfs-indic will do',
      kind: 'concept',
      body: (
        <>
          <p>
            <code>sfs-indic</code> is the course's second model. It fine-tunes Parakeet v3 to add Hindi and other Indian languages, using AI4Bharat's data.
          </p>
          <p>It will report its WER on the same tests as IndicConformer and Nemotron, and say so plainly if it loses.</p>
        </>
      ),
      keyIdea: 'Teach a strong model new languages, then compare honestly with the models that already speak them.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Indian languages use many scripts and are often mixed in one sentence.</li>
            <li>Parakeet v3 covers no Indian language. Whisper large-v3 scores 29.86 WER on Hindi.</li>
            <li>AI4Bharat's data and IndicConformer (8.78 WER) lead the open side.</li>
            <li>NVIDIA's Nemotron models now handle Hindi. Sarvam's models are strong but closed.</li>
            <li>Compare WER only on shared test sets.</li>
          </ul>
          <p>Next, fetch a few FLEURS Hindi clips in the notebook. Then look at what closed models do and do not tell you.</p>
        </>
      ),
      keyIdea: 'Indian-language ASR is built on Indian data, and judged on shared tests.',
    },
  ],
}

export default lesson
