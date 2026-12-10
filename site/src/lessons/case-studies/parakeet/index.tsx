import type { Lesson } from '../../../engine/types'
import { ParakeetStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm08-l02',
  title: 'NVIDIA Parakeet',
  summary: 'How a FastConformer encoder, a TDT decoder and open pseudo-labelled data from Granary made a small, fast multilingual model.',
  minutes: 15,
  level: 'intermediate',
  notebook: 'notebooks/m08-l02-parakeet.ipynb',
  youWillLearn: [
    'Why Parakeet transcribes so much faster than Whisper',
    'How 8× downsampling and TDT skip work',
    'What data and training Parakeet v3 used',
    'Why model-card WER differs from today’s leaderboard',
  ],
  readouts: [
    { id: 'rate', label: 'Encoder frames / s', value: '—' },
    { id: 'frames', label: 'Frames in 10 s', value: '—' },
    { id: 'pairs', label: 'Attention pairs', value: '—' },
  ],
  Stage: ParakeetStage,
  steps: [
    {
      title: 'Thirteen times faster',
      kind: 'problem',
      body: (
        <>
          <p>
            <b>RTFx</b> measures speed: seconds of audio transcribed per second of compute. On the Open ASR Leaderboard, Whisper large-v3 scores 471.
          </p>
          <p>
            Parakeet TDT 0.6B v3 scores 6 322, and makes fewer English errors (<code>docs/research/leaderboard.md</code>). Two design choices help explain it. Their papers measure each one against a different baseline, not against Whisper, and RTFx also depends on the software that runs the model.
          </p>
        </>
      ),
      keyIdea: 'Parakeet is both faster and more accurate than Whisper large-v3 in English. Its encoder and decoder design are part of the reason.',
    },
    {
      title: 'FastConformer: fewer frames',
      kind: 'try',
      body: (
        <>
          <p>
            A Conformer (module 5) shrinks 100 frames a second by 4×. <b>FastConformer</b> shrinks them by 8×, so each encoder frame covers 80 ms.
          </p>
          <p>Switch between the two. Attention compares every pair of frames, so halving the frames cuts that work to a quarter.</p>
        </>
      ),
      keyIdea: 'Redesigned downsampling (8× instead of 4×, with lighter convolutions) made FastConformer 2.8× faster than Conformer.',
    },
    {
      title: 'TDT: skip frames while writing',
      kind: 'try',
      body: (
        <>
          <p>
            An RNN-Transducer (module 4) visits every frame, writing a blank to move on. A <b>Token-and-Duration Transducer</b> (TDT) writes each token together with how many frames it lasts, then jumps.
          </p>
          <p>Switch decoders and count the steps. In this toy the jump saves most decoder steps.</p>
        </>
      ),
      keyIdea: 'Predict the duration, skip the frames. The TDT paper reports up to 2.82× faster inference than a standard transducer.',
    },
    {
      title: 'Data: Granary plus a clean set',
      kind: 'case',
      body: (
        <>
          <p>Parakeet v3 trained on about 660 000 hours of Granary pseudo-labels and about 10 000 hours transcribed by people.</p>
          <p>Granary is the open pseudo-labelled set from module 6. Its labels came from Whisper and passed a set of filters.</p>
        </>
      ),
      keyIdea: 'An open, machine-labelled corpus did most of the teaching. A small human set kept it honest.',
    },
    {
      title: 'Training in two stages',
      kind: 'case',
      body: (
        <>
          <p>Training started from a multilingual CTC model already pretrained on Granary. Stage 1 ran 150 000 steps on 128 A100 GPUs, sampling languages with temperature 0.5 (module 6, lesson 6).</p>
          <p>Stage 2 fine-tuned for 5 000 steps on high-quality human transcripts. NVIDIA has not published the GPU-hours.</p>
        </>
      ),
      keyIdea: 'Train long on a lot of decent data, then briefly on a little excellent data.',
    },
    {
      title: '25 languages, one tokenizer',
      kind: 'concept',
      body: (
        <>
          <p>One SentencePiece tokenizer (module 2) with 8 192 pieces serves all 25 European languages.</p>
          <p>
            Look for an Indian language on the list. There is none. Parakeet v3 covers <b>no Indian language</b> (<code>docs/research/models.md</code>). Lesson 3 of this module picks up that thread.
          </p>
        </>
      ),
      keyIdea: 'A model only knows the languages in its data and its tokenizer. Parakeet v3 knows 25 European ones.',
    },
    {
      title: 'Read the results carefully',
      kind: 'try',
      body: (
        <>
          <p>Parakeet v3's model card says 6.34 average English WER. Today's leaderboard says 7.04. Switch between the two.</p>
          <p>The leaderboard changed its English test sets, and the card was written before. Neither number is wrong. They measure different things.</p>
        </>
      ),
      keyIdea: 'A WER means nothing without its test set. Cite the leaderboard version with the number.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>FastConformer downsamples 8×, so the encoder handles half the frames of a Conformer.</li>
            <li>TDT predicts each token's duration and skips frames while decoding.</li>
            <li>Parakeet v3 trained on about 660 000 h of Granary pseudo-labels plus 10 000 h of human transcripts.</li>
            <li>It covers 25 European languages and no Indian language.</li>
            <li>Model-card WER and today's leaderboard WER use different test sets.</li>
          </ul>
          <p>Next, compute these speed-ups in the notebook. Then look at the models that do cover Indian languages.</p>
        </>
      ),
      keyIdea: 'Fewer frames, skipped frames, and open pseudo-labels: that is Parakeet.',
    },
  ],
}

export default lesson
