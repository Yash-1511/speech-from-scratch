import type { Lesson } from '../../../engine/types'
import { BuildTinyStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 9.1.
const lesson: Lesson = {
  id: 'm09-l01',
  title: 'Build sfs-tiny',
  summary: 'Join the manifest, features, Conformer, CTC loss and checkpoint into one training run, and prove it can learn on a laptop first.',
  mystery: 'You have a manifest, features, a Conformer, CTC and a checkpoint. Join them and press go. How do you know it learns before you pay for a GPU?',
  cliffhanger: 'It learns 40 clips on a laptop. The real run needs a GPU. How do you rent one without losing your work?',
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
    { id: 'step', label: 'Step', value: '—', tone: 'blue' },
    { id: 'loss', label: 'Train loss', value: '—', tone: 'orange' },
    { id: 'cer', label: 'CER', value: '—', tone: 'green' },
  ],
  legend: [
    { label: 'pink · text from the manifest', tone: 'pink', shape: 'square' },
    { label: 'blue · sound and features', tone: 'blue' },
    { label: 'orange · the loss', tone: 'orange' },
    { label: 'green · saved weights', tone: 'green' },
  ],
  Stage: BuildTinyStage,
  steps: [
    {
      title: 'Five parts, one run',
      short: 'Parts',
      kind: 'problem',
      body: (
        <>
          <p>Can 4.66 million numbers learn English from 100 hours of speech? The five objects in the figure are parts you built on their own: manifest, features, model, loss, checkpoint. None has heard real speech yet.</p>
          <p>
            This lesson joins them into <b>sfs-tiny</b>, a Conformer-CTC model. Every line of it is in the <code>sfs</code> package. One day your hello goes through it.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Pipeline · 5 stations' }],
      code: {
        language: 'text',
        source: `uv run sfs-train --config recipes/tiny-ctc/config.yaml`,
      },
    },
    {
      title: 'A manifest line becomes 100 × 80 numbers a second',
      short: 'Data',
      kind: 'try',
      body: (
        <>
          <p>
            Switch between the first two stations. A <b>manifest</b> is a text file with one JSON line per clip: the pink field is how long it lasts, the blue field is what was said. The loop reads it, never folders.
          </p>
          <p>Features turns each clip into log-mel columns, as in module 1: 80 numbers every 10 ms. The model never sees the waveform.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'Each band is normalised per clip to mean 0 and variance 1, so loud and quiet speakers look alike to the model.' },
      changed: [
        { op: '~', text: 'Active station → Manifest or Features' },
        { op: '+', text: 'Switch · manifest line / log-mel picture' },
      ],
      code: {
        language: 'python',
        source: `from sfs.data import read_manifest
from sfs.audio import FeatureConfig, load_audio, wave_to_features

entries = read_manifest("data/processed/librispeech/dev-clean.jsonl",
                        max_duration=17.0, min_duration=0.5)
cfg = FeatureConfig(n_mels=80, win_length=400, hop_length=160)
wave, sr = load_audio(entries[0]["audio_filepath"], sample_rate=16000)
feats = wave_to_features(wave, cfg)      # (frames, 80), normalised`,
        highlight: [4, 8],
      },
    },
    {
      title: 'Count the weights, then the file',
      short: 'Model',
      kind: 'try',
      body: (
        <>
          <p>The bar splits the 4 661 165 parameters. Subsampling (pink) squeezes four frames into one, so the model works on 40 ms steps. Eight Conformer blocks (blue) hold 87%.</p>
          <p>
            Switch to File. Every 1 000 steps the loop saves a <b>checkpoint</b> of about 56 MB: the weights plus two optimiser buffers of the same size.
          </p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: "The full alphabet is 30 symbols: blank, <unk>, 26 letters, space and apostrophe. The 40 clips here never use a 'j', so this run has 29.",
      },
      changed: [
        { op: '~', text: 'Active station → Model or Checkpoint' },
        { op: '+', text: 'Switch · parameter bar / checkpoint file bar' },
      ],
      code: {
        language: 'python',
        source: `from sfs.models import build_ctc_model, count_parameters

model = build_ctc_model(vocab_size=30, n_mels=80, size="tiny")
print(count_parameters(model))           # 4661310 (29 symbols: 4661165)`,
        highlight: [3],
      },
    },
    {
      title: 'CTC turns frames into letters',
      short: 'CTC',
      kind: 'try',
      body: (
        <>
          <p>
            Each cell is one 40 ms frame and the symbol the model chose for it. ∅ is the blank. Merge repeats, drop blanks, and the blue line spells the clip. The <b>CTC loss</b> from module 4 scores every way the frames can spell it.
          </p>
          <p>Switch to Untrained: the text turns orange and repeats the same two letters.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Active station → CTC' },
        { op: '+', text: 'Frame strip · best symbol per 40 ms' },
        { op: '+', text: 'Weights switch · after 600 steps / untrained' },
      ],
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
      title: 'Press go on the full run, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: the parts are built, so start the real run. 40 000 steps over all 100 hours, an estimated 4 to 18 hours on one RTX 4090. If something is wrong, you will see it in the morning.</p>
          <p>The next step tests that plan on a laptop first.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>The estimate assumes 500 to 2 000 audio-hours per GPU-hour, the course’s own assumption. Nobody has timed it yet.</> },
      changed: [
        { op: '-', text: 'Pipeline' },
        { op: '+', text: 'Arithmetic for the full run · 8 889 audio-hours' },
      ],
    },
    {
      title: 'Overfit 40 clips first',
      short: 'Overfit',
      kind: 'case',
      body: (
        <>
          <p>
            A bug in any of the five parts would waste the whole night. <code>overfit.yaml</code> trains on 40 clips and tests on the same 40. If it cannot memorise those, it cannot learn anything.
          </p>
          <p>On an Apple M4 the blue loss fell from 3.74 to 0.0001 in 600 steps. The whole run took 340 seconds.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'A loss near zero here does not mean a good model. Memorising 40 clips proves the code works and says nothing about new speech.' },
      changed: [
        { op: '-', text: 'Arithmetic' },
        { op: '+', text: 'Loss curve, log scale · 600 steps' },
        { op: '~', text: 'Step — → 600 · Loss — → 0.0001 · CER — → 0.0%' },
      ],
      code: {
        language: 'text',
        source: `uv run python data/scripts/librispeech.py --subsets dev-clean --max-utterances 40
uv run sfs-train --config recipes/tiny-ctc/overfit.yaml`,
      },
    },
    {
      title: 'Check: why overfit first',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'why-overfit-first',
        question: 'Before renting a GPU, you train sfs-tiny on 40 clips and test it on the same 40. What does that tell you?',
        choices: ['That the code can learn at all', 'That the model is good on new speech', 'How long the real run will take'],
        answer: 0,
        explain: 'A model that cannot memorise 40 clips has a bug. Memorising them says nothing about new speech.',
      },
    },
    {
      title: 'Guess the mistakes at step 100',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>At step 100 the character error rate is 29%, and the transcripts are hidden.</p>
          <p>What do the wrong words look like at this point?</p>
        </>
      ),
      choices: ['Right sounds, wrong spelling', 'Random letters', 'Whole words missing'],
      changed: [
        { op: '~', text: 'Step 600 → 100 · CER 0.0% → 29.1%' },
        { op: '+', text: 'Marker at step 100' },
      ],
    },
    {
      title: 'It learns sounds before spelling',
      short: 'Watch it',
      kind: 'try',
      body: (
        <>
          <p>At step 100 the words sound right but are spelled wrong: "the han s talk abnuin it". Bold words marked in orange differ from the reference.</p>
          <p>Drag the slider on. By step 200 one letter is off. From step 300 every word is right. Now the real run is worth paying for.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Step slider · 0 to 600' },
        { op: '+', text: 'Reference and model transcripts' },
      ],
    },
    {
      title: 'Check: where the parameters sit',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'tiny-parameters',
        question: 'sfs-tiny has about 4.66 million parameters. Where do most of them sit?',
        choices: ['In the subsampling layers', 'In the eight Conformer blocks', 'In the output layer'],
        answer: 1,
        explain: 'The eight Conformer blocks hold 87%. Subsampling and the output layer were thin slices of the bar.',
      },
    },
    {
      title: 'Prove it learns, then scale it up',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Data: a manifest line became 100 columns of 80 numbers a second.</li>
          <li>Model: the long blue bar, eight Conformer blocks, held most of the 4.66 million parameters.</li>
          <li>The myth broke: 340 seconds on 40 clips proved the code learns before any GPU bill.</li>
          <li>At step 100 the words sounded right but were misspelled.</li>
          <li>Real run: 8 889 audio-hours needs a rented GPU.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
