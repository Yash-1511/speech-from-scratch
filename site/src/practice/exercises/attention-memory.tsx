import { useState } from 'react'
import { Cite, Controls, Figure, Slider } from '../../ui'
import { Result, num } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const COST = see('learning/attention', 12, 'The cost of long audio')
const SHARES = see('learning/attention', 5, 'Scores become shares')
const HEADS = see('learning/attention', 10, 'Many heads at once')
const THIRTY = see('alignment/encoder-decoder', 11, 'Thirty seconds at a time')

const FRAMES_PER_S = 100
/** Each frame attends to this many frames on each side. Illustrative: the real window is a model setting. */
const CONTEXT = 64

function cost(seconds: number, choice: string | null) {
  const sub = choice === 'fast' ? 8 : 4
  const frames = Math.ceil((seconds * FRAMES_PER_S) / sub)
  if (choice === 'chunk') {
    const chunk = Math.ceil((Math.min(seconds, 30) * FRAMES_PER_S) / sub)
    return { frames, perChunk: chunk, scores: chunk * chunk, sub, chunks: Math.ceil(seconds / 30) }
  }
  const per = choice === 'fast' ? Math.min(frames, 2 * CONTEXT + 1) : frames
  const heads = choice === 'heads' ? 2 : 1
  return { frames, perChunk: frames, scores: frames * per * heads, sub, chunks: 1 }
}

/** The grid of scores for one head in one layer, scaled to the 10-second clip that works. */
function Grid({ seconds, choice }: { seconds: number; choice: string | null }) {
  const c = cost(seconds, choice)
  const ref = cost(10, null).scores
  const size = 220
  const n = Math.min(60, c.perChunk)
  const band = choice === 'fast' ? Math.max(1, Math.round((n * (2 * CONTEXT + 1)) / Math.max(c.frames, 1) / 2)) : n
  const cells = []
  const cell = size / n
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (Math.abs(i - j) > band) continue
      cells.push(<rect key={`${i}-${j}`} x={j * cell} y={i * cell} width={cell + 0.2} height={cell + 0.2} className="pr-att-cell" />)
    }
  const ratio = c.scores / ref
  return (
    <div className="pr-att">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Attention grid, ${choice === 'fast' ? 'only a band around the diagonal is filled' : 'every cell filled'}.`}>
        <rect width={size} height={size} className="pr-att-bg" />
        {cells}
      </svg>
      <dl className="pr-att-stats">
        <dt>Frames after {c.sub}× shrinking</dt>
        <dd className="tabular">{num(c.frames)}</dd>
        <dt>Scores per head, per layer{c.chunks > 1 ? ', per 30 s piece' : ''}</dt>
        <dd className="tabular">{num(c.scores)}</dd>
        <dt>Compared with the 10 s clip</dt>
        <dd className={`tabular${ratio > 50 ? ' is-bad' : ''}`}>{ratio < 10 ? ratio.toFixed(1) : num(Math.round(ratio))}×</dd>
      </dl>
    </div>
  )
}

function Fig({ choice }: FigureProps) {
  const [minutes, setMinutes] = useState(60)
  const seconds = minutes * 60
  const c = cost(seconds, choice)
  const ratio = c.scores / cost(10, null).scores
  return (
    <>
      <Figure label={`Attention over ${minutes} min of audio`} caption="One square cell per pair of frames that look at each other. Drawn at a fixed size, so a longer clip means each cell stands for more pairs.">
        <Grid seconds={seconds} choice={choice} />
      </Figure>
      <Controls>
        <Slider label="Recording length" min={1} max={180} value={minutes} onChange={setMinutes} unit="min" />
      </Controls>
      <Result good={choice === 'fast' ? true : choice === 'chunk' ? undefined : false}>
        {choice === 'fast'
          ? `Each frame looks at ${2 * CONTEXT + 1} neighbours, so cost grows in a straight line with length: ${ratio.toFixed(0)}× the 10 s clip, not millions of times.`
          : choice === 'chunk'
            ? `${c.chunks} pieces of 30 s, each as cheap as a short clip. But a word cut in half at a border is heard by neither piece.`
            : choice === 'gpu'
              ? `Twice the memory fits a grid only √2 ≈ 1.4× wider. ${minutes} min still needs ${num(Math.round(ratio))}× the 10 s clip.`
              : choice === 'heads'
                ? `Two heads means two grids: ${num(Math.round(ratio))}× the 10 s clip. Worse.`
                : `${num(Math.round(ratio))}× the scores of a 10 s clip. Ten times the length costs a hundred times the scores.`}
      </Result>
      <p className="sx-src">Frames: 10 ms hop <Cite to={['models:W1']} />. The window of {CONTEXT} frames each side is illustrative.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your Conformer model transcribes 10-second clips without trouble. A customer sends a one-hour meeting recording in one piece, and the GPU runs out of memory.</p>
      <p>Your encoder shrinks the 100 frames a second by 4× and then uses full attention, where every frame scores every other frame.</p>
    </>
  ),
  ask: 'What change lets you read an hour in one go?',
  options: [
    {
      id: 'fast',
      label: 'Shrink the frames 8× and let each frame attend only to nearby frames',
      verdict: 'right',
      why: (
        <p>
          Full attention keeps one score per pair of frames, so cost grows with the square of the length. Limiting each frame to a window of neighbours makes cost grow in a straight line. This is
          FastConformer: 8× downsampling and limited-context attention. Parakeet v3 handles up to 24 minutes with full attention on an A100 80GB, and up to 3 hours with local attention <Cite to={['models:P6', 'models:P1']} />.
        </p>
      ),
      see: [COST],
    },
    {
      id: 'chunk',
      label: 'Cut the recording into 30-second pieces',
      verdict: 'partly',
      why: <p>It works, and Whisper reads audio in 30-second windows. But each piece knows nothing about the others, and a word split at a border needs stitching. It is a workaround, not a fix for the cost.</p>,
      see: [THIRTY],
    },
    {
      id: 'gpu',
      label: 'Rent a GPU with twice the memory',
      verdict: 'wrong',
      why: <p>Cost grows with the square of the length. Twice the memory buys a clip about 1.4× longer, nowhere near an hour.</p>,
      see: [COST, SHARES],
    },
    {
      id: 'heads',
      label: 'Use more attention heads, each looking at less',
      verdict: 'wrong',
      why: <p>Every head computes its own full grid of scores. More heads means more grids, so memory goes up.</p>,
      see: [HEADS],
    },
  ],
  Figure: Fig,
  takeaway: <p>Full attention costs the square of the number of frames. For long audio, shrink the frame rate and limit how far each frame looks.</p>,
  see: [SHARES, HEADS, COST],
}

export default exercise
