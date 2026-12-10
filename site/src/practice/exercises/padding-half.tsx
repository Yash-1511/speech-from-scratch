import { useMemo, useState } from 'react'
import { Bars, CellGrid, Controls, Figure, Segmented, Stat, StatRow } from '../../ui'
import { clipPool, makeBatches, paddingFraction, type Strategy } from '../../lessons/training/_shared/batching'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const RECT = see('training/bucketing', 1, 'Batches are rectangles')
const WASTE = see('training/bucketing', 2, 'Count the waste')
const SORT = see('training/bucketing', 3, 'Sort or bucket')
const WHY_NOT = see('training/bucketing', 4, 'Why not just sort?')
const NUMBERS = see('training/bucketing', 6, 'The numbers')
const GAPS = see('data/forced-alignment', 6, 'Cut at the gaps')

/** The bucketing lesson's helpers on 96 clips of 1 to 20 s, skewed short like a real corpus. */
const CLIPS = clipPool(96, 2)
const SHOWN = 6

function setting(choice: string | null): { strategy: Strategy; size: number; name: string } {
  if (choice === 'bucket') return { strategy: 'bucket', size: 8, name: 'buckets of 8' }
  if (choice === 'sort') return { strategy: 'sorted', size: 8, name: 'sorted, 8 per batch' }
  if (choice === 'smaller') return { strategy: 'random', size: 4, name: 'random, 4 per batch' }
  return { strategy: 'random', size: 8, name: 'random, 8 per batch' }
}

/** One row per clip, one cell per second: real audio, then padding up to the longest clip in its batch. */
function batchCells(batches: number[][], durations: number[]) {
  const rows: { tone: 'accent' | 'pad' | 'empty' }[][] = []
  for (const b of batches) {
    const longest = Math.ceil(Math.max(...b.map(i => durations[i])))
    for (const i of b) rows.push(Array.from({ length: 20 }, (_, s) => ({ tone: s < Math.ceil(durations[i]) ? 'accent' : s < longest ? 'pad' : 'empty' })))
  }
  return rows
}

function Fig({ choice }: FigureProps) {
  const [epoch, setEpoch] = useState('1')
  const s = setting(choice)
  const all = useMemo(() => (['random', 'sorted', 'bucket'] as Strategy[]).map(st => ({ st, pad: paddingFraction(makeBatches(CLIPS, st, { size: 8 }), CLIPS) })), [])
  const batches = useMemo(() => makeBatches(CLIPS, s.strategy, { size: s.size, epoch: Number(epoch) - 1 }), [s.strategy, s.size, epoch])
  const pad = paddingFraction(batches, CLIPS)
  const firstLong = Math.max(...batches[0].map(i => CLIPS[i]))
  const text =
    choice === 'sort'
      ? `${Math.round(pad * 100)}% padding. But every epoch starts with batches of ${Math.max(...makeBatches(CLIPS, 'sorted', { size: 8 })[0].map(i => CLIPS[i]))} s clips and ends with the longest.`
      : choice === 'bucket'
        ? `${Math.round(pad * 100)}% padding, and the order of the batches changes every epoch. This one opens with clips up to ${firstLong} s.`
        : `${Math.round(pad * 100)}% of every batch is padding: compute spent on zeros.`
  return (
    <>
      <Figure label={`The first ${SHOWN} batches · ${s.name}`} caption="One row per clip, one cell per second. Solid cells are speech, dotted cells are padding up to the longest clip in the batch.">
        <CellGrid cells={batchCells(batches.slice(0, SHOWN), CLIPS)} cellW={12} cellH={6} label={`The first batches as padded rectangles. ${text}`} />
      </Figure>
      <StatRow>
        <Stat value={`${Math.round(pad * 100)}%`} label="of the batch cells are padding" tone={pad > 0.3 ? 'accent' : 'data'} />
        <Stat value={batches.length} label="batches per epoch" />
      </StatRow>
      <Bars
        max={0.6}
        labelWidth={140}
        format={v => `${Math.round(v * 100)}%`}
        selected={s.size === 8 ? s.strategy : undefined}
        items={all.map(a => ({ key: a.st, label: a.st === 'bucket' ? 'Buckets' : a.st === 'sorted' ? 'Sorted' : 'Random', note: '8 per batch', value: a.pad, tone: a.st === s.strategy && s.size === 8 ? 'accent' : 'mute' }))}
        label="Padding for each way of making batches of 8."
      />
      <Controls>
        <Segmented label="Epoch" value={epoch} onChange={setEpoch} options={[{ value: '1', label: '1' }, { value: '2', label: '2' }]} />
      </Controls>
      <Result good={choice === 'bucket' ? true : choice === 'sort' ? undefined : false}>{text}</Result>
      <p className="sx-src">Same batching code as the bucketing lesson and sfs.data.LengthBucketSampler.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your training set has clips from 1 to 20 seconds, mostly short. The loader shuffles them and cuts a batch every 8 clips.</p>
      <p>You measure the batches with <code>padding_fraction</code>: about half of every batch is padding.</p>
    </>
  ),
  ask: 'How should you make the batches?',
  options: [
    {
      id: 'bucket',
      label: 'Bucket by length: sort with a little noise, then shuffle the order of the batches',
      verdict: 'right',
      why: <p>Clips of similar length share a batch, so the padding drops to about a tenth. Shuffling which batch comes next keeps the variety that training needs. This is what sfs.data.LengthBucketSampler does.</p>,
      see: [SORT, NUMBERS],
    },
    {
      id: 'sort',
      label: 'Sort all clips by length, then cut every 8',
      verdict: 'partly',
      why: <p>The padding is lowest of all. But the batches come in the same order every epoch, short ones first and long ones last. The model sees one kind of clip for a long stretch.</p>,
      see: [WHY_NOT],
    },
    {
      id: 'smaller',
      label: 'Use batches of 4 instead of 8',
      verdict: 'wrong',
      why: <p>One long clip still stretches its whole batch. Smaller random batches waste a little less, and you also lose the speed of a full GPU.</p>,
      see: [RECT, WASTE],
    },
    {
      id: 'trim',
      label: 'Cut every clip down to 5 seconds',
      verdict: 'wrong',
      why: <p>The transcript describes the whole clip. Cut the audio and the text no longer matches it. Clips are cut only at the gaps between words, with their own transcript.</p>,
      see: [GAPS],
    },
  ],
  Figure: Fig,
  takeaway: <p>Padding is compute you pay for and learn nothing from. Put similar lengths together, and shuffle the order of the batches.</p>,
  see: [RECT, SORT, WHY_NOT],
}

export default exercise
