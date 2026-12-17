import { useState } from 'react'
import { Cite, Controls, Figure, FrameStrip, Slider, TokenRow, Verdicts } from '../../ui'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const STACK = see('encoders/subsampling', 6, 'Stack the layers')
const FACTOR = see('encoders/subsampling', 8, 'Change the factor')
const SHRINK = see('encoders/subsampling', 11, 'How far can you shrink?')
const REAL = see('encoders/subsampling', 12, 'What real models use')
const KERNEL = see('encoders/subsampling', 2, 'A kernel reads a small patch')
const BLANK = see('alignment/alignment-problem', 9, 'Silence and double letters need a blank')

const PHRASE = 'i see a cat too'
const LETTERS = [...PHRASE].map(c => (c === ' ' ? '␣' : c))
/** Illustrative subword pieces. A real BPE vocabulary splits differently, but always into fewer symbols than letters. */
const PIECES = ['▁i', '▁see', '▁a', '▁cat', '▁too']

/** CTC needs one frame per symbol, plus a blank between two equal symbols in a row. */
const needed = (symbols: string[]) => symbols.length + symbols.filter((s, i) => i > 0 && s === symbols[i - 1]).length

function setting(choice: string | null) {
  if (choice === 'pieces') return { factor: 8, symbols: PIECES, name: '8×, subword pieces' }
  if (choice === 'four') return { factor: 4, symbols: LETTERS, name: '4×, letters' }
  return { factor: 16, symbols: LETTERS, name: '16×, letters' }
}

function Fig({ choice }: FigureProps) {
  const [tenths, setTenths] = useState(10)
  const seconds = tenths / 10
  const s = setting(choice)
  const have = Math.floor((seconds * 100) / s.factor)
  const need = needed(s.symbols)
  const fits = have >= need
  const shown = Math.min(have, 40)
  const text = fits
    ? `${have} frames for ${need} symbols. Every symbol gets a frame${s.symbols === LETTERS && s.symbols.length < need ? ', with blanks between the double letters' : ''}.`
    : `${have} frames for ${need} symbols. ${need - have} must be dropped, and the short words go first.`
  return (
    <>
      <Figure label={`What the model has to write · ${s.name}`}>
        <TokenRow tokens={s.symbols} label={`The symbols CTC must write: ${s.symbols.join(' ')}.`} />
      </Figure>
      <FrameStrip
        frames={Array.from({ length: shown }, (_, i) => ({ label: String(i + 1), value: i < need ? 0.45 : 0.1 }))}
        caption={`${have} encoder frames at ${100 / s.factor} a second`}
        cellWidth={have > 30 ? 16 : 24}
        label={`${have} encoder frames for the phrase.`}
      />
      <Verdicts
        items={[
          { label: 'Frames needed', text: <span className="tabular">{need}</span> },
          { label: 'Frames you have', text: <span className="tabular">{have}</span> },
        ]}
      />
      <Controls>
        <Slider label="Spoken in" min={5} max={20} value={tenths} onChange={setTenths} format={v => `${(v / 10).toFixed(1)} s`} hint="Faster speech leaves fewer frames for the same words." />
      </Controls>
      <Result good={choice === 'pieces' ? fits : choice === 'four' ? (fits ? undefined : false) : false}>{text}</Result>
      <p className="sx-src">The pieces are illustrative. Subsampling factors of real models: <Cite bare to={['models:W1', 'models:P6']} />.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your character CTC model used 4× subsampling. To save compute you added two more stride-2 layers, so it now shrinks 16×.</p>
      <p>Training is much faster. But on quick talkers the transcripts lose short words: “i see a cat too” comes out as “see cat to”.</p>
    </>
  ),
  ask: 'What fixes it?',
  options: [
    {
      id: 'pieces',
      label: 'Subsample 8× and write subword pieces instead of letters',
      verdict: 'right',
      why: (
        <p>
          A piece covers several letters, so the model needs far fewer frames per second of speech. This is what FastConformer does: 8× subsampling with a shared BPE vocabulary. You keep most of the compute saving, and every word has room.
        </p>
      ),
      see: [SHRINK, REAL],
    },
    {
      id: 'four',
      label: 'Go back to 4× and keep the letters',
      verdict: 'partly',
      why: <p>It brings the frames back for normal speech. But it costs 16 times the attention pairs of 16×, and very fast speech can still run out of frames for letters.</p>,
      see: [FACTOR, STACK],
    },
    {
      id: 'kernel',
      label: 'Use bigger 5 × 5 kernels in the subsampling layers',
      verdict: 'wrong',
      why: <p>The kernel size sets how much each output reads. The stride sets how many outputs there are. With the same strides you still get the same few frames.</p>,
      see: [KERNEL],
    },
    {
      id: 'train',
      label: 'Train for longer',
      verdict: 'wrong',
      why: <p>CTC writes at most one symbol per frame and needs a blank between two equal symbols. When the frames are not there, no amount of training adds them.</p>,
      see: [BLANK, SHRINK],
    },
  ],
  Figure: Fig,
  takeaway: <p>Every symbol needs its own frame. Shrink time only as far as the fastest speech allows, and use bigger symbols if you want to shrink further.</p>,
  see: [STACK, SHRINK, REAL],
}

export default exercise
