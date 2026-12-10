import type { Lesson } from '../../../engine/types'
import { FineTuningStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm07-l06',
  title: 'Fine-tuning a new language',
  summary: 'Teach a trained model a new language without wiping out the ones it knows. Watch forgetting happen, then three ways to stop it.',
  minutes: 15,
  level: 'advanced',
  notebook: 'notebooks/m07-l06-fine-tuning.ipynb',
  youWillLearn: [
    'What fine-tuning is and why it beats training from scratch',
    'Why a model forgets old languages when it learns a new one',
    'Three fixes: mix in old data, lower the learning rate, freeze the encoder',
    'What each fix costs',
  ],
  readouts: [
    { id: 'old', label: 'Old languages', value: '—' },
    { id: 'fresh', label: 'New language', value: '—' },
    { id: 'step', label: 'Fine-tuning step', value: 0 },
  ],
  Stage: FineTuningStage,
  steps: [
    {
      title: 'Three languages known, one new',
      kind: 'problem',
      body: (
        <>
          <p>A model has learned three languages, A, B and C. Now you want it to learn D as well.</p>
          <p>
            Training it further on D's data is called <b>fine-tuning</b>. It is much cheaper than training from scratch. But will the model still know A, B and C afterwards?
          </p>
        </>
      ),
      keyIdea: 'Fine-tuning starts from a trained model instead of from random weights.',
    },
    {
      title: 'A toy you can train',
      kind: 'concept',
      body: (
        <>
          <p>A real speech model is too big to train in a browser, so this lesson uses a toy. Each dot is a sound, a point in 2-D. Each language sorts the same sounds into its own 3 classes.</p>
          <p>
            The model has a shared <b>encoder</b> of 32 units and one small output head per language, like a shared Conformer with a separate output layer for each language. (Parakeet v3 itself shares one 8 192-piece vocabulary across all its languages.)
          </p>
        </>
      ),
      keyIdea: 'Every language shares the encoder. That sharing is what makes forgetting possible.',
    },
    {
      title: 'Fine-tune on D alone',
      kind: 'concept',
      body: (
        <>
          <p>Train on D's data only, with a high learning rate. This stage trains the toy live, 300 steps.</p>
          <p>
            D climbs fast. A, B and C slide down. This is <b>catastrophic forgetting</b>: learning the new task damages the old ones.
          </p>
        </>
      ),
      keyIdea: 'Training on new data alone pulls the model away from what it knew.',
    },
    {
      title: 'Why it forgets',
      kind: 'concept',
      body: (
        <>
          <p>Language C's head was not touched: D's data never reaches it. But the encoder under it moved to suit D.</p>
          <p>C's head still reads the encoder the old way, so its answers go wrong. The crosses are the test sounds it now gets wrong.</p>
        </>
      ),
      keyIdea: 'Shared weights moved for the new language. The old heads now read them wrongly.',
    },
    {
      title: 'Fix 1: mix in old data',
      kind: 'concept',
      body: (
        <>
          <p>
            Make half of every batch old data from A, B and C. This is called <b>replay</b>. The encoder now has to keep working for all four.
          </p>
          <p>The cost is compute: each step processes twice as much data.</p>
        </>
      ),
      keyIdea: 'Old data in every batch keeps the old languages in the loss.',
    },
    {
      title: 'Fix 2: smaller steps',
      kind: 'concept',
      body: (
        <>
          <p>Use a learning rate ten times smaller. Each step moves the weights less, so the encoder drifts less from where pretraining left it.</p>
          <p>The cost: D learns more slowly, so you need more steps.</p>
        </>
      ),
      keyIdea: 'A lower learning rate trades speed for less forgetting.',
    },
    {
      title: 'Fix 3: freeze the encoder',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Freeze</b> the encoder: stop updating it. Only D's head learns, so A, B and C cannot change at all.
          </p>
          <p>The cost: D has to make do with features learned for other languages. In this toy they happen to be good enough. A truly different language could need new ones.</p>
        </>
      ),
      keyIdea: 'A frozen encoder cannot forget, but it cannot adapt either.',
      code: {
        language: 'python',
        source: `for p in model.encoder.parameters():
    p.requires_grad = False          # frozen: no gradient, no update

optimizer = torch.optim.AdamW(
    (p for p in model.parameters() if p.requires_grad), lr=1e-4)`,
        highlight: [1, 2],
      },
    },
    {
      title: 'Mix the fixes',
      kind: 'try',
      body: (
        <>
          <p>Set how much old data to mix in, pick a learning rate and freeze the encoder or not. Each change retrains the toy from the same starting point.</p>
          <p>Find a setting that learns D and keeps A, B and C close to where they started.</p>
        </>
      ),
      keyIdea: 'Every fix limits forgetting. Each has its own cost.',
    },
    {
      title: 'The real version',
      kind: 'case',
      body: (
        <>
          <p>Parakeet v3 knows 25 European languages and no Indian language (docs/research/models.md). sfs-indic plans to fine-tune it on Indian languages.</p>
          <p>Indian scripts need new tokens, which is a new head: Parakeet v3's 8 192 pieces include no Devanagari or other Indic script (docs/research/models.md).</p>
        </>
      ),
      keyIdea: 'Adding languages to a big model is fine-tuning, with the same risk of forgetting.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Fine-tuning starts from a trained model and is far cheaper than starting over.</li>
            <li>Training on new data alone moves shared weights, so the model forgets.</li>
            <li>Replay, a lower learning rate and a frozen encoder each limit forgetting.</li>
            <li>Each fix has a cost: compute, time or flexibility.</li>
          </ul>
          <p>Next, the notebook fine-tunes the same toy in PyTorch, with sfs-style training code.</p>
        </>
      ),
      keyIdea: 'Learn the new, keep the old: mix data, step gently or freeze what is shared.',
    },
  ],
}

export default lesson
