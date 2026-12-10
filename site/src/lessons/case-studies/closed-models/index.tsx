import type { Lesson } from '../../../engine/types'
import { ClosedModelsStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm08-l04',
  title: 'Closed models',
  summary: 'ElevenLabs Scribe and OpenAI’s transcription models: what their makers publish, what they keep private, and what you can still measure.',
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
    { id: 'perclip', label: 'Per-clip average', value: '—', unit: '%' },
    { id: 'corpus', label: 'Corpus WER', value: '—', unit: '%' },
  ],
  Stage: ClosedModelsStage,
  steps: [
    {
      title: 'You can call it, not read it',
      kind: 'problem',
      body: (
        <>
          <p>
            A <b>closed model</b> runs on its maker's servers. You send audio through an API and get text back. You never get the weights.
          </p>
          <p>
            The grid compares five models on six questions, using only <code>docs/research/models.md</code>. Click any cell to read what is known.
          </p>
        </>
      ),
      keyIdea: 'Open models publish weights and usually their recipe. Closed models publish results.',
    },
    {
      title: 'ElevenLabs Scribe',
      kind: 'case',
      body: (
        <>
          <p>Scribe is ElevenLabs' speech-to-text model. Four versions appeared between February 2025 and November 2026, each with new claims.</p>
          <p>ElevenLabs does not disclose its architecture, its size, its training data or its compute. Every number about it comes from its outputs.</p>
        </>
      ),
      keyIdea: 'For Scribe, everything about the model itself is undisclosed.',
    },
    {
      title: 'One clip, two averages',
      kind: 'try',
      body: (
        <>
          <p>
            ElevenLabs reports Scribe v3's FLEURS score as an average of each clip's WER. Most papers report <b>corpus WER</b>: all errors divided by all words.
          </p>
          <p>Change the short clip's length and errors. A two-word clip with one error counts as 50%, as much as a long clip.</p>
        </>
      ),
      keyIdea: 'A per-clip average lets short clips swing the score. It is not comparable with corpus WER.',
      code: {
        language: 'python',
        source: `per_clip = sum(e / w for w, e in clips) / len(clips)
corpus = sum(e for _, e in clips) / sum(w for w, _ in clips)
# sfs.metrics.wer(refs, hyps) computes the corpus version`,
      },
    },
    {
      title: 'OpenAI’s transcription models',
      kind: 'case',
      body: (
        <>
          <p>OpenAI's gpt-4o-transcribe models are built on GPT-4o. OpenAI names its methods in a sentence: audio-centric pretraining, distillation, reinforcement learning.</p>
          <p>It publishes prices per million tokens. It does not publish the size, the hours of data or the compute.</p>
        </>
      ),
      keyIdea: 'You know the price and a few words about the method. The rest is private.',
    },
    {
      title: 'Closed models on a shared leaderboard',
      kind: 'try',
      body: (
        <>
          <p>The Open ASR Leaderboard also scores API models on the same test sets. That is the fairest view of a closed model you can get.</p>
          <p>Toggle between open and closed. In English, the top three are closed, and an open model is fourth.</p>
        </>
      ),
      keyIdea: 'A shared leaderboard is the one place open and closed models meet on equal terms.',
    },
    {
      title: 'What you can infer',
      kind: 'concept',
      body: (
        <>
          <p>A vendor's documentation tells you which languages work and how well, in its own terms. ElevenLabs lists accuracy bands for Indian languages.</p>
          <p>You can test accuracy on your own audio, speed and price. You cannot learn what it trained on, so you cannot know if your test set leaked into training.</p>
        </>
      ),
      keyIdea: 'Measure a closed model on your own data. Do not guess its insides from its outputs.',
    },
    {
      title: 'APIs can disappear',
      kind: 'concept',
      body: (
        <>
          <p>OpenAI shuts down whisper-1 and every gpt-4o-*-transcribe model in its API on 26 February 2027. Software built on them must move to a newer model.</p>
          <p>The open Whisper weights are unaffected. A model file you downloaded keeps working.</p>
        </>
      ),
      keyIdea: 'Building on a closed API means its maker decides when your model changes or stops.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Closed models publish results, not weights, size, data or compute.</li>
            <li>Per-clip average WER and corpus WER are different numbers.</li>
            <li>The shared leaderboard compares open and closed models on the same tests.</li>
            <li>Test closed models on your own audio, and plan for API shutdowns.</li>
          </ul>
          <p>Next, compute both averages in the notebook. Module 9 then builds models whose every detail you know.</p>
        </>
      ),
      keyIdea: 'When the model is closed, the only facts are the ones you measure yourself.',
    },
  ],
}

export default lesson
