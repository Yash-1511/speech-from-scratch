import type { Lesson } from '../../../engine/types'
import { BucketingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 7.2.
const lesson: Lesson = {
  id: 'm07-l02',
  title: 'Batching by length',
  summary: 'Put clips of similar length in the same batch, so the GPU spends its time on speech and not on padding.',
  mystery: 'A batch is a rectangle, so short clips get padded to the longest one. How much of the GPU’s work goes into padding?',
  cliffhanger: 'The batches are tight now. Then training stops with “out of memory”. What is filling the GPU?',
  minutes: 11,
  level: 'intermediate',
  notebook: 'notebooks/m07-l02-bucketing.ipynb',
  youWillLearn: [
    'Why every batch is padded to its longest clip',
    'How much compute random batches waste',
    'How sorting and bucketing cut the waste',
    'Why batches are sized by seconds, not by count',
  ],
  readouts: [
    { id: 'waste', label: 'Padding', value: 0, unit: '%', tone: 'orange' },
    { id: 'batches', label: 'Batches', value: 12, tone: 'amber' },
    { id: 'compute', label: 'Seconds computed', value: 0, unit: 's', tone: 'green' },
  ],
  legend: [
    { label: 'real audio', tone: 'blue', shape: 'square' },
    { label: 'padding', tone: 'sand', shape: 'ring' },
    { label: 'clips from the pile', tone: 'violet', shape: 'dot' },
  ],
  Stage: BucketingStage,
  steps: [
    {
      title: 'Batches are rectangles',
      short: 'Batches',
      kind: 'problem',
      body: (
        <>
          <p>This batch holds 8 clips, one row each, one cell per second. A short clip like your hello would be one short row. How many cells are real audio? A GPU needs the batch as one rectangle, so every row must be as long as the longest.</p>
          <p>
            The dashed cells, and the bare sand of the tray, are <b>padding</b>: zeros filling the shorter clips. The model still computes on them.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'One batch · 8 clips' },
        { op: '+', text: 'Blue real audio, dashed padding' },
      ],
      code: {
        language: 'python',
        source: `from sfs.data import collate_batch

batch = collate_batch(items)          # list of dataset items
print(batch["features"].shape)        # [8, longest, 80]
print(batch["feature_mask"].float().mean())   # share of real frames`,
        highlight: [4],
      },
    },
    {
      title: 'Count the waste',
      short: 'Waste',
      kind: 'idea',
      body: (
        <>
          <p>Here are 96 clips from 1 to 20 seconds, shuffled into 12 batches of 8. Most clips are short, so one long clip stretches a whole batch.</p>
          <p>Watch the batches fill in and compare padding computed against real audio. Check the Padding readout.</p>
        </>
      ),
      changed: [
        { op: '~', text: 'Batches 1 → 12' },
        { op: '+', text: 'Totals · real audio, padding computed' },
      ],
    },
    {
      title: 'Guess what sorting saves',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Random batches spend a large share of their compute on padding. Now line all 96 clips up by length and cut the line every 8.</p>
          <p>What happens to the padding?</p>
        </>
      ),
      choices: ['About the same', 'Down by a quarter', 'Down to around a tenth'],
    },
    {
      title: 'Sort the clips',
      short: 'Sort',
      kind: 'try',
      body: (
        <>
          <p>Switch to Sorted: each batch now holds clips of similar length, and the dashed padding almost vanishes, to around a tenth.</p>
          <p>Press New clips for another set. Sorting wins every time.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Batching switch · random, sorted' },
        { op: '+', text: 'New clips button' },
      ],
    },
    {
      title: 'Just sort every clip by length, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: sorting is the whole answer. Padding fell to around a tenth, so sort all the clips by length once and train on them in that order.</p>
          <p>These 12 sorted batches look perfect. The next step watches what order the model sees them in, epoch after epoch.</p>
        </>
      ),
    },
    {
      title: 'Why not just sort?',
      short: 'Shuffle',
      kind: 'try',
      body: (
        <>
          <p>Sorted batches always come in the same order: short first, long last. Training sees one kind of clip for a long stretch, and every epoch is the same.</p>
          <p>
            <b>Buckets</b> sort with a little noise, then shuffle which batch comes next. Press Next epoch and compare the two rows.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'Bucketing keeps the saving of sorting and the variety of shuffling.' },
      changed: [
        { op: '+', text: 'Batch order · sorted row and buckets row' },
        { op: '+', text: 'Next epoch button' },
      ],
    },
    {
      title: 'Check: why not just sort',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'why-not-sort',
        question: 'Sorting clips by length cuts padding to around a tenth. Why does training use buckets instead of one sorted order?',
        choices: ['Sorting is too slow to run', 'A sorted order is the same every epoch: short clips first, long ones last', 'Buckets remove all padding'],
        answer: 1,
        explain: 'Buckets keep similar lengths inside each batch but shuffle the batch order, so every epoch differs.',
      },
    },
    {
      title: 'Size batches by seconds',
      short: 'Seconds',
      kind: 'try',
      body: (
        <>
          <p>8 twenty-second clips are far more work than 8 two-second clips, and can run out of GPU memory.</p>
          <p>sfs caps each batch by total seconds instead. Drag the slider from 60 s: short clips pack many to a batch, long clips few.</p>
        </>
      ),
      aside: { label: 'So', body: 'Capping a batch by seconds keeps the work per step about the same.' },
      changed: [
        { op: '+', text: 'Seconds-per-batch slider · 30 to 160 s' },
        { op: '~', text: 'Clips per batch · 8 → varies' },
      ],
      code: {
        language: 'python',
        source: `from sfs.data import LengthBucketSampler

sampler = LengthBucketSampler(dataset.durations(), batch_seconds=120)
sampler.set_epoch(epoch)              # new bucket edges and order each epoch
for batch_indexes in sampler:
    ...`,
        highlight: [3],
      },
    },
    {
      title: 'The numbers',
      short: 'Numbers',
      kind: 'case',
      body: (
        <>
          <p>The same 96 clips, three ways, in the blue bars. All three do the same useful work. Only the padding differs.</p>
          <p>
            <code>sfs.data.padding_fraction</code> computes the same number for any sampler, so you can check your own data in the notebook.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'Padding is compute you pay for and learn nothing from.' },
      changed: [{ op: '+', text: 'Padding bars · random, sorted, buckets' }],
      code: {
        language: 'python',
        source: `from sfs.data import LengthBucketSampler, padding_fraction

durs = dataset.durations()
buckets = list(LengthBucketSampler(durs, batch_seconds=None, batch_size=8))   # 8 clips, no seconds cap
print(padding_fraction(buckets, durs))   # share of padding, 0 to 1`,
        highlight: [5],
      },
    },
    {
      title: 'Check: seconds, not clips',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'batch-by-seconds',
        question: 'Why does sfs cap each batch by total seconds of audio instead of a fixed number of clips?',
        choices: ['It keeps the work per step about the same', 'It removes all padding', 'It shuffles the batches'],
        answer: 0,
        explain: '8 twenty-second clips are far more work than 8 two-second clips, and can run out of memory. A seconds cap packs many short clips or a few long ones.',
      },
    },
    {
      title: 'Similar lengths, shuffled order',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Random batches were full of dashed padding.</li>
          <li>The myth broke: sorted order never changed.</li>
          <li>Buckets reshuffled every epoch.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
