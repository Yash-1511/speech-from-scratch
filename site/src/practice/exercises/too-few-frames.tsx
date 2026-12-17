import { useState } from 'react'
import { Cite, Controls, Figure, Slider } from '../../ui'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const MANY = see('alignment/alignment-problem', 1, '400 frames, 12 letters, no map')
const DOUBLE = see('alignment/alignment-problem', 9, 'Silence and double letters need a blank')
const ONE_PER_FRAME = see('alignment/ctc', 1, 'Write one symbol for every frame')
const CHARS_PER_S = see('data/filtering', 2, 'Characters per second')
const TOKENS = see('text/tokenizers', 7, 'Compare all three')

/** Illustrative: how many characters one subword piece covers on average. It depends on the tokenizer. */
const CHARS_PER_PIECE = 3
const SECONDS = 2
/** Assume about one in ten characters is a double letter that needs a blank between its copies. */
const REPEAT_SHARE = 0.1

function need(charsPerSecond: number, unit: 'char' | 'bpe') {
  const tokens = Math.round((charsPerSecond * SECONDS) / (unit === 'char' ? 1 : CHARS_PER_PIECE))
  const repeats = unit === 'char' ? Math.round(tokens * REPEAT_SHARE) : 0
  return { tokens, needed: tokens + repeats }
}

function Bar({ label, value, max, tone }: { label: string; value: number; max: number; tone: 'data' | 'accent' }) {
  return (
    <div className="pr-hbar">
      <span>{label}</span>
      <span className="pr-hbar-track">
        <span className={`pr-hbar-fill tone-${tone}`} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      </span>
      <span className="tabular">{value}</span>
    </div>
  )
}

function Fig({ choice }: FigureProps) {
  const [rate, setRate] = useState(16)
  const sub = choice === 'sub4' ? 4 : 8
  const unit = choice === 'bpe' ? 'bpe' : 'char'
  const frames = (SECONDS * 100) / sub
  const n = need(rate, unit)
  const ok = frames >= n.needed
  const dropped = choice === 'filter' && rate > 30
  const zeroed = choice === 'zero' && !ok

  return (
    <>
      <Figure label={`A ${SECONDS} s clip · ${sub}× frame shrinking · ${unit === 'char' ? 'characters' : 'subword pieces'}`} caption="CTC writes at most one symbol per frame, and needs an extra frame for the blank between two equal symbols.">
        <Bar label="Frames the encoder gives" value={frames} max={70} tone="data" />
        <Bar label="Frames the text needs" value={n.needed} max={70} tone={ok ? 'data' : 'accent'} />
      </Figure>
      <Controls>
        <Slider label="Speaking rate" min={4} max={30} value={rate} onChange={setRate} unit="characters / s" hint={<>Granary keeps clips between 4 and 30 characters a second <Cite to={['granary:G1']} />.</>} />
      </Controls>
      <Result good={dropped ? undefined : zeroed ? undefined : ok}>
        {dropped
          ? 'This clip is dropped by the filter. But move the slider to 15: those clips are kept and still fail.'
          : zeroed
            ? 'The loss is set to zero, so training goes on. The model never learns anything from this clip.'
            : ok
              ? `${frames} frames for ${n.needed} symbols. CTC can find a path, so the loss is finite.`
              : `${frames} frames for ${n.needed} symbols. No path fits, so every path has chance 0 and the loss is infinite.`}
      </Result>
      <p className="sx-src">Frames: 100 a second before shrinking. Three characters per piece and one double letter in ten are illustrative.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You train a CTC model whose encoder shrinks 100 frames a second by 8×, so it outputs 12.5 frames a second. The vocabulary is single characters.</p>
      <p>Most batches train fine. A few clips of fast talkers give an infinite loss.</p>
    </>
  ),
  ask: 'What fixes it?',
  options: [
    {
      id: 'bpe',
      label: 'Switch from characters to subword pieces',
      verdict: 'right',
      why: <p>Each piece covers several characters, so the text needs far fewer symbols and fits in the frames again. This is why fast encoders pair with subword vocabularies. Parakeet v3 uses 8× shrinking with an 8 192-piece SentencePiece vocabulary.</p>,
      see: [TOKENS, ONE_PER_FRAME],
    },
    {
      id: 'sub4',
      label: 'Shrink the frames only 4×',
      verdict: 'partly',
      why: <p>Twice the frames fits more text, and character CTC often works at 4×. But the encoder now does twice the work on every clip, and attention costs four times as much. Subword pieces fix the cause without that bill.</p>,
      see: [MANY],
    },
    {
      id: 'filter',
      label: 'Drop clips faster than 30 characters a second',
      verdict: 'partly',
      why: <p>A character-rate filter is a good quality check, and Granary uses 4 to 30. But 12.5 frames a second cannot carry 15 characters a second, so normal fast speech still fails.</p>,
      see: [CHARS_PER_S],
    },
    {
      id: 'zero',
      label: 'Set infinite losses to zero and carry on',
      verdict: 'wrong',
      why: <p>PyTorch’s CTC loss has an option to do this, and it stops the crash. The model still learns nothing from fast speech, which is exactly the audio it is bad at.</p>,
      see: [DOUBLE],
    },
  ],
  Figure: Fig,
  takeaway: <p>CTC needs at least one frame per symbol, plus one for each blank between equal symbols. Fewer frames need bigger symbols.</p>,
  see: [MANY, DOUBLE, ONE_PER_FRAME],
}

export default exercise
