import type { Lesson } from '../../../engine/types'
import { ClosedModelsStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 8.4.
const lesson: Lesson = {
  id: 'm08-l04',
  title: 'Closed models',
  summary: 'ElevenLabs Scribe and OpenAI’s transcription models: what their makers publish, what they keep private, and what you can still measure.',
  mystery: 'You can send your hello to a closed model and get text back, but you cannot see its weights or its data. What can you find out?',
  cliffhanger: 'You have seen how the labs built theirs. Now build your own. Can a model trained on a laptop learn anything at all?',
  minutes: 12,
  level: 'beginner',
  notebook: 'notebooks/m08-l04-closed-models.ipynb',
  youWillLearn: [
    'What is and is not public for open and closed models',
    'Why a per-clip average WER differs from corpus WER',
    'How closed models rank on a shared leaderboard',
    'What you can infer, and the risk of building on an API',
  ],
  readouts: [
    { id: 'perclip', label: 'Per-clip average', value: '—', unit: '%', tone: 'blue' },
    { id: 'corpus', label: 'Corpus WER', value: '—', unit: '%', tone: 'violet' },
  ],
  legend: [
    { label: 'your audio, text out', tone: 'blue', shape: 'dot' },
    { label: 'open weights', tone: 'violet', shape: 'square' },
    { label: 'API only, closed box', tone: 'sand', shape: 'square' },
    { label: 'wrong word', tone: 'red', shape: 'square' },
  ],
  Stage: ClosedModelsStage,
  steps: [
    {
      title: 'You can call it, not read it',
      short: 'Closed',
      kind: 'problem',
      body: (
        <>
          <p>
            Of six questions about ElevenLabs Scribe, how many does its maker answer? Find its row: five say no. Scribe is a <b>closed model</b>: you send audio to an API and get text back, never the weights.
          </p>
          <p>The grid uses only what the makers have published. Click any cell to read what is known.</p>
        </>
      ),
      aside: { label: 'So', body: 'Open models publish weights and usually their recipe. Closed models publish results.' },
      changed: [{ op: '+', text: 'Grid · 5 models × 6 questions' }],
    },
    {
      title: 'Scribe: four versions, no details',
      short: 'Scribe',
      kind: 'case',
      body: (
        <>
          <p>Scribe is ElevenLabs' speech-to-text model. The timeline shows four versions between February 2025 and November 2026, each with new claims.</p>
          <p>The cards below show what stays private: architecture, size, training data and compute. Every number about it comes from its outputs.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Grid' },
        { op: '+', text: 'Scribe timeline · four undisclosed cards' },
      ],
    },
    {
      title: 'The published score is your score, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: the maker publishes an average WER on a public test set, so that is how the model will do on your audio, your hello included. No need to test it.</p>
          <p>The next two steps test that belief on five clips.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Scribe timeline' },
        { op: '+', text: 'Five clips · two averages' },
        { op: '~', text: 'Per-clip average — → 6.2% · Corpus WER — → 6.1%' },
      ],
    },
    {
      title: 'Guess which average a short clip moves',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            ElevenLabs reports Scribe v3's FLEURS score as a <b>per-clip average</b>: the mean of each clip's WER. On these five clips the blue per-clip bar and the violet corpus bar both sit near 6%.
          </p>
          <p>Add a two-word clip with one error. What happens?</p>
        </>
      ),
      choices: ['Both rise a little', 'The per-clip average about doubles', 'Corpus WER about doubles'],
    },
    {
      title: 'One clip, two averages',
      short: 'Averages',
      kind: 'try',
      body: (
        <>
          <p>
            The blue per-clip average jumps from 6.2% to 13.5%: the short clip's 50% counts as much as a long clip. The violet bar, <b>corpus WER</b>, is all errors divided by all words. It barely moves: 6.1% to 6.8%.
          </p>
          <p>Change the short clip's length and errors with the sliders.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Most papers report corpus WER, so a per-clip average does not compare with their numbers.' },
      changed: [
        { op: '+', text: 'Short clip · 2 words, 1 error' },
        { op: '~', text: 'Per-clip average 6.2% → 13.5% · Corpus WER 6.1% → 6.8%' },
        { op: '+', text: 'Sliders · words and errors in the short clip' },
      ],
      code: {
        language: 'python',
        source: `per_clip = sum(e / w for w, e in clips) / len(clips)
corpus = sum(e for _, e in clips) / sum(w for w, _ in clips)
# sfs.metrics.wer(refs, hyps) computes the corpus version`,
      },
    },
    {
      title: 'OpenAI publishes prices, not sizes',
      short: 'OpenAI',
      kind: 'case',
      body: (
        <>
          <p>OpenAI's gpt-4o-transcribe models are built on GPT-4o. OpenAI names its methods in a sentence: audio-centric pretraining, distillation, reinforcement learning.</p>
          <p>The top row is what it does publish: prices per million tokens. It does not publish the size, the hours of data or the compute.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Clip table and averages' },
        { op: '+', text: 'Prices · what OpenAI said and did not say' },
      ],
    },
    {
      title: 'Check: one short clip',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'per-clip-vs-corpus',
        question: 'Five long clips score about 6% WER. You add one two-word clip with one error. Which number jumps?',
        choices: ['The per-clip average', 'Corpus WER', 'Neither'],
        answer: 0,
        explain: 'The short clip’s 50% counted as much as a long clip: 6.2% to 13.5%. Corpus WER only went from 6.1% to 6.8%.',
      },
    },
    {
      title: 'Closed models on a shared leaderboard',
      short: 'Ranking',
      kind: 'try',
      body: (
        <>
          <p>The Open ASR Leaderboard also scores API models on the same test sets: the fairest view of a closed model you can get. Sand bars are API only, violet bars open weights.</p>
          <p>Switch between them. In English the top three are closed, and an open model is fourth.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Price cards' },
        { op: '+', text: 'English leaderboard · 12 models' },
        { op: '+', text: 'Switch · all / open / API only' },
      ],
    },
    {
      title: 'What you can infer',
      short: 'Infer',
      kind: 'idea',
      body: (
        <>
          <p>A vendor's documentation tells you which languages work and how well, in its own terms. The table is ElevenLabs' error bands for Indian languages.</p>
          <p>You can test accuracy on your own audio, speed and price. You cannot learn what it trained on, so you cannot know if your test set leaked into training.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Leaderboard' },
        { op: '+', text: 'Error bands · can and cannot measure' },
      ],
    },
    {
      title: 'APIs can disappear',
      short: 'Gone',
      kind: 'idea',
      body: (
        <>
          <p>The last point on the timeline: OpenAI shuts down whisper-1 and every gpt-4o-*-transcribe model in its API on 26 February 2027. Software built on them must move.</p>
          <p>The open Whisper weights are unaffected. A model file you downloaded keeps working.</p>
        </>
      ),
      aside: { label: 'So', body: 'Building on a closed API means its maker decides when your model changes or stops.' },
      changed: [
        { op: '-', text: 'Error bands' },
        { op: '+', text: 'Timeline to the 2027 shutdown' },
      ],
    },
    {
      title: 'Check: what you can measure',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'closed-what-you-can-measure',
        question: 'You can only call a closed speech model through its API. What can you measure yourself?',
        choices: ['Its accuracy on your audio, its speed and its price', 'Its training data', 'Its size and architecture'],
        answer: 0,
        explain: 'You send your own clips and time and price the answers. The weights, size and training data stay private.',
      },
    },
    {
      title: 'Measure it yourself',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Grid: Scribe's row said no to five of six questions.</li>
          <li>The myth broke: one two-word clip doubled the per-clip average; corpus WER barely moved.</li>
          <li>Leaderboard: the top three in English were sand, API only.</li>
          <li>Shutdown: API models stop on a date their maker picks; downloaded weights keep working.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
