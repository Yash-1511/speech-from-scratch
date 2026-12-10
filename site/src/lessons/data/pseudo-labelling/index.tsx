import type { Lesson } from '../../../engine/types'
import { PseudoLabellingStage } from './Stage'
import './pseudo-labelling.css'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm06-l04',
  title: 'Pseudo-labelling',
  summary: 'Let a strong model transcribe audio that has no transcript, then keep only the labels you can trust.',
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
    { id: 'kept', label: 'Audio kept', value: '—', unit: '%' },
    { id: 'wer', label: 'Avg clip WER, kept', value: '—', unit: '%' },
  ],
  Stage: PseudoLabellingStage,
  steps: [
    {
      title: 'People cannot label a million hours',
      kind: 'problem',
      body: (
        <>
          <p>Writing down every word of a recording by hand is slow work. So sets labelled by people stay in the thousands or tens of thousands of hours.</p>
          <p>
            The largest open labelled set, Granary v1, has 643 238 hours (<code>docs/research/datasets.md</code>). A model wrote every one of its labels.
          </p>
        </>
      ),
      keyIdea: 'Audio is cheap and transcripts are expensive. A model can write transcripts cheaply.',
    },
    {
      title: 'A teacher model writes labels',
      kind: 'concept',
      body: (
        <>
          <p>
            Run a strong recogniser, the <b>teacher</b>, over audio that has no transcript. Keep its output as if a person had written it. That output is a <b>pseudo-label</b>.
          </p>
          <p>Most pseudo-labels are close to right. Some are wrong, and a few are invented: text for audio that holds no speech at all.</p>
        </>
      ),
      keyIdea: 'A pseudo-label is a transcript written by a model. Most are good. The bad ones must be found and removed.',
    },
    {
      title: 'The pseudo-labelling machine',
      kind: 'concept',
      body: (
        <>
          <p>
            NVIDIA built Granary v1 this way from about a million hours of web, parliament and audiobook audio (<code>docs/research/granary.md</code>).
          </p>
          <p>Click each station. The teacher was Whisper large-v3, run twice. Everything else is cutting and checking.</p>
        </>
      ),
      keyIdea: 'Sources, segment, name the language, transcribe, filter, keep.',
    },
    {
      title: 'Two passes: language first',
      kind: 'concept',
      body: (
        <>
          <p>
            Pass 1 only asks which language is spoken. This is <b>language identification</b>, or language ID. Pass 2 transcribes with that language fixed.
          </p>
          <p>Then Granary compares the language with the one the source should have, and drops clips that disagree. Drag the threshold and watch clips drop.</p>
        </>
      ),
      keyIdea: 'Name the language first, then transcribe in it. A clip in the wrong language makes a wrong label.',
    },
    {
      title: 'Run the machine',
      kind: 'try',
      body: (
        <>
          <p>This toy pool holds clips with hidden true transcripts, so you can see how good the kept labels are. A real pipeline never knows that.</p>
          <p>Turn each check on and off. Watch the share of audio kept and the error rate of the labels you keep.</p>
        </>
      ),
      keyIdea: 'Every check throws away audio. A good check throws away mostly bad labels.',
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
      title: 'Granary kept 60.7%',
      kind: 'case',
      body: (
        <>
          <p>Granary v1 started from 1 059 596 hours and kept 643 238. That is 60.7%.</p>
          <p>Each source kept a different share. YouTube audio lost about half. Parliament audio and audiobooks kept about three quarters.</p>
        </>
      ),
      keyIdea: 'Filtering threw away about two fifths of the audio. The noisier the source, the more it lost.',
    },
    {
      title: 'Was it worth throwing data away?',
      kind: 'case',
      body: (
        <>
          <p>The Granary paper trained the same model twice on English. Once on 14k hours of filtered Granary, once on 23.5k hours of unfiltered Whisper labels.</p>
          <p>The filtered set had about 40% less audio and gave equal or lower WER on both tests.</p>
        </>
      ),
      keyIdea: 'Filtered labels matched or beat 40% more unfiltered labels.',
    },
    {
      title: 'Granary v2: a teacher per language',
      kind: 'case',
      body: (
        <>
          <p>Granary v2 covers 48 languages. One teacher is not best at all of them, so each language group gets a first model and a second model.</p>
          <p>
            For Indian languages the first model is Bodhan AI's Indic-Transcribe-core, and AI4Bharat's IndicConformer is the second (<code>docs/research/granary.md</code>).
          </p>
        </>
      ),
      keyIdea: 'Pick the teacher by language. Ask a second model when the first one fails the checks.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A pseudo-label is a transcript written by a strong model.</li>
            <li>Granary v1 ran Whisper twice: once for the language, once for the text.</li>
            <li>Filters throw out wrong languages, invented text and odd character rates.</li>
            <li>Granary kept 60.7% of its audio, and the filtered labels trained as well as more unfiltered ones.</li>
          </ul>
          <p>Next, pseudo-label a toy set in the notebook. Then look at each filter closely in the next lesson.</p>
        </>
      ),
      keyIdea: 'Transcribe everything, trust nothing, keep what passes the checks.',
    },
  ],
}

export default lesson
