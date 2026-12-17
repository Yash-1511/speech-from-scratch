import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { ParakeetStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 8.2.
const lesson: Lesson = {
  id: 'm08-l02',
  title: 'NVIDIA Parakeet',
  summary: 'How a FastConformer encoder, a TDT decoder and open pseudo-labelled data from Granary made a small, fast multilingual model.',
  mystery: 'Parakeet v3 transcribes 6 322 seconds of audio per second of compute. Whisper large-v3 manages 471. Where does that speed come from?',
  cliffhanger: 'Parakeet v3 knows 25 European languages and no Indian ones. Say your hello in Hindi. Which models can write it down?',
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
    { id: 'rate', label: 'Encoder frames / s', value: '—', tone: 'amber' },
    { id: 'frames', label: 'Frames in 10 s', value: '—', tone: 'blue' },
    { id: 'pairs', label: 'Attention pairs', value: '—', tone: 'violet' },
  ],
  legend: [
    { label: 'Parakeet, FastConformer', tone: 'blue', shape: 'square' },
    { label: 'TDT decoder', tone: 'violet', shape: 'square' },
    { label: 'downsampling', tone: 'amber', shape: 'square' },
  ],
  Stage: ParakeetStage,
  steps: [
    {
      title: 'Thirteen times faster',
      short: 'Speed',
      kind: 'problem',
      body: (
        <>
          <p>
            How does Parakeet v3 transcribe 6 322 seconds of audio per second of compute, when Whisper large-v3 manages 471? That number is <b>RTFx</b>. The blue bars are Parakeet, the sand ones Whisper.
          </p>
          <p>About 13 times faster, on the same leaderboard. Two design choices help explain it.</p>
        </>
      ),
      aside: {
        label: 'Watch out',
        body: 'The papers measure each design against a different baseline, not against Whisper, and RTFx also depends on the software that runs the model.',
      },
      changed: [{ op: '+', text: 'RTFx bars · five models' }],
    },
    {
      title: 'Faster must mean worse, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: speed costs accuracy. A model 13 times faster must cut corners somewhere, so Parakeet should make more mistakes than Whisper.</p>
          <p>The next step puts the same five models on a second scale and tests it.</p>
        </>
      ),
    },
    {
      title: 'Faster, and fewer errors',
      short: 'Errors',
      kind: 'try',
      body: (
        <>
          <p>The bars now show English WER, where shorter is better. Parakeet v3 scores 7.04, Whisper large-v3 8.24. The fastest model also makes fewer English errors.</p>
          <p>Switch between Speed and English WER. The blue bars lead on both.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Switch · speed / English WER' },
        { op: '~', text: 'Bars RTFx → English WER' },
      ],
    },
    {
      title: 'Guess what half the frames saves',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>A Conformer (module 5) shrinks 100 frames a second by 4×, so 10 seconds is 250 encoder frames. Attention compares every pair of frames: 62 500 pairs.</p>
          <p>Shrink by 8× instead, and the frames halve. How much of the attention work is left?</p>
        </>
      ),
      choices: ['Half', 'A quarter', 'An eighth'],
      changed: [
        { op: '-', text: 'RTFx bars' },
        { op: '+', text: 'Input frames and encoder frames at 4×' },
        { op: '~', text: 'Frames in 10 s — → 250 · Attention pairs — → 62 500' },
      ],
    },
    {
      title: 'FastConformer: fewer frames',
      short: 'Encoder',
      kind: 'try',
      body: (
        <>
          <p>
            A quarter. <b>FastConformer</b> shrinks by 8×, so each encoder frame covers 80 ms: 125 frames, and 15 625 pairs instead of 62 500.
          </p>
          <p>Switch between 4× and 8× and watch the lower strip and the readouts.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'The FastConformer paper reports it 2.8× faster than Conformer, with lighter convolutions as well as the 8× downsampling.' },
      changed: [
        { op: '+', text: 'Downsampling switch · 4× / 8×' },
        { op: '~', text: 'Frames in 10 s 250 → 125 · Attention pairs 62 500 → 15 625' },
      ],
    },
    {
      title: 'TDT: skip frames while writing',
      short: 'TDT',
      kind: 'try',
      body: (
        <>
          <p>
            An RNN-Transducer (module 4) visits every frame, writing a blank to move on. A <b>Token-and-Duration Transducer</b> (TDT) writes each token with how many frames it lasts, then jumps.
          </p>
          <p>Switch decoders and count the shaded frames: in this toy, 6 steps instead of 30.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'The TDT paper reports up to 2.82× faster inference than a standard transducer.' },
      changed: [
        { op: '-', text: 'Frame strips' },
        { op: '+', text: 'Decoder switch · RNN-T / TDT' },
        { op: '+', text: '24 encoder frames, shaded as visited' },
      ],
    },
    {
      title: 'Check: fast and accurate',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'parakeet-fast-and-accurate',
        question: 'On the same leaderboard, Parakeet v3 runs about 13 times faster than Whisper large-v3. How do their English error rates compare?',
        choices: ['Parakeet makes more errors', 'Parakeet makes fewer errors', 'They are the same'],
        answer: 1,
        explain: 'Parakeet v3 scores 7.04 English WER against Whisper large-v3’s 8.24. Faster did not mean worse.',
      },
    },
    {
      title: 'Data: Granary plus a clean set',
      short: 'Data',
      kind: 'case',
      body: (
        <>
          <p>The blue bar is about 660 000 hours of Granary pseudo-labels. The violet sliver is about 10 000 hours transcribed by people.</p>
          <p>Granary is the open pseudo-labelled set from module 6. Its labels came from Whisper and passed a set of filters.</p>
        </>
      ),
      aside: { label: 'So', body: 'An open, machine-labelled corpus did most of the teaching. A small human set kept it honest.' },
      changed: [
        { op: '-', text: 'Decoder view' },
        { op: '+', text: 'Training hours · Granary and NeMo ASR Set 3.0' },
      ],
    },
    {
      title: 'Training in two stages',
      short: 'Training',
      kind: 'case',
      body: (
        <>
          <p>Training started from a multilingual CTC model already pretrained on Granary. Stage 1 ran 150 000 steps on 128 A100 GPUs, sampling languages with temperature 0.5 (module 6, lesson 6).</p>
          <p>Stage 2 fine-tuned for 5 000 steps on high-quality human transcripts. NVIDIA has not published the GPU-hours.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Hours bars' },
        { op: '+', text: 'Training machine and v3 timeline' },
      ],
    },
    {
      title: 'Check: where the speed comes from',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'parakeet-two-designs',
        question: 'Which two design choices help make Parakeet v3 fast?',
        choices: ['A bigger tokenizer and more GPUs', '8× downsampling in the encoder and a decoder that skips frames', 'Shorter audio clips and no attention'],
        answer: 1,
        explain: 'FastConformer halves the frames, so attention does a quarter of the work. TDT jumps by each token’s duration instead of visiting every frame.',
      },
    },
    {
      title: '25 languages, one tokenizer',
      short: 'Coverage',
      kind: 'idea',
      body: (
        <>
          <p>One SentencePiece tokenizer (module 2) with 8 192 pieces serves all 25 European languages, the violet chips.</p>
          <p>
            Now look at the orange row: Indian languages. Parakeet v3 covers none of them <Cite to={['models:P1']} />. Lesson 3 of this module picks up that thread.
          </p>
        </>
      ),
      changed: [
        { op: '-', text: 'Timelines' },
        { op: '+', text: '25 language chips · 12 missing Indian languages' },
      ],
    },
    {
      title: 'Read the results carefully',
      short: 'Results',
      kind: 'try',
      body: (
        <>
          <p>Parakeet v3's model card says 6.34 average English WER. Today's leaderboard says 7.04. Switch between the two.</p>
          <p>The leaderboard changed its English test sets after the card was written. Neither number is wrong; they measure different things.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'A WER means nothing without its test set. Cite the leaderboard version with the number.' },
      changed: [
        { op: '-', text: 'Language chips' },
        { op: '+', text: 'Source switch · model card / leaderboard' },
        { op: '+', text: 'Per-language WER · Hindi not evaluated' },
      ],
    },
    {
      title: 'Fewer frames, skipped frames, open labels',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: 6 322 RTFx against 471, and fewer English errors.</li>
          <li>FastConformer: 8× downsampling cut attention pairs to a quarter.</li>
          <li>TDT: the decoder jumped by each token’s duration.</li>
          <li>Data: about 660 000 h of Granary pseudo-labels, no Indian language.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
