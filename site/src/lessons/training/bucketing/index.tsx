import type { Lesson } from '../../../engine/types'
import { BucketingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm07-l02',
  title: 'Batching by length',
  summary: 'Put clips of similar length in the same batch, so the GPU spends its time on speech and not on padding.',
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
    { id: 'waste', label: 'Padding', value: 0, unit: '%' },
    { id: 'batches', label: 'Batches', value: 12 },
    { id: 'compute', label: 'Seconds computed', value: 0, unit: 's' },
  ],
  Stage: BucketingStage,
  steps: [
    {
      title: 'Batches are rectangles',
      kind: 'problem',
      body: (
        <>
          <p>
            A GPU trains on several clips at once, a <b>batch</b>. It needs them as one rectangle of numbers, so every clip must be the same length.
          </p>
          <p>
            Shorter clips are filled with zeros up to the longest one. This filler is <b>padding</b>. The model still computes on it.
          </p>
        </>
      ),
      keyIdea: 'Each batch is as long as its longest clip. Everything shorter is padded.',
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
      kind: 'concept',
      body: (
        <>
          <p>Here are 96 clips from 1 to 20 seconds, shuffled into 12 batches of 8. Most clips are short, so one long clip makes a whole batch long.</p>
          <p>Watch the batches fill in and count the padding against the real audio.</p>
        </>
      ),
      keyIdea: 'With random batches, a large share of the compute goes to padding.',
    },
    {
      title: 'Sort or bucket',
      kind: 'try',
      body: (
        <>
          <p>Switch between three ways to make batches. <b>Random</b> shuffles. <b>Sorted</b> lines clips up by length and cuts the line every 8.</p>
          <p>
            <b>Buckets</b> sorts with a little noise, then shuffles the order of the batches. Press <b>New clips</b> to try another set. The readout shows the padding.
          </p>
        </>
      ),
      keyIdea: 'Putting similar lengths together cuts padding from about half to around a tenth.',
    },
    {
      title: 'Why not just sort?',
      kind: 'concept',
      body: (
        <>
          <p>Fully sorted batches always come in the same order: short ones first, long ones last. Training then sees one kind of clip for a long stretch.</p>
          <p>Buckets keep similar lengths together inside each batch, but shuffle which batch comes next. Press <b>Next epoch</b> to compare.</p>
        </>
      ),
      keyIdea: 'Bucketing keeps the saving of sorting and the variety of shuffling.',
    },
    {
      title: 'Size batches by seconds',
      kind: 'try',
      body: (
        <>
          <p>A batch of 8 twenty-second clips is much more work than 8 two-second clips. It can also run out of GPU memory.</p>
          <p>sfs caps each batch by total seconds of audio instead. Drag the slider: short clips pack many to a batch, long clips few.</p>
        </>
      ),
      keyIdea: 'Capping a batch by seconds keeps the work per step about the same.',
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
      kind: 'case',
      body: (
        <>
          <p>The same 96 clips, three ways. All three do the same useful work. Only the padding differs.</p>
          <p>
            <code>sfs.data.padding_fraction</code> computes the same number for any sampler, so you can check your own data in the notebook.
          </p>
        </>
      ),
      keyIdea: 'Padding is compute you pay for and learn nothing from.',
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
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Every batch is padded to its longest clip, and padding costs compute.</li>
            <li>Random batches waste a large share on padding.</li>
            <li>Sorting puts similar lengths together. Buckets add noise and shuffle the batch order.</li>
            <li>Capping batches by seconds keeps each step a similar size.</li>
          </ul>
          <p>Next, measure padding on your own durations in the notebook. Then see what fills GPU memory.</p>
        </>
      ),
      keyIdea: 'Similar lengths together, shuffled order, sized by seconds.',
    },
  ],
}

export default lesson
