import type { Lesson } from '../../../engine/types'
import { PretrainingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm07-l05',
  title: 'Self-supervised pretraining',
  summary: 'Hide spans of audio and make the encoder guess what was there. It learns from audio that has no transcript at all.',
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
    { id: 'hidden', label: 'Frames hidden', value: '—', unit: '%' },
    { id: 'acc', label: 'Guessed right', value: '—', unit: '%' },
    { id: 'codes', label: 'Codebook size', value: 16 },
  ],
  Stage: PretrainingStage,
  steps: [
    {
      title: 'Most audio has no text',
      kind: 'problem',
      body: (
        <>
          <p>VoxPopuli has 1.8 thousand hours of parliament speech with transcripts. It also has 400 thousand hours without them (docs/research/datasets.md).</p>
          <p>Everything you have built so far needs a transcript for every clip. Is the other 99% useless?</p>
        </>
      ),
      keyIdea: 'Transcripts are scarce and costly. Audio alone is plentiful.',
    },
    {
      title: 'Fill in the blanks',
      kind: 'concept',
      body: (
        <>
          <p>
            Hide some spans of frames and ask the encoder what was there. This is <b>masked prediction</b>. The audio is its own answer key, so no transcript is needed.
          </p>
          <p>Whole spans are hidden, 3 frames or 120 ms here. To fill a gap that long, the model has to learn how speech sounds fit together.</p>
        </>
      ),
      keyIdea: 'The training signal comes from the audio itself. That is what self-supervised means.',
    },
    {
      title: 'Give each frame a code',
      kind: 'concept',
      body: (
        <>
          <p>Guessing exact numbers for a hidden frame is hard to score. Instead, each frame gets a label from a short list, a <b>codebook</b>.</p>
          <p>
            <b>BEST-RQ</b> makes the labels in a cheap way. It multiplies each frame by a random matrix, then picks the nearest of a few random vectors. Both are frozen and never trained.
          </p>
          <p>The codes on the stage were computed this way in your browser, with 16 codes.</p>
        </>
      ),
      keyIdea: 'A frozen random projection turns every frame into a code. The encoder learns to predict the hidden codes.',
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
      title: 'Make it harder',
      kind: 'try',
      body: (
        <>
          <p>Change how often a span starts and how long it runs. The stage guesses each hidden code from the nearest visible frames on either side.</p>
          <p>That simple guesser is a stand-in for an encoder. One mask is luck, so press New mask a few times. On average it gets worse as spans grow, and a real model has to learn more than its neighbours to keep up.</p>
        </>
      ),
      keyIdea: 'Short gaps can be filled by copying. Long gaps need knowledge of speech, which is what the encoder learns.',
    },
    {
      title: 'Another way: pick the real one',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>wav2vec 2.0</b> plays a related game. It learns its codebook too, and for each hidden frame picks the true piece out of a line-up of fakes from the same clip. That is called a <b>contrastive</b> loss.
          </p>
          <p>Try it: which code was hidden?</p>
        </>
      ),
      keyIdea: 'BEST-RQ predicts a fixed code. wav2vec 2.0 picks the real piece out of a line-up.',
    },
    {
      title: 'Then fine-tune',
      kind: 'concept',
      body: (
        <>
          <p>After pretraining, the code predictor is thrown away. A small CTC head goes on top of the encoder, and the model trains on the transcribed audio.</p>
          <p>The encoder already knows how speech sounds. The small labelled set only has to teach it letters.</p>
        </>
      ),
      keyIdea: 'Pretrain on lots of audio, then fine-tune on a little text.',
    },
    {
      title: 'At scale',
      kind: 'case',
      body: (
        <>
          <p>Meta's Omnilingual ASR starts from a wav2vec 2.0 encoder of up to 7 billion parameters, pretrained on 4.3 million hours of audio. It covers more than 1 600 languages.</p>
          <p>The source is docs/research/models.md. Pretraining needs no transcripts, so all 4.3 million hours can be used, even where text is scarce.</p>
        </>
      ),
      keyIdea: 'Self-supervised pretraining is how models reach languages with very few transcripts.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Untranscribed audio is plentiful. Masked prediction learns from it.</li>
            <li>BEST-RQ labels frames with a frozen random projection and codebook.</li>
            <li>The encoder guesses the codes of hidden spans.</li>
            <li>Then a CTC head is added and the model is fine-tuned on transcripts.</li>
          </ul>
          <p>Next, the notebook builds the random quantizer and trains a tiny encoder to predict hidden codes.</p>
        </>
      ),
      keyIdea: 'Label with a random projection, hide, predict, then fine-tune.',
    },
  ],
}

export default lesson
