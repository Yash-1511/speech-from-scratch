import type { Lesson } from '../../../engine/types'
import { FinetuneStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm09-l03',
  title: 'Fine-tune Parakeet for new languages',
  summary: 'Teach Parakeet v3, which knows 25 European languages, to write 11 Indian languages: grow its tokenizer, copy its weights across, and train without forgetting.',
  minutes: 25,
  level: 'advanced',
  notebook: 'notebooks/m09-l03-finetune-parakeet.ipynb',
  youWillLearn: [
    'Why Parakeet v3 writes Hindi in Latin letters',
    'How to grow a tokenizer without moving the old ids',
    'How to copy trained weights into a bigger output layer',
    'Why the encoder is frozen first and old data is mixed in',
    'Two traps in NeMo, and what the laptop check proved',
  ],
  readouts: [
    { id: 'vocab', label: 'Vocabulary', value: 8192 },
    { id: 'pieces', label: 'Pieces', value: '—' },
    { id: 'unk', label: 'Unknown', value: '—' },
  ],
  Stage: FinetuneStage,
  steps: [
    {
      title: 'It hears Hindi, it cannot write it',
      kind: 'problem',
      body: (
        <>
          <p>
            <b>Parakeet v3</b> (<code>parakeet-tdt-0.6b-v3</code>) is NVIDIA's 600 million parameter recogniser for 25 European languages. Play it a Hindi clip and it writes the sounds in Latin letters.
          </p>
          <p>
            Its ears work. Its alphabet is missing. This lesson builds <b>sfs-indic</b>: Parakeet v3 taught 11 Indian languages, with <code>recipes/parakeet-indic/</code>.
          </p>
        </>
      ),
      keyIdea: 'A model can only write the pieces its tokenizer has.',
    },
    {
      title: 'No Indian-script pieces',
      kind: 'concept',
      body: (
        <>
          <p>
            Parakeet v3 has one <b>SentencePiece</b> tokenizer of 8 192 pieces for all its languages. It has no Devanagari piece, and none in any other Indian script.
          </p>
          <p>
            So Hindi <i>text</i> encodes to <b>&lt;unk&gt;</b>, the unknown token, and fine-tuning has no way to teach the model to write it. Source: <code>docs/research/models.md</code>, checked by scanning every piece.
          </p>
        </>
      ),
      keyIdea: 'Zero Indian-script pieces means every Hindi word in a transcript is unknown.',
    },
    {
      title: 'Three ways to add tokens',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Swap</b> replaces the tokenizer, and the European languages are lost. <b>Aggregate</b> gives each language its own tokenizer, but needs a language tag on every clip.
          </p>
          <p>
            <b>Merge</b> appends the new pieces after the old ones. Ids 0 to 8 191 stay the same, so European text tokenises exactly as before. The recipe merges.
          </p>
        </>
      ),
      keyIdea: 'Append, do not replace. The old ids keep their meaning.',
    },
    {
      title: 'Grow the tokenizer',
      kind: 'try',
      body: (
        <>
          <p>
            <code>extend_tokenizer.py</code> trains a small Hindi tokenizer, then appends each piece that Parakeet lacks. The laptop run added 248 pieces: 8 192 became 8 440.
          </p>
          <p>Pick a sentence and flip the switch. English and German keep the same ids. Hindi loses its unknown tokens.</p>
        </>
      ),
      keyIdea: 'Old text gets the same ids. New text gets new pieces at the end.',
      code: {
        language: 'python',
        source: `merged, added = merge(base, indic)      # extend_tokenizer.py
sp = write_tokenizer_dir(merged, out)
same = all(sp.id_to_piece(i) == base_sp.id_to_piece(i)
           for i in range(8192))                  # True`,
        highlight: [3, 4],
      },
    },
    {
      title: 'Copy the weights across',
      kind: 'concept',
      body: (
        <>
          <p>
            A bigger vocabulary needs a bigger output layer. NeMo's <code>change_vocabulary</code> builds a new, random one. <code>finetune.py</code> then copies every old row back into place.
          </p>
          <p>
            Each new row starts as a copy of <code>&lt;unk&gt;</code>'s row, two points lower. The model learned never to write <code>&lt;unk&gt;</code>, so the new pieces cannot win before training. Compare the first version, zeros plus a bias.
          </p>
        </>
      ),
      keyIdea: 'Start new outputs where they cannot win. Training lifts them.',
      code: {
        language: 'python',
        source: `unk = model.tokenizer.tokenizer.unk_id()
joint[out_w][old_vocab:new_vocab] = old_joint[out_w][unk]
joint[out_b][old_vocab:new_vocab] = old_joint[out_b][unk] - 2.0`,
        highlight: [3],
      },
    },
    {
      title: 'Freeze, then unfreeze',
      kind: 'concept',
      body: (
        <>
          <p>
            For the first 2 000 steps the <b>encoder</b> is <b>frozen</b>: its weights do not change. Only the decoder and joint learn, so the new rows find a place without disturbing what the encoder knows.
          </p>
          <p>Then everything trains. The encoder gets a third of the others' learning rate. Drag the slider through the run.</p>
        </>
      ),
      keyIdea: 'Adapt the encoder gently. Do not overwrite what 660 000 hours taught it.',
    },
    {
      title: 'Mix in the old languages',
      kind: 'try',
      body: (
        <>
          <p>
            Train only on Indian languages and the model starts to <b>forget</b> the European ones. So 15% of each batch is <b>replay</b>: FLEURS speech in Parakeet's 25 languages.
          </p>
          <p>
            Inside the Indian 85%, a <b>temperature</b> of 0.5 flattens the sources, so small ones are seen more often. Move both sliders.
          </p>
        </>
      ),
      keyIdea: 'Keep showing the model what it should not forget.',
      code: {
        language: 'python',
        source: `hours = [11200, 6400, 1684, 130]       # IndicVoices, Shrutilipi, Kathbath, FLEURS
w = [h ** 0.5 for h in hours]          # temperature 0.5
share = [x / sum(w) for x in w]        # 44%, 34%, 17%, 5%`,
        highlight: [2],
      },
    },
    {
      title: 'Two traps in NeMo',
      kind: 'case',
      body: (
        <>
          <p>
            First, NeMo's <b>TDT</b> losses run only on CUDA, NVIDIA's GPU platform. The laptop check needed its own CPU copy of the loss, <code>cpu_tdt_loss.py</code>.
          </p>
          <p>
            Second, <code>change_vocabulary</code> silently rebuilds the loss as plain RNN-T. The duration outputs then get no training signal. <code>finetune.py</code> builds the TDT loss again.
          </p>
        </>
      ),
      keyIdea: 'After you change a model’s vocabulary, check which loss it trains with.',
      code: {
        language: 'python',
        source: `# change_vocabulary rebuilt the loss as plain RNN-T; restore TDT.
model.loss = RNNTLoss(num_classes=num_classes, loss_name="tdt",
                      loss_kwargs=loss_kwargs)`,
      },
    },
    {
      title: 'The laptop check',
      kind: 'case',
      body: (
        <>
          <p>
            Every piece ran on an Apple M4 CPU: install, tokenizer merge, weight surgery, the restored loss, freezing, two learning rates, validation and export. Four steps took 1 087 seconds.
          </p>
          <p>Four steps teach a 0.6 billion parameter model nothing. The check proves the code path, not the model.</p>
        </>
      ),
      keyIdea: 'Run every step once on a laptop before you rent eight A100s.',
      code: {
        language: 'text',
        source: `uv run --project recipes/parakeet-indic python recipes/parakeet-indic/finetune.py \\
    --config recipes/parakeet-indic/finetune.yaml \\
    --config recipes/parakeet-indic/finetune_cpu_smoke.yaml \\
    --check-surgery data/processed/indic/audio/fleurs/en/test/00000000.flac`,
        highlight: [3],
      },
    },
    {
      title: 'Cost, and who to beat',
      kind: 'case',
      body: (
        <>
          <p>A Hindi pilot is estimated at $20 to $70 of Community A100 time, if Hindi is about 2 000 hours of the data; nobody has measured that share yet. The full recipe, 20 000 steps on 8 A100s, is estimated at $53 to $185. Both assume 200 to 700 hours of audio per A100-hour (<code>recipes/parakeet-indic/README.md</code>).</p>
          <p>
            Open models already write Hindi. IndicConformer-600M scores 8.78 WER on the leaderboard's Hindi tab. sfs-indic must report its WER on the same test sets, even if it loses.
          </p>
        </>
      ),
      keyIdea: 'The goal is to learn how languages are added. An honest score is part of the result.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Parakeet v3 has no Indian-script pieces, so it writes Hindi in Latin letters.</li>
            <li>Merge new pieces after the old ones. Old text keeps its ids.</li>
            <li>Copy old rows back. New rows start as a lowered copy of &lt;unk&gt;.</li>
            <li>Freeze the encoder first. Mix in 15% European speech against forgetting.</li>
            <li>Rebuild the TDT loss after the swap. Its kernels need CUDA.</li>
          </ul>
          <p>The notebook merges two real tokenizers on your laptop, checks the ids, and plots the schedule and the mix.</p>
        </>
      ),
      keyIdea: 'Grow the vocabulary, keep the old weights, and protect what the model knew.',
    },
  ],
}

export default lesson
