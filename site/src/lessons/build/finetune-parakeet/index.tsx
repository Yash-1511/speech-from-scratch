import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { FinetuneStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 9.3.
const lesson: Lesson = {
  id: 'm09-l03',
  title: 'Fine-tune Parakeet for new languages',
  summary: 'Teach Parakeet v3, which knows 25 European languages, to write 11 Indian languages: grow its tokenizer, copy its weights across, and train without forgetting.',
  mystery: 'Parakeet v3 has no pieces for Indian scripts. How do you teach it 11 Indian languages without forgetting its 25 European ones?',
  cliffhanger: 'Your model gets one WER, a paper reports another for the same test set. Which number do you trust?',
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
    { id: 'vocab', label: 'Vocabulary', value: 8192, tone: 'blue' },
    { id: 'pieces', label: 'Pieces', value: '—', tone: 'green' },
    { id: 'unk', label: 'Unknown', value: '—', tone: 'orange' },
  ],
  legend: [
    { label: 'orange · speech in, unknown or broken', tone: 'orange' },
    { label: 'pink · encoder, Latin letters', tone: 'pink' },
    { label: 'blue · Devanagari, new pieces', tone: 'blue', shape: 'square' },
  ],
  Stage: FinetuneStage,
  steps: [
    {
      title: 'It hears Hindi, it cannot write it',
      short: 'Script',
      kind: 'problem',
      body: (
        <>
          <p>
            Which script did Parakeet v3 write this Hindi clip in? The top row is the reference, in blue Devanagari. Below, NVIDIA's 600 million parameter model wrote the sounds in pink Latin letters: "Kochi Aruumi Astra Kendra".
          </p>
          <p>
            Its ears work. Its alphabet is missing. Say your hello in Hindi and it comes out the same way. This lesson builds <b>sfs-indic</b>: Parakeet v3 taught 11 Indian languages.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Reference and Parakeet transcript, coloured by script' }],
    },
    {
      title: 'No Indian-script pieces',
      short: 'No pieces',
      kind: 'idea',
      body: (
        <>
          <p>Parakeet v3 has one SentencePiece tokenizer of 8 192 pieces for all its languages, and not one of them is Devanagari or any other Indian script.</p>
          <p>
            So every Hindi word becomes a space marker and one orange <b>&lt;unk&gt;</b>, the unknown token. Fine-tuning cannot teach the model to write text it never sees.
          </p>
        </>
      ),
      aside: { label: 'Good to know', body: <>The course checked by scanning every piece of the released tokenizer <Cite to={['models:P1']} />.</> },
      changed: [
        { op: '-', text: 'Transcripts' },
        { op: '+', text: 'Hindi sentence in Parakeet pieces' },
        { op: '~', text: 'Pieces — → 14 · Unknown — → 7' },
      ],
    },
    {
      title: 'Three ways to add tokens',
      short: 'Options',
      kind: 'try',
      body: (
        <>
          <p>Switch between the three. Swap replaces the tokenizer, and the European languages are lost. Aggregate gives each language its own tokenizer, but needs a language tag on every clip.</p>
          <p>
            <b>Merge</b> appends the new pieces after the old ones. Ids 0 to 8 191 stay the same, so European text tokenises exactly as before. The recipe merges.
          </p>
        </>
      ),
      changed: [
        { op: '-', text: 'Hindi pieces' },
        { op: '+', text: 'Switch · Swap / Aggregate / Merge' },
        { op: '+', text: 'Vocabulary layout for each way' },
      ],
    },
    {
      title: 'Grow the tokenizer',
      short: 'Grow',
      kind: 'try',
      body: (
        <>
          <p>
            <code>extend_tokenizer.py</code> trains a small Hindi tokenizer, then appends each piece Parakeet lacks. The laptop run added 248: 8 192 became 8 440.
          </p>
          <p>Pick a sentence and flip the switch. English and German keep the same ids. Hindi's orange unknowns become blue new pieces at the end of the id strip.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Sentence picker and merge switch' },
        { op: '~', text: 'Vocabulary 8 192 → 8 440' },
        { op: '+', text: 'Id strip · where each piece sits' },
      ],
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
      title: 'Check: where the new pieces go',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'merge-new-ids',
        question: 'Parakeet’s tokenizer has 8 192 pieces, ids 0 to 8 191. A merge adds 248 Hindi pieces. Which ids do they get?',
        choices: ['0 to 247, pushing the old ones up', '8 192 to 8 439', 'Spread among the old ids'],
        answer: 1,
        explain: 'Merge appends the new pieces after the old ones. Ids 0 to 8 191 stay the same, so European text tokenises exactly as before.',
      },
    },
    {
      title: 'New rows can start from zero, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A bigger vocabulary needs a bigger output layer, with 248 new rows (blue in the grid). NeMo's <code>change_vocabulary</code> builds it fresh, and the old rows are copied back.</p>
          <p>A common belief: the new rows can start at zero. Training fills them in, and until then they stay quiet. The next two steps test that.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Tokenizer views' },
        { op: '+', text: 'Output rows · before and after' },
      ],
    },
    {
      title: 'Guess what zero rows would write',
      short: 'Predict',
      kind: 'predict',
      body: <p>If the blue new rows start as zeros plus a bias, what does the model write for an English clip before any training?</p>,
      choices: ['The same English as before', 'A string of new Hindi pieces', 'Nothing at all'],
    },
    {
      title: 'Copy the weights across',
      short: 'Copy',
      kind: 'try',
      body: (
        <>
          <p>With zeros plus a bias, the striped orange bar, a new Hindi piece, beats the right token at every frame: English decodes as a string of Hindi pieces.</p>
          <p>
            So <code>finetune.py</code> starts each new row as a copy of <b>&lt;unk&gt;</b>'s row, two points lower. Switch to that: the model learned never to write &lt;unk&gt;, so the blue bar cannot win before training.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'The scores in the bars are an illustration, not logged values.' },
      changed: [
        { op: '-', text: 'Output rows' },
        { op: '+', text: 'Switch · copy of <unk> / zeros plus a bias' },
        { op: '+', text: 'Scores for one frame of English' },
      ],
      code: {
        language: 'python',
        source: `unk = model.tokenizer.tokenizer.unk_id()
joint[out_w][old_vocab:new_vocab] = old_joint[out_w][unk]
joint[out_b][old_vocab:new_vocab] = old_joint[out_b][unk] - 2.0`,
        highlight: [3],
      },
    },
    {
      title: 'Check: why copy the unknown row',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'copy-unk-row',
        question: 'When Parakeet’s output layer grows, why does finetune.py start each new row as a copy of the <unk> row, two points lower?',
        choices: ['So the new pieces cannot win before training', 'So training runs faster', 'So the tokenizer keeps its old ids'],
        answer: 0,
        explain: 'The model learned never to write <unk>. Zero rows plus a bias let a new Hindi piece win every English frame.',
      },
    },
    {
      title: 'Freeze, then unfreeze',
      short: 'Freeze',
      kind: 'try',
      body: (
        <>
          <p>
            For the first 2 000 steps the encoder is <b>frozen</b>: its weights do not change, and the pink dashed line sits at zero. Only the decoder and joint learn, in blue.
          </p>
          <p>Then everything trains, the encoder at a third of the others' learning rate. Drag the slider through the run.</p>
        </>
      ),
      aside: { label: 'So', body: 'The new rows find a place without disturbing what the encoder learned from 660 000 hours.' },
      changed: [
        { op: '-', text: 'Output rows' },
        { op: '+', text: 'Step slider · 0 to 20 000' },
        { op: '+', text: 'Learning-rate curves · decoder and joint, encoder' },
      ],
    },
    {
      title: 'Mix in the old languages',
      short: 'Replay',
      kind: 'try',
      body: (
        <>
          <p>
            Train only on Indian languages and the model forgets the European ones. So 15% of each batch is <b>replay</b>: FLEURS speech in Parakeet's 25 languages, the last part of the bar.
          </p>
          <p>Inside the Indian 85%, a temperature of 0.5 flattens the sources, so small ones are seen more often. Move both sliders.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Learning-rate curves' },
        { op: '+', text: 'Share bar · four Indian sources and replay' },
        { op: '+', text: 'Replay and temperature sliders' },
      ],
      code: {
        language: 'python',
        source: `hours = [11200, 6400, 1684, 130]       # IndicVoices, Shrutilipi, Kathbath, FLEURS
w = [h ** 0.5 for h in hours]          # temperature 0.5
share = [x / sum(w) for x in w]        # 44%, 34%, 17%, 5%`,
        highlight: [2],
      },
    },
    {
      title: 'The laptop check proves the code, not the model',
      short: 'Laptop',
      kind: 'case',
      body: (
        <>
          <p>Every piece ran on an Apple M4 CPU. Four steps took 1 087 seconds, and Hindi WER stayed at 1.00: four steps teach a 0.6 billion parameter model nothing.</p>
          <p>
            It caught two traps. NeMo's <b>TDT</b> losses run only on CUDA, NVIDIA's GPU platform, so the check used its own CPU copy. And <code>change_vocabulary</code> silently rebuilds the loss as plain RNN-T, so <code>finetune.py</code> builds TDT again.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'After you change a model’s vocabulary, check which loss it trains with. The wrong one reports no error.' },
      changed: [
        { op: '-', text: 'Share bar' },
        { op: '+', text: 'Smoke-run table · two traps' },
      ],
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
      title: 'Cost, and the score to beat',
      short: 'Cost',
      kind: 'case',
      body: (
        <>
          <p>A Hindi pilot is estimated at $20 to $70 of Community A100 time; the full recipe, 20 000 steps on 8 A100s, at $53 to $185. Nobody has timed it on a GPU yet.</p>
          <p>Open models already write Hindi: IndicConformer-600M scores 8.78 WER on the leaderboard's Hindi tab. sfs-indic must report its WER on the same test sets, even if it loses.</p>
        </>
      ),
      aside: {
        label: 'Needs',
        body: <>Both estimates assume 200 to 700 hours of audio per A100-hour, and the pilot assumes Hindi is about 2 000 hours of the data (<code>recipes/parakeet-indic/README.md</code>).</>,
      },
      changed: [
        { op: '-', text: 'Smoke run' },
        { op: '+', text: 'Cost table · Hindi WER bars' },
      ],
    },
    {
      title: 'Grow, copy, protect',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Grow: orange Hindi unknowns became blue pieces past id 8 191.</li>
          <li>The myth broke: zero rows let a Hindi piece win every English frame. A lowered copy of &lt;unk&gt; could not.</li>
          <li>Protect: the pink encoder line sat at zero for 2 000 steps, and 15% of the bar stayed European.</li>
          <li>Loss: rebuild TDT after the swap.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
