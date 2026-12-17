import { useState } from 'react'
import { Bars, Cite, Controls, Figure, Slider } from '../../ui'
import { Result, num } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const AN_HOUR = see('encoders/fastconformer', 1, 'An hour of audio')
const LIMITED = see('encoders/fastconformer', 3, 'Score only a band of neighbours')
const LINE = see('encoders/fastconformer', 7, 'Limited context grows in a straight line')
const NVIDIA = see('encoders/fastconformer', 12, 'What NVIDIA reports')
const SHRINK = see('encoders/subsampling', 11, 'How far can you shrink?')
const NEAR = see('encoders/conformer', 1, 'Attention has no sense of near')

/** The fastconformer lesson's arithmetic: one layer's attention scores, 8 heads, 2 bytes each (bf16). */
const HEADS = 8
const BYTES = 2
/** docs/research/models.md: the longest audio Parakeet v3 handles with full attention on an A100 80GB. */
const FULL_LIMIT_S = 24 * 60
/** Frames each side for limited context, the lesson's default slider value. */
const CONTEXT = 128

const frames = (seconds: number, factor: number) => Math.ceil((seconds * 100) / factor)
const scoreGb = (n: number, context: number | null) => (n * (context === null ? n : Math.min(n, 2 * context + 1)) * HEADS * BYTES) / 1e9

function setting(choice: string | null) {
  if (choice === 'local') return { factor: 8, context: CONTEXT, name: '8×, limited context' }
  if (choice === 'sixteen') return { factor: 16, context: null, name: '16×, full attention' }
  return { factor: 8, context: null, name: '8×, full attention' }
}

const gbText = (gb: number) => (gb >= 10 ? `${num(Math.round(gb))} GB` : gb >= 1 ? `${gb.toFixed(1)} GB` : `${Math.round(gb * 1000)} MB`)

function Fig({ choice }: FigureProps) {
  const [minutes, setMinutes] = useState(60)
  const seconds = minutes * 60
  const yours = setting(null)
  const picked = setting(choice)
  const gb = (s: ReturnType<typeof setting>) => scoreGb(frames(seconds, s.factor), s.context)
  const limit = scoreGb(frames(FULL_LIMIT_S, 8), null)
  const items = [
    { key: 'limit', label: '24 min', note: '8×, full: Parakeet v3’s limit', value: limit, tone: 'mute' as const },
    { key: 'yours', label: `Your ${minutes} min`, note: yours.name, value: gb(yours), tone: gb(yours) > limit ? ('error' as const) : ('ink' as const) },
    ...(choice === 'local' || choice === 'sixteen' ? [{ key: 'pick', label: 'Your pick', note: picked.name, value: gb(picked), tone: gb(picked) > limit ? ('error' as const) : ('accent' as const) }] : []),
  ]
  const g = gb(picked)
  const text =
    choice === 'local'
      ? `Each frame scores ${2 * CONTEXT + 1} neighbours, so ${minutes} min needs ${gbText(g)} per layer. Twice the audio now costs twice as much, not four times.`
      : choice === 'sixteen'
        ? `A quarter of the scores, ${gbText(g)} per layer. Still more than 24 minutes at 8×, and the encoder now reads only 6.25 frames a second.`
        : choice === 'short' || choice === 'conv'
          ? `Nothing changed for the hour: still ${gbText(gb(yours))} of scores in one layer.`
          : `${num(frames(seconds, 8))} frames after 8× shrinking: ${gbText(gb(yours))} of scores in one layer, ${(gb(yours) / limit).toFixed(1)}× what 24 minutes needs.`
  return (
    <>
      <Figure label={`Attention scores for one layer · ${minutes} min of audio`} caption="The grey bar is 24 minutes, the longest NVIDIA reports for Parakeet v3 with full attention on an A100 80GB. Only the scores are counted: 8 heads, 2 bytes each.">
        <Bars scale="log" min={0.01} max={10000} labelWidth={160} format={gbText} items={items} label={`Score memory per layer. ${text}`} />
      </Figure>
      <Controls>
        <Slider label="Recording length" min={1} max={180} value={minutes} onChange={setMinutes} unit="min" />
      </Controls>
      <Result good={choice === 'local' ? true : choice === 'sixteen' ? undefined : false}>{text}</Result>
      <p className="sx-src">Arithmetic from the FastConformer lesson. 24 min and 3 h for Parakeet v3: <Cite bare to={['models:P1']} />.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You already did the obvious thing. Your encoder is a FastConformer: it shrinks the audio 8× to 12.5 frames a second, then uses full attention.</p>
      <p>A one-hour lecture still runs out of memory on an A100 80GB.</p>
    </>
  ),
  ask: 'What lets the hour fit in one pass?',
  options: [
    {
      id: 'local',
      label: 'Switch to limited-context attention',
      verdict: 'right',
      why: (
        <p>
          Each frame scores a fixed window of neighbours, so the cost grows in a straight line with the length. Stacked layers still connect distant frames. NVIDIA reports Parakeet v3 handles up to 24 minutes with full attention and up to 3 hours with
          local attention on an A100 80GB <Cite to={['models:P1']} />.
        </p>
      ),
      see: [LIMITED, NVIDIA],
    },
    {
      id: 'sixteen',
      label: 'Shrink the frames 16× instead of 8×',
      verdict: 'partly',
      why: <p>Half the frames gives a quarter of the scores. But an hour at 16× still has more frames than 24 minutes at 8×, and the cost is still the square of the length. At 6.25 frames a second, fast speech also runs out of frames for its letters.</p>,
      see: [AN_HOUR, SHRINK],
    },
    {
      id: 'short',
      label: 'Train on shorter clips',
      verdict: 'wrong',
      why: <p>Training clip length does not change what the model does at run time. Reading the hour in one pass still builds a grid of scores for every pair of its frames.</p>,
      see: [LINE],
    },
    {
      id: 'conv',
      label: 'Add a convolution module so each frame sees its neighbours',
      verdict: 'wrong',
      why: <p>The Conformer already has one in every block. It adds local detail next to attention. It does not replace the full grid of scores.</p>,
      see: [NEAR],
    },
  ],
  Figure: Fig,
  takeaway: <p>Subsampling makes the square smaller. Limited context removes the square. For hours of audio you need the second one.</p>,
  see: [AN_HOUR, LIMITED, NVIDIA],
}

export default exercise
