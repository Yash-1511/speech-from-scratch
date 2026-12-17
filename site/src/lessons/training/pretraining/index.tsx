import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { PretrainingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 7.5.
const lesson: Lesson = {
  id: 'm07-l05',
  title: 'Self-supervised pretraining',
  summary: 'Hide spans of audio and make the encoder guess what was there. It learns from audio that has no transcript at all.',
  mystery: 'Most audio has no text, and a speech model needs text to learn. Or does it?',
  cliffhanger: 'Your model knows three languages well. Teach it a fourth. What happens to the first three?',
  minutes: 14,
  level: 'advanced',
  notebook: 'notebooks/m07-l05-pretraining.ipynb',
  youWillLearn: [
    'Why untranscribed audio is worth training on',
    'How masked prediction turns audio into its own exercise',
    'How BEST-RQ makes targets with a frozen random projection',
    'How a pretrained encoder is then fine-tuned with transcripts',
  ],
  readouts: [
    { id: 'hidden', label: 'Frames hidden', value: '—', unit: '%', tone: 'blue' },
    { id: 'acc', label: 'Guessed right', value: '—', unit: '%', tone: 'green' },
    { id: 'codes', label: 'Codebook size', value: 16, tone: 'violet' },
  ],
  legend: [
    { label: 'audio features', tone: 'blue', shape: 'square' },
    { label: 'codes', tone: 'violet', shape: 'dot' },
    { label: 'audio with no text', tone: 'sand', shape: 'square' },
  ],
  Stage: PretrainingStage,
  steps: [
    {
      title: 'Most audio has no text',
      short: 'Problem',
      kind: 'problem',
      body: (
        <>
          <p>Each box is 1 000 hours of VoxPopuli parliament speech. The two blue boxes have transcripts: 1.8 thousand hours. The 400 sand boxes have none <Cite to={['datasets:D5']} />.</p>
          <p>Everything you have built so far needed a transcript for every clip, like the words of your hello. Is the sand 99% useless?</p>
        </>
      ),
      changed: [
        { op: '+', text: '2 blue boxes · 1.8K h with text' },
        { op: '+', text: '400 sand boxes · 400K h without' },
      ],
    },
    {
      title: 'No transcript, no learning, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a model learns by comparing what it wrote with the right text. With no text there is nothing to compare against, so the 400 sand boxes teach it nothing.</p>
          <p>The next step finds an answer key inside the audio itself.</p>
        </>
      ),
    },
    {
      title: 'Fill in the blanks',
      short: 'Mask',
      kind: 'idea',
      body: (
        <>
          <p>
            Hide spans of frames and ask the encoder what was there. This is <b>masked prediction</b>. The audio is its own answer key, so no transcript is needed.
          </p>
          <p>The flat stripes are hidden spans of 4 frames, 160 ms each. To fill a gap that long, the model has to learn how speech sounds fit together. Press New mask.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'The training signal comes from the audio itself. That is what self-supervised means.' },
      changed: [
        { op: '+', text: 'Features with spans hidden' },
        { op: '+', text: 'Frame strip · dark = hidden' },
      ],
    },
    {
      title: 'Give each frame a code',
      short: 'Codes',
      kind: 'idea',
      body: (
        <>
          <p>Guessing exact numbers for a hidden frame is hard to score. Instead, each 40 ms frame gets a label from a short list of 16, a <b>codebook</b>: the row of numbers. Similar sounds get the same code.</p>
          <p>BEST-RQ makes the labels cheaply: multiply each frame by a random matrix, then pick the nearest of 16 random vectors. Both are frozen, never trained.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Frame → project → nearest code' },
        { op: '+', text: 'One code per frame, 16 codes' },
      ],
      code: {
        language: 'python',
        source: `import torch

proj = torch.randn(320, 16)              # random, never trained
book = torch.nn.functional.normalize(torch.randn(16, 16), dim=1)

z = torch.nn.functional.normalize(frames @ proj, dim=1)
codes = (z @ book.T).argmax(dim=1)       # one code per frame`,
        highlight: [6, 7],
      },
    },
    {
      title: 'Guess what longer gaps do',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>A simple guesser fills each blue “?” by copying the nearest visible frames on either side. Spans here are 3 frames long.</p>
          <p>If the spans grow to 12 frames, what happens to its share of right guesses?</p>
        </>
      ),
      choices: ['It goes up', 'It stays about the same', 'It goes down'],
      changed: [
        { op: '+', text: 'Hidden codes · blue “?”' },
        { op: '~', text: 'Span 4 → 3 frames' },
      ],
    },
    {
      title: 'Make it harder',
      short: 'Harder',
      kind: 'try',
      body: (
        <>
          <p>Drag Span length up. Violet codes are right guesses, orange ones are wrong. Press New mask a few times, since one mask is luck.</p>
          <p>On average the guesser gets worse as spans grow. Copying neighbours stops working, so a real encoder has to learn how speech goes.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Compare with the commonest-code and random baselines below. Beating them is the bar, not 100%.' },
      changed: [
        { op: '+', text: 'Guesses · violet right, orange wrong' },
        { op: '+', text: 'Sliders · start chance, span length' },
      ],
    },
    {
      title: 'Check: what the encoder predicts',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'predicts-codes',
        question: 'In BEST-RQ pretraining there are no transcripts. What does the encoder predict for each hidden frame?',
        choices: ['The words spoken there', 'The code of the hidden frame', 'The next clip in the batch'],
        answer: 1,
        explain: 'A frozen random projection gives every frame one of 16 codes. The encoder guesses the codes of the hidden spans, so the audio is its own answer key.',
      },
    },
    {
      title: 'Another way: pick the real one',
      short: 'Pick real',
      kind: 'try',
      body: (
        <>
          <p>wav2vec 2.0 plays a related game. It learns its codebook too, and for each hidden frame picks the true piece out of a line-up of fakes from the same clip.</p>
          <p>
            That is a <b>contrastive</b> loss. Try it: which code was hidden in frame 21?
          </p>
        </>
      ),
      aside: { label: 'So', body: 'BEST-RQ predicts a fixed code. wav2vec 2.0 picks the real piece out of a line-up.' },
      changed: [
        { op: '+', text: 'Four candidate codes to click' },
        { op: '-', text: 'Mask sliders' },
      ],
    },
    {
      title: 'Then fine-tune',
      short: 'Fine-tune',
      kind: 'idea',
      body: (
        <>
          <p>After pretraining, the code predictor is thrown away. In stage 2 the amber code head becomes a small green CTC head, and the model trains on the transcribed audio.</p>
          <p>The encoder already knows how speech sounds. The small labelled set only has to teach it letters.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Stage 1 · 400K h, no text' },
        { op: '+', text: 'Stage 2 · 1.8K h with text, CTC head' },
      ],
    },
    {
      title: 'At scale',
      short: 'At scale',
      kind: 'case',
      body: (
        <>
          <p>Meta's Omnilingual ASR starts from a wav2vec 2.0 encoder of up to 7 billion parameters, pretrained on 4.3 million hours of audio. It covers more than 1 600 languages.</p>
          <p>Pretraining needs no transcripts, so all of that audio can be used, even where text is scarce <Cite to={['models:M3']} />.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Omnilingual ASR and VoxPopuli panels' }],
    },
    {
      title: 'Check: after pretraining',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'then-fine-tune',
        question: 'An encoder was pretrained on 400K hours with no text. How does it learn to write letters?',
        choices: ['It already writes them', 'Fine-tune it with a small CTC head on the transcribed hours', 'Pretrain it for longer'],
        answer: 1,
        explain: 'The code predictor is thrown away. A CTC head trains on the 1.8K labelled hours, and the encoder already knows how speech sounds.',
      },
    },
    {
      title: 'Label, hide, predict, fine-tune',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: hidden spans were the answer key.</li>
          <li>Longer spans pushed the guesser down.</li>
          <li>A CTC head then learned letters.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
