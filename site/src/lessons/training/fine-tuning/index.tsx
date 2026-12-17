import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { FineTuningStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 7.6.
const lesson: Lesson = {
  id: 'm07-l06',
  title: 'Fine-tuning a new language',
  summary: 'Teach a trained model a new language without wiping out the ones it knows. Watch forgetting happen, then three ways to stop it.',
  mystery: 'A model knows three languages. You train it on a fourth. What happens to the first three?',
  cliffhanger: 'You know every piece now. How did the big labs put the pieces together, and why did they choose differently?',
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
    { id: 'old', label: 'Old languages', value: '—', tone: 'violet' },
    { id: 'fresh', label: 'New language', value: '—', tone: 'blue' },
    { id: 'step', label: 'Fine-tuning step', value: 0, tone: 'teal' },
  ],
  legend: [
    { label: 'new language D', tone: 'blue', shape: 'square' },
    { label: 'language C', tone: 'violet', shape: 'square' },
    { label: 'A and B', tone: 'sand', shape: 'square' },
    { label: 'shared encoder', tone: 'teal', shape: 'ring' },
  ],
  Stage: FineTuningStage,
  steps: [
    {
      title: 'Three languages known, one new',
      short: 'Problem',
      kind: 'problem',
      body: (
        <>
          <p>This model knows languages A, B and C well. The blue bar and gauge, D, sit near 33%: with three classes, that is guessing. Can it learn D and keep the other three?</p>
          <p>
            Training it further on D's data is <b>fine-tuning</b>. It starts from trained weights, so it is far cheaper than training from scratch.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Accuracy bars · A, B, C high, D near chance' }],
    },
    {
      title: 'A toy you can train',
      short: 'The toy',
      kind: 'idea',
      body: (
        <>
          <p>A speech model is too big to train in a browser, so we use a toy, not your hello. Each dot is a sound, a point in 2-D. Each language sorts the same dots into 3 classes. Turn the colours off and on.</p>
          <p>
            All four share an <b>encoder</b> of 32 units, with one small output head per language, like a shared Conformer with a separate output layer each.
          </p>
        </>
      ),
      aside: { label: 'Good to know', body: 'Parakeet v3 itself shares one 8 192-piece vocabulary across all its languages.' },
      changed: [
        { op: '+', text: 'Four scatters · the same sounds, sorted 4 ways' },
        { op: '+', text: 'Colour toggle' },
        { op: '-', text: 'Accuracy bars' },
      ],
    },
    {
      title: 'The old languages stay where they were, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: training on D only touches D. A, B and C each have their own head, and those heads never see D's data, so their bars stay where they are.</p>
          <p>Here are the bars before fine-tuning. The next two steps test the belief.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Accuracy bars · back, before fine-tuning' }],
    },
    {
      title: 'Guess what happens to A, B and C',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Next, the toy trains on D's data only, for 300 steps with a high learning rate of 2.</p>
          <p>What happens to A, B and C?</p>
        </>
      ),
      choices: ['They stay where they are', 'They drop a little', 'They slide toward chance'],
    },
    {
      title: 'Fine-tune on D alone',
      short: 'Forgets',
      kind: 'idea',
      body: (
        <>
          <p>The stage trains the toy live. The blue D line climbs fast. The lines for A, B and C slide down, the violet C line among them.</p>
          <p>
            This is <b>catastrophic forgetting</b>: learning the new task damages the old ones. Untouched heads do not mean untouched knowledge.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Accuracy lines · 300 steps, learning rate 2' },
        { op: '~', text: 'Fine-tuning step 0 → 300' },
      ],
    },
    {
      title: 'Why it forgets',
      short: 'Why',
      kind: 'idea',
      body: (
        <>
          <p>Language C's head was not touched: D's data never reaches it. But the shared encoder under it moved to suit D.</p>
          <p>C's head still reads the encoder the old way, so its answers go wrong. Compare the crosses, the test sounds it gets wrong, before and after.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Language C scatter · before and after' },
        { op: '+', text: 'Crosses · wrong answers' },
      ],
    },
    {
      title: 'Check: why C forgets',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'why-forgets',
        question: 'A model fine-tunes on a new language D only. Language C’s output head never changes, yet C gets worse. Why?',
        choices: ['C’s head was overwritten by D', 'The shared encoder under C’s head moved to suit D', 'C’s test data changed'],
        answer: 1,
        explain: 'C’s head still reads the encoder the old way, but the encoder now suits D. That is catastrophic forgetting.',
      },
    },
    {
      title: 'Fix 1: mix in old data',
      short: 'Replay',
      kind: 'idea',
      body: (
        <>
          <p>
            Make half of every batch old data from A, B and C. This is <b>replay</b>. The encoder now has to keep working for all four, and the old lines hold up.
          </p>
          <p>The cost is compute: each step processes twice as much data. Flip Compare to see D alone again.</p>
        </>
      ),
      changed: [{ op: '~', text: 'Old data mixed in 0% → 50%' }],
    },
    {
      title: 'Fix 2: smaller steps',
      short: 'Low rate',
      kind: 'idea',
      body: (
        <>
          <p>Use a learning rate ten times smaller. Each step moves the weights less, so the encoder drifts less from where pretraining left it.</p>
          <p>The cost: the blue D line climbs more slowly, so you need more steps. Flip Compare to check.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Old data mixed in 50% → 0%' },
        { op: '~', text: 'Learning rate 2 → 0.2' },
      ],
    },
    {
      title: 'Fix 3: freeze the encoder',
      short: 'Freeze',
      kind: 'idea',
      body: (
        <p>
          <b>Freeze</b> the encoder: stop updating it. Only D's head learns, so A, B and C cannot change. The cost: D must use features learned for other languages.
        </p>
      ),
      changed: [{ op: '+', text: 'Encoder frozen · learning rate 0.2 → 2' }],
      code: {
        language: 'python',
        source: `# frozen: no gradient, no update
for p in model.encoder.parameters():
    p.requires_grad = False
ps = [p for p in model.parameters()
      if p.requires_grad]
opt = torch.optim.AdamW(ps, lr=1e-4)`,
        highlight: [2, 3],
      },
    },
    {
      title: 'Mix the fixes',
      short: 'Mix',
      kind: 'try',
      body: (
        <>
          <p>Set how much old data to mix in, pick a learning rate, and freeze the encoder or not. Each change retrains the toy from the same start.</p>
          <p>Find a setting where the blue D line climbs and the other three stay close to where they began.</p>
        </>
      ),
      aside: { label: 'So', body: 'Every fix limits forgetting, and each has its own cost: compute, time or flexibility.' },
      changed: [
        { op: '+', text: 'Old-data slider · 0 to 75%' },
        { op: '+', text: 'Learning-rate switch and freeze toggle' },
      ],
    },
    {
      title: 'Check: the three fixes',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'three-fixes',
        question: 'Which three changes stop a model forgetting its old languages while it learns a new one?',
        choices: ['Old data, smaller steps, frozen encoder', 'More epochs, bigger batch, new head', 'New heads, higher rate, longer runs'],
        answer: 0,
        explain: 'Replay costs compute, a low rate costs time, a frozen encoder costs flexibility.',
      },
    },
    {
      title: 'The real version',
      short: 'Parakeet',
      kind: 'case',
      body: (
        <>
          <p>Parakeet v3 knows 25 European languages and no Indian language <Cite to={['models:P1']} />. sfs-indic plans to fine-tune it on Indian languages.</p>
          <p>Indian scripts need new tokens, which means a new head: Parakeet v3's 8 192 pieces include no Devanagari or other Indic script.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Adding languages to a big model is fine-tuning, with the same risk of forgetting.' },
      changed: [{ op: '+', text: 'Parakeet v3 facts · 600M parameters, 25 languages' }],
    },
    {
      title: 'Learn the new, keep the old',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: A, B and C slid down.</li>
          <li>C's crosses multiplied, head untouched.</li>
          <li>Replay, 0.2 and freezing held them up.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
