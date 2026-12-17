import { useState } from 'react'
import { Cite, Controls, Figure, Segmented, Slider } from '../../ui'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const STREAM = see('alignment/transducer', 9, 'Text while you talk')
const FORGETS = see('alignment/transducer', 1, 'CTC forgets what it wrote')
const THIRTY = see('alignment/encoder-decoder', 11, 'Thirty seconds at a time')
const COMPARED = see('alignment/encoder-decoder', 12, 'Four ways compared')

/** A made-up sentence: each word and the second it ends. */
const WORDS: [string, number][] = [
  ['please', 0.6],
  ['hold', 1.1],
  ['while', 1.6],
  ['I', 1.8],
  ['check', 2.4],
  ['your', 2.8],
  ['order', 3.5],
  ['number', 4.3],
]
const END = 5

/** When each decoder shows a word, in seconds after the word ends. Chunk sizes are from docs/research/leaderboard.md; the rest is illustrative. */
function shownAt(decoder: string, end: number, chunk: number) {
  if (decoder === 'encdec') return END + 0.4
  const ready = Math.ceil(end / chunk) * chunk
  return ready + (decoder === 'ctc' ? 0.05 : 0.08)
}

function Fig({ choice }: FigureProps) {
  const [now, setNow] = useState(2.5)
  const [chunk, setChunk] = useState<'0.08' | '1.12'>('0.08')
  const decoder = choice === 'transducer' ? 'transducer' : choice === 'ctc' ? 'ctc' : choice === 'encdec' ? 'encdec' : null
  const c = Number(chunk)
  const rows = (['transducer', 'ctc', 'encdec'] as const).map(d => ({
    id: d,
    name: d === 'transducer' ? 'Transducer (RNN-T or TDT)' : d === 'ctc' ? 'CTC' : 'Encoder-decoder (Whisper)',
    words: WORDS.filter(([, e]) => shownAt(d, e, c) <= now).map(([w]) => w),
  }))
  const heard = WORDS.filter(([, e]) => e <= now).map(([w]) => w)

  return (
    <>
      <Figure label={`At ${now.toFixed(1)} s · the speaker has said ${heard.length} of ${WORDS.length} words`}>
        <div className="pr-cap">
          <div className="pr-cap-row is-heard">
            <span className="label">Said so far</span>
            <span>{heard.join(' ') || '…'}</span>
          </div>
          {rows.map(r => (
            <div key={r.id} className={`pr-cap-row${decoder === r.id ? ' is-picked' : ''}`}>
              <span className="label">{r.name}</span>
              <span>{r.words.join(' ') || <span className="pr-cap-wait">waiting…</span>}</span>
            </div>
          ))}
        </div>
      </Figure>
      <Controls>
        <Slider label="Time" min={0} max={6} step={0.1} value={now} onChange={setNow} format={v => `${v.toFixed(1)} s`} />
        <Segmented label="Streaming chunk" value={chunk} onChange={setChunk} options={[{ value: '0.08', label: '80 ms' }, { value: '1.12', label: '1.12 s' }]} />
      </Controls>
      <Result good={decoder === 'transducer' ? true : decoder === 'ctc' ? undefined : decoder ? false : undefined}>
        {decoder === 'encdec'
          ? 'Nothing appears until the speaker stops and the window is decoded.'
          : decoder === 'ctc'
            ? 'Words appear on time, but each frame is decided alone, with no memory of what was written.'
            : decoder === 'transducer'
              ? 'Words appear as they are spoken, and each choice knows the words before it.'
              : 'Drag the time. Watch when each decoder shows a word.'}
      </Result>
      <p className="sx-src">
        Larger chunks wait longer but see more: nemotron-3.5-asr-streaming-0.6b goes from 8.13 to 6.81 WER on FLEURS Hindi as chunks grow from 80 ms to 1.12 s <Cite to={['leaderboard:N1']} />. Other timings are illustrative.
      </p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>A support line wants live captions on the agent’s screen while the customer is still talking. Late captions are no use: the agent has to answer.</p>
    </>
  ),
  ask: 'Which kind of decoder do you build on?',
  options: [
    {
      id: 'transducer',
      label: 'A transducer (RNN-T or TDT) on an encoder that only looks back',
      verdict: 'right',
      why: <p>A transducer writes each token as soon as its sound arrives, and its small decoder remembers what it already wrote. With a streaming encoder it gives captions with a fixed short delay. NVIDIA’s streaming Nemotron model is an RNN-T.</p>,
      see: [STREAM],
    },
    {
      id: 'ctc',
      label: 'CTC, because it is the fastest',
      verdict: 'partly',
      why: <p>CTC can also emit as frames arrive. But each frame’s letter is chosen with no knowledge of the text so far, so it leans on a separate language model to read well. It is a fine choice when speed matters more than fluency.</p>,
      see: [FORGETS, COMPARED],
    },
    {
      id: 'encdec',
      label: 'An encoder-decoder like Whisper',
      verdict: 'wrong',
      why: <p>Whisper reads 30-second windows. Its decoder starts writing only after the encoder has heard the whole window, so captions arrive after the speaker is done.</p>,
      see: [THIRTY],
    },
  ],
  Figure: Fig,
  takeaway: <p>Streaming needs a decoder that can write before the audio ends. Transducers do this and remember what they wrote. Encoder-decoders wait for the whole window.</p>,
  see: [FORGETS, STREAM, THIRTY],
}

export default exercise
