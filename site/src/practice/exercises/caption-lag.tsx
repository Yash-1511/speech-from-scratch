import { Figure, StackBar, Verdicts } from '../../ui'
import { MEASURED } from '../../lessons/ship/streaming/measured'
import { latency, type Setting } from '../../lessons/ship/streaming/model'
import { Result, num } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const CHUNKS = see('ship/streaming', 3, 'Cut the audio into chunks')
const LEFT = see('ship/streaming', 5, 'Remember what you heard')
const DELAY = see('ship/streaming', 8, 'A fixed delay')
const TRADE = see('ship/streaming', 9, 'Trade delay for errors')
const RTFX = see('ship/serving', 4, 'How fast is fast enough?')
const BATCH = see('ship/serving', 3, 'Batch or streaming?')

/** Your setting is longer than any the lesson measured, so it has no measured error rate. */
const YOURS: Setting = { chunk: 4000, lookahead: 1000, left: 1280 }
const COMPUTE_MS = 3

function setting(choice: string | null): Setting {
  if (choice === 'short') return { chunk: 320, lookahead: 160, left: 1280 }
  if (choice === 'noctx') return { chunk: 160, lookahead: 0, left: 0 }
  if (choice === 'nolook') return { ...YOURS, lookahead: 0 }
  return YOURS
}

const measuredRow = (s: Setting) => MEASURED.grid.find(g => g.chunk === s.chunk && g.lookahead === s.lookahead && g.left === s.left) ?? null

function Fig({ choice }: FigureProps) {
  const s = setting(choice)
  const row = measuredRow(s)
  const compute = choice === 'gpu' ? COMPUTE_MS / 4 : (row?.computeMsPerStep ?? COMPUTE_MS)
  const lag = latency(s, compute)
  const before = latency(YOURS, COMPUTE_MS).average
  const errors = row ? `${(row.cer * 100).toFixed(1)}% of letters wrong, ${row.sameAsOffline} of ${MEASURED.utterances} clips exactly as offline` : 'not measured at this size'
  const text =
    choice === 'short'
      ? `About ${num(lag.average)} ms behind the speaker, and the same text as offline on every test clip.`
      : choice === 'noctx'
        ? `Only ${num(lag.average)} ms behind, but about ${Math.round((row?.cer ?? 0) * 100)}% of letters come out wrong.`
        : choice === 'gpu'
          ? `Compute was about ${COMPUTE_MS} ms of the ${num(before)} ms. Even a card four times as fast saves about 2 ms.`
          : choice === 'nolook'
            ? `${num(lag.average)} ms: half a 4-second chunk is still 2 seconds of waiting.`
            : `On average ${num(lag.average)} ms behind: half a chunk, plus the lookahead, plus compute.`
  return (
    <>
      <Figure label={`Delay from a sound to its text · ${s.chunk} ms chunks, ${s.lookahead} ms lookahead, ${s.left} ms left context`} caption="A sound waits, on average, for half its chunk, then for the lookahead, then for the compute.">
        <StackBar
          parts={[
            { id: 'half', label: 'Half a chunk', value: s.chunk / 2, tone: 'ink' },
            { id: 'look', label: 'Lookahead', value: s.lookahead, tone: 'accent' },
            { id: 'compute', label: 'Compute', value: compute, tone: 'data' },
          ]}
          capacity={before}
          capacityLabel="your captions today"
          format={v => `${num(v)} ms`}
          label={`The average delay, part by part. ${text}`}
        />
      </Figure>
      <Verdicts
        items={[
          { label: 'Average delay', text: <span className="tabular">{num(lag.average)} ms</span> },
          { label: 'Errors, 40 test clips', text: errors },
        ]}
      />
      <Result good={choice === 'short' ? true : choice === 'noctx' ? undefined : false}>{text}</Result>
      <p className="sx-src">Measured with sfs.streaming on the tone model, 40 clips, as in the streaming lesson. Latency formula: sfs.streaming.expected_latency_ms.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your live-caption service streams audio in 4-second chunks with 1 second of lookahead and 1.28 seconds of left context. The text is accurate.</p>
      <p>Viewers complain that the captions trail the speaker by about 3 seconds.</p>
    </>
  ),
  ask: 'What brings the captions closer to the speaker?',
  options: [
    {
      id: 'short',
      label: 'Use 320 ms chunks and 160 ms lookahead, and keep the left context',
      verdict: 'right',
      why: (
        <p>
          The delay is about half a chunk plus the lookahead plus compute. Shorter chunks cut the wait, and the left context keeps the accuracy. On the lesson’s 40 test clips, this setting wrote the same text as the offline model every time.
        </p>
      ),
      see: [DELAY, TRADE],
    },
    {
      id: 'noctx',
      label: 'Use 160 ms chunks with no lookahead and no left context',
      verdict: 'partly',
      why: <p>The delay is tiny, but a chunk on its own is too little sound. Without context, about 30% of letters come out wrong.</p>,
      see: [CHUNKS, LEFT],
    },
    {
      id: 'nolook',
      label: 'Drop the lookahead and keep the 4-second chunks',
      verdict: 'wrong',
      why: <p>That saves the 1 second of lookahead. A sound at the start of a 4-second chunk still waits for the rest of it, about 2 seconds on average.</p>,
      see: [DELAY],
    },
    {
      id: 'gpu',
      label: 'Move the service to a faster GPU',
      verdict: 'wrong',
      why: <p>Compute is a few milliseconds per chunk here. The delay comes from waiting for audio, not from the model. A faster card helps only when the server cannot keep up with live speech, an RTFx below 1.</p>,
      see: [RTFX, BATCH],
    },
  ],
  Figure: Fig,
  takeaway: <p>Streaming text runs half a chunk plus the lookahead plus compute behind the speaker. Shrink the chunk, and keep context around it so the errors do not come back.</p>,
  see: [CHUNKS, DELAY, TRADE],
}

export default exercise
