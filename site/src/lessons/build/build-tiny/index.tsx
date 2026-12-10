import type { Lesson } from '../../../engine/types'
import { BuildTinyStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm09-l01',
  title: 'Build sfs-tiny',
  summary: 'Join the manifest, features, Conformer, CTC loss and checkpoint into one training run, and prove it can learn on a laptop first.',
  minutes: 20,
  level: 'intermediate',
  notebook: 'notebooks/m09-l01-build-tiny.ipynb',
  youWillLearn: [
    'What each of the five stations of a training run does',
    'Where the 4.66 million parameters of sfs-tiny sit',
    'Why you overfit a few clips before you rent a GPU',
    'How a transcript changes as training goes on',
    'How big the real run is',
  ],
  readouts: [
    { id: 'step', label: 'Step', value: '—' },
    { id: 'loss', label: 'Train loss', value: '—' },
    { id: 'cer', label: 'CER', value: '—' },
  ],
  Stage: BuildTinyStage,
  steps: [
    {
      title: 'Five parts, one run',
      kind: 'problem',
      body: (
        <>
          <p>You have built every part of a speech recogniser on its own: features, a Conformer encoder, the CTC loss, a training loop. None of them has heard real speech yet.</p>
          <p>
            This lesson joins them into <b>sfs-tiny</b>: a 4.66 million parameter Conformer-CTC model that learns English from 100 hours of LibriSpeech. Every line of it is in the <code>sfs</code> package.
          </p>
        </>
      ),
      keyIdea: 'A training run is a pipeline: manifest, features, model, loss, checkpoint.',
      code: {
        language: 'text',
        source: `uv run sfs-train --config recipes/tiny-ctc/config.yaml`,
      },
    },
    {
      title: 'The manifest',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>manifest</b> is a text file with one line per clip. Each line is a small JSON record: where the audio is, how long it lasts, and what was said.
          </p>
          <p>
            The data script writes one for each LibriSpeech subset. The training loop never lists folders. It reads the manifest.
          </p>
        </>
      ),
      keyIdea: 'The manifest is the list of examples. Change the manifest and you change the data.',
      code: {
        language: 'python',
        source: `from sfs.data import read_manifest

entries = read_manifest("data/processed/librispeech/dev-clean.jsonl",
                        max_duration=17.0, min_duration=0.5)
print(len(entries), entries[0]["text"])`,
        highlight: [3, 4],
      },
    },
    {
      title: 'Features',
      kind: 'concept',
      body: (
        <>
          <p>
            Each clip becomes <b>log-mel features</b>, as in module 1: a 25 ms window every 10 ms, 80 mel bands, then a logarithm. One second of audio is 100 columns of 80 numbers.
          </p>
          <p>
            The features are then <b>normalised</b> per clip: each band gets mean 0 and variance 1. Loud and quiet speakers then look alike to the model.
          </p>
        </>
      ),
      keyIdea: 'The model never sees the waveform. It sees 80 numbers every 10 ms.',
      code: {
        language: 'python',
        source: `from sfs.audio import FeatureConfig, load_audio, wave_to_features

cfg = FeatureConfig(n_mels=80, win_length=400, hop_length=160)
wave, sr = load_audio(entries[0]["audio_filepath"], sample_rate=16000)
feats = wave_to_features(wave, cfg)      # (frames, 80), normalised`,
        highlight: [5],
      },
    },
    {
      title: 'The model',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Subsampling</b> first squeezes four feature frames into one, so the encoder works on 40 ms steps. Eight <b>Conformer blocks</b> follow. Each mixes attention with a convolution.
          </p>
          <p>
            A last linear layer turns each frame into one score per symbol: the CTC blank, <code>&lt;unk&gt;</code> for any character it has never seen, 26 letters, the space and the apostrophe. That makes 30. The 40 clips in this run never use a 'j', so the tokenizer built from them has 29.
          </p>
        </>
      ),
      keyIdea: 'sfs-tiny is 4 661 310 numbers with all 30 symbols, or 4 661 165 in this 29-symbol run. The eight Conformer blocks hold 87% of them.',
      code: {
        language: 'python',
        source: `from sfs.models import build_ctc_model, count_parameters

model = build_ctc_model(vocab_size=30, n_mels=80, size="tiny")
print(count_parameters(model))           # 4661310 (29 symbols: 4661165)`,
        highlight: [3],
      },
    },
    {
      title: 'The CTC loss',
      kind: 'concept',
      body: (
        <>
          <p>
            The model writes one symbol per 40 ms frame. Most letters take one or two frames. The <b>CTC loss</b> from module 4 scores every way those frames can spell the transcript.
          </p>
          <p>Here is the real output of the trained model on its first clip. Switch to the untrained weights to see what training changed.</p>
        </>
      ),
      keyIdea: 'Merge repeats, drop blanks. The frames spell the transcript.',
      code: {
        language: 'python',
        source: `from sfs.train import ctc_loss

log_probs, out_lens = model(feats, feat_lens)   # (batch, frames, 29)
loss = ctc_loss(log_probs, out_lens, tokens, token_lens, blank=0)
loss.backward()`,
        highlight: [4],
      },
    },
    {
      title: 'The checkpoint',
      kind: 'concept',
      body: (
        <>
          <p>
            Every 1 000 steps the loop saves a <b>checkpoint</b>: <code>last.pt</code> to resume from, and <code>best.pt</code> when the validation WER improves.
          </p>
          <p>
            It holds the weights, the optimiser's state, the config and the tokenizer. That is about 56 MB for sfs-tiny, three times the weights alone.
          </p>
        </>
      ),
      keyIdea: 'A checkpoint carries everything needed to resume training or to transcribe.',
      code: {
        language: 'text',
        source: `uv run sfs-transcribe --checkpoint runs/tiny-ctc/checkpoints/best.pt clip.flac`,
      },
    },
    {
      title: 'Overfit 40 clips first',
      kind: 'case',
      body: (
        <>
          <p>
            Before you pay for a GPU, check that the code can learn at all. <code>overfit.yaml</code> trains on 40 clips and tests on the same 40. A model that cannot memorise them has a bug.
          </p>
          <p>
            On an Apple M4 the loss fell from 3.74 to 0.0001 in 600 steps. Character error rate went from 29% at step 100 to 0% at step 300. The whole run took 340 seconds.
          </p>
          <p>
            Source: <code>recipes/tiny-ctc/README.md</code>.
          </p>
        </>
      ),
      keyIdea: 'Memorising 40 clips proves the code works. It says nothing about new speech.',
      code: {
        language: 'text',
        source: `uv run python data/scripts/librispeech.py --subsets dev-clean --max-utterances 40
uv run sfs-train --config recipes/tiny-ctc/overfit.yaml`,
      },
    },
    {
      title: 'Watch it learn',
      kind: 'try',
      body: (
        <>
          <p>Drag the slider through the run. These are the transcripts that the training loop logged at each evaluation.</p>
          <p>At step 100 the words sound right but are spelled wrong. By step 200 one letter is off. From step 300 every word is right.</p>
        </>
      ),
      keyIdea: 'In this run, the model learned sounds first and spelling second.',
    },
    {
      title: 'The real run',
      kind: 'case',
      body: (
        <>
          <p>
            <code>config.yaml</code> trains on all 100 hours for 40 000 steps. Each step reads 800 seconds of audio. That is 8 889 hours of audio in total.
          </p>
          <p>
            On one RTX 4090 that is an estimated 4 to 18 hours. The range comes from an assumed speed in <code>docs/research/compute.md</code>, not a measurement. The next lesson rents that GPU.
          </p>
        </>
      ),
      keyIdea: 'The full run is about 900 times the audio of the overfit run. That needs a rented GPU.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A manifest lists the clips. Features turn each clip into 80 numbers every 10 ms.</li>
            <li>Subsampling and eight Conformer blocks hold almost all of the 4.66 million parameters.</li>
            <li>The CTC loss trains one symbol per 40 ms frame.</li>
            <li>A checkpoint holds weights, optimiser state, config and tokenizer.</li>
            <li>Overfit a few clips on your laptop before you rent a GPU.</li>
          </ul>
          <p>Next, train a small model for real in the notebook. It takes a few minutes on a laptop CPU.</p>
        </>
      ),
      keyIdea: 'Prove the pipeline learns on a few clips. Then scale it up.',
    },
  ],
}

export default lesson
