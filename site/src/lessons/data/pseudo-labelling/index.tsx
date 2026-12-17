import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { PseudoLabellingStage } from './Stage'
import './pseudo-labelling.css'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 6.4.
const lesson: Lesson = {
  id: 'm06-l04',
  title: 'Pseudo-labelling',
  summary: 'Let a strong model transcribe audio that has no transcript, then keep only the labels you can trust.',
  mystery: 'People cannot label a million hours. A strong model can, but it makes mistakes. How do you use its labels without learning its mistakes?',
  cliffhanger: 'Some bad labels give themselves away without anyone listening. What simple rules catch them?',
  minutes: 16,
  level: 'intermediate',
  notebook: 'notebooks/m06-l04-pseudo-labelling.ipynb',
  youWillLearn: [
    'What a pseudo-label is and why it is cheap',
    'How Granary ran two Whisper passes over a million hours',
    'How filters trade hours for label quality',
    'Why less, cleaner data can train a better model',
  ],
  readouts: [
    { id: 'kept', label: 'Audio kept', value: '—', unit: '%', tone: 'green' },
    { id: 'wer', label: 'Avg clip WER, kept', value: '—', unit: '%', tone: 'orange' },
  ],
  legend: [
    { label: 'audio', tone: 'teal', shape: 'dot' },
    { label: 'machine-written labels', tone: 'pink', shape: 'square' },
    { label: 'dropped', tone: 'orange', shape: 'dot' },
    { label: 'working now', tone: 'green', shape: 'ring' },
  ],
  Stage: PseudoLabellingStage,
  steps: [
    {
      title: 'People cannot label a million hours',
      short: 'Scarce',
      kind: 'problem',
      body: (
        <>
          <p>The blue bar, Granary v1, holds 643 238 labelled hours, over twenty times the largest pink set labelled by people. Who wrote all those transcripts?</p>
          <p>Not people: writing down every word by hand is slow. A model wrote every one. Switch the axis to Linear to see the gap.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Pink bars · labelled by people, up to 30 000+ h' },
        { op: '+', text: 'Blue bar · Granary v1, 643 238 h' },
      ],
    },
    {
      title: 'A teacher model writes labels',
      short: 'Teacher',
      kind: 'try',
      body: (
        <>
          <p>
            Run a strong recogniser, the teacher, over audio with no transcript, and keep its output as if a person wrote it. That output is a <b>pseudo-label</b>.
          </p>
          <p>Press the button for more clips. Most labels are close, like a good transcript of your hello. Underlined words are wrong, and a few labels invent text for silence.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'These cards show the true transcript. A real pipeline never sees it. That is the whole difficulty.' },
      changed: [
        { op: '+', text: 'Four clip cards · label against truth' },
        { op: '-', text: 'Hours bars' },
      ],
    },
    {
      title: 'The pseudo-labelling machine',
      short: 'Machine',
      kind: 'try',
      body: (
        <>
          <p>
            NVIDIA built Granary v1 this way from about a million hours of web, parliament and audiobook audio <Cite to={['granary:G1']} />.
          </p>
          <p>Pick each of the six stations. The teacher was Whisper large-v3, run twice. Everything else is cutting and checking.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Six stations · sources to kept' }],
    },
    {
      title: 'Two passes: language first',
      short: 'Lang ID',
      kind: 'try',
      body: (
        <>
          <p>
            Pass 1 only asks which language is spoken. This is <b>language identification</b>. Pass 2 transcribes with that language fixed.
          </p>
          <p>One teacher hears many languages, so it must be told which one to write. Clips whose language disagrees with the source, or whose probability is low, are dropped. Drag the threshold and watch rows flip to drop.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'For VoxPopuli, Granary dropped clips under 0.8.' },
      changed: [
        { op: '+', text: 'Table · 14 clips with language and probability' },
        { op: '+', text: 'Threshold slider' },
        { op: '+', text: 'Readouts · audio kept, average WER' },
      ],
    },
    {
      title: 'Run the machine',
      short: 'Run',
      kind: 'try',
      body: (
        <>
          <p>This toy pool has hidden true transcripts, so you can see how good the kept labels are.</p>
          <p>Turn each check on and off. Watch Audio kept, the error rate of what you keep, and the blue bars for minutes each check dropped.</p>
        </>
      ),
      aside: { label: 'So', body: 'Every check throws away audio. A good check throws away mostly bad labels.' },
      changed: [
        { op: '+', text: 'Four check toggles' },
        { op: '+', text: 'Minutes dropped per check' },
      ],
      code: {
        language: 'python',
        source: `kept = [c for c in clips
        if c["lang"] == expected and c["lang_prob"] >= 0.8   # v1 used 0.8 for VoxPopuli
        and not looks_hallucinated(c["text"])                # v1: repeats, long words, known phrases
        and 4 <= len(c["text"]) / c["duration"] <= 30        # v2's limits; v1 gives none
        and set(c["text"]) <= allowed_chars]`,
      },
    },
    {
      title: 'Check: the first pass',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'granary-first-pass',
        question: 'Granary v1 ran Whisper over each clip twice. What did the first pass do?',
        choices: ['Wrote the transcript', 'Named the language spoken', 'Cut the audio into clips'],
        answer: 1,
        explain: 'Pass 1 is language identification. Pass 2 transcribes with that language fixed, and clips whose language disagrees are dropped.',
      },
    },
    {
      title: 'Keep every label, since more data is better, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: more data is always better. The teacher wrote a label for every clip, so keep them all. A few wrong words get lost in a million hours.</p>
          <p>The grey bars are what Granary v1 had: 1 059 596 hours in. The next two steps show how much it kept.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Grey bars · hours in per source' },
        { op: '+', text: 'Blue bars · hidden' },
      ],
    },
    {
      title: 'Guess how much Granary kept',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Granary v1 ran its checks over every one of those hours.</p>
          <p>What share of the audio survived?</p>
        </>
      ),
      choices: ['About 95%', 'About 60%', 'About 20%'],
    },
    {
      title: 'Granary kept 60.7%',
      short: '60.7%',
      kind: 'case',
      body: (
        <>
          <p>Granary v1 kept 643 238 of 1 059 596 hours: 60.7%.</p>
          <p>Each blue bar is a different share. The two YouTube sources kept about half. MOSEL, the parliament audio, kept about three quarters: the noisier the source, the more it lost.</p>
        </>
      ),
      changed: [{ op: '~', text: 'Kept · ? → 643 238 h, 60.7%' }],
    },
    {
      title: 'Check: why throw labels away',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'why-drop-labels',
        question: 'A teacher model labelled a million hours of audio. Why does a pseudo-labelling pipeline throw some of those labels away?',
        choices: ['To save disk space', 'So the student does not learn the teacher’s mistakes', 'Because only people may write labels'],
        answer: 1,
        explain: 'A wrong label teaches a wrong answer. Granary v1 kept 60.7% of its audio, and its filtered hours trained as well as more unfiltered ones.',
      },
    },
    {
      title: 'Was it worth throwing data away?',
      short: 'Worth it?',
      kind: 'case',
      body: (
        <>
          <p>The Granary paper trained the same English model twice: on 14k hours of filtered Granary, and on 23.5k hours of unfiltered Whisper labels.</p>
          <p>The blue filtered bars had about 40% less audio and gave equal or lower WER on both tests.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Training hours · 14k vs 23.5k' },
        { op: '+', text: 'WER · Open ASR 12.57 vs 12.68, FLEURS 19.63 vs 21.72' },
      ],
    },
    {
      title: 'Granary v2: a teacher per language',
      short: 'Teachers',
      kind: 'case',
      body: (
        <>
          <p>Granary v2 covers 48 languages. No one teacher is best at all of them, so each language group gets a first model and a second model.</p>
          <p>
            In the highlighted Indian rows the first model is Bodhan AI's Indic-Transcribe-core <Cite to={['granary:G5']} />.
          </p>
        </>
      ),
      aside: { label: 'Good to know', body: 'If the first model fails the checks, the second tries. If both fail but agree exactly, the first is kept.' },
      changed: [{ op: '+', text: 'Table · 7 language groups' }],
    },
    {
      title: 'Transcribe everything, keep what passes',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Whisper ran twice: language, then text.</li>
          <li>Each check toggle lowered the kept WER.</li>
          <li>The myth broke: Granary kept 60.7%.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
