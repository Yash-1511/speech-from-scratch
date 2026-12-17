import { useState } from 'react'
import { Figure, FrameStrip, TokenRow } from '../../ui'
import { BLANK, collapse, mergeRepeats } from '../../lessons/alignment/_shared/ctc'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const RULE = see('alignment/ctc', 4, 'Merge repeats, then drop blanks')
const EDIT = see('alignment/ctc', 6, "Four l's collapse to one")
const BLANK_JOBS = see('alignment/ctc', 7, 'The blank also fills the gaps')
const DOUBLE = see('alignment/alignment-problem', 9, 'Silence and double letters need a blank')
const LM = see('alignment/ctc-decoding', 11, 'A light weight fixes "sad"; a heavy one breaks "cat"')

const START = ['h', 'h', 'e', BLANK, 'l', 'l', BLANK, 'l', 'o', 'o', BLANK, BLANK]
const CYCLE = ['h', 'e', 'l', 'o', BLANK]

/** The bug: drop blanks first, then merge repeats. `l ∅ l` becomes `l l` and then one `l`. */
const buggy = (path: string[]) => mergeRepeats(path.filter(s => s !== BLANK))

/** Without a blank, each gap becomes the letter before it. */
function stretch(path: string[]) {
  let last = path.find(s => s !== BLANK) ?? 'h'
  return path.map(s => (s === BLANK ? last : (last = s)))
}

function Fig({ choice }: FigureProps) {
  const [path, setPath] = useState(START)
  const fixed = choice === 'order'
  const noBlank = choice === 'noblank'
  const frames = noBlank ? stretch(path) : path
  const steps = fixed ? [mergeRepeats(frames), collapse(frames)] : [frames.filter(s => s !== BLANK), buggy(frames)]
  const out = steps[1].join('')
  const lmText = choice === 'lm' && out === 'helo' ? 'hello' : null

  const edit = (i: number) => setPath(p => p.map((s, j) => (j === i ? CYCLE[(CYCLE.indexOf(s) + 1) % CYCLE.length] : s)))

  return (
    <>
      <Figure label="What the model picked for each frame" caption={noBlank ? 'With no blank in the vocabulary, the gaps have to be a letter too.' : 'Click a frame to change its symbol. ∅ is the blank.'}>
        <FrameStrip frames={frames.map(s => ({ label: s, value: s === BLANK ? 0.1 : 0.75 }))} onSelect={noBlank ? undefined : edit} cellWidth={36} label="Per-frame symbols." />
      </Figure>
      <Figure label={fixed ? 'CTC rule · step 1: merge repeats' : 'Your decoder · step 1: drop blanks'}>
        <TokenRow tokens={steps[0].map(s => (s === BLANK ? { text: s, tone: 'blank' as const } : s))} label="After the first step." />
      </Figure>
      <Figure label={fixed ? 'CTC rule · step 2: drop blanks' : 'Your decoder · step 2: merge repeats'}>
        <TokenRow tokens={steps[1].map(s => ({ text: s, tone: out === 'hello' ? ('data' as const) : ('accent' as const) }))} label={`Output: ${out}`} />
      </Figure>
      <Result good={choice ? out === 'hello' : false}>
        {lmText ? `“helo” → the language model rewrites it as “hello”. It will not know how to fix “Anna” or “Lloyd”.` : `Output: “${out}”. ${out === 'hello' ? 'The blank kept the two l’s apart.' : 'The two l’s were merged into one.'}`}
      </Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You wrote your own greedy decoder for a CTC model. It picks the best symbol for each frame, removes the blanks, then merges letters that repeat.</p>
      <p>The model writes “helo” for “hello”, “aple” for “apple” and “boks” for “books”. Every double letter loses one copy.</p>
    </>
  ),
  ask: 'Where is the bug, and what is the fix?',
  options: [
    {
      id: 'order',
      label: 'Merge repeats first, then remove the blanks',
      verdict: 'right',
      why: (
        <p>
          The model already did its job: it put a blank between the two l’s. The blank’s second job is to keep a real double letter apart. Removing blanks first glues <code>l ∅ l</code> into <code>l l</code>, and the merge then eats one. CTC collapses in this order: merge, then drop blanks.
        </p>
      ),
      see: [RULE, BLANK_JOBS],
    },
    {
      id: 'lm',
      label: 'Add a language model to fix the spelling',
      verdict: 'partly',
      why: <p>A language model can turn “helo” back into “hello” because “hello” is common. It cannot fix names and rare words, and it hides a bug that costs you accuracy on every double letter.</p>,
      see: [LM],
    },
    {
      id: 'noblank',
      label: 'Remove the blank from the vocabulary',
      verdict: 'wrong',
      why: <p>Without the blank, every frame must be a letter, including silence and the gap inside “ll”. Then a double letter can never survive the merge, and silence turns into stretched letters.</p>,
      see: [BLANK_JOBS, DOUBLE],
    },
    {
      id: 'train',
      label: 'Train the model for longer',
      verdict: 'wrong',
      why: <p>Look at the frames: the model already writes <code>l ∅ l</code>. The mistake happens after the model, in your decoder, so more training changes nothing.</p>,
      see: [EDIT],
    },
  ],
  Figure: Fig,
  takeaway: <p>CTC collapse is two steps in a fixed order: merge repeats, then drop blanks. The blank between two equal letters is how the model writes a double letter.</p>,
  see: [RULE, EDIT, BLANK_JOBS],
}

export default exercise
