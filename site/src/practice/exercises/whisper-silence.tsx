import { useMemo } from 'react'
import { concat, Figure, noise, vowel, Waveform } from '../../ui'
import { silence, SR } from '../../lessons/sound/_shared/audio'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const SILENCE = see('alignment/encoder-decoder', 5, 'Writing over silence')
const BAD = see('data/filtering', 1, 'What bad labels look like')
const MACHINE = see('data/pseudo-labelling', 3, 'The pseudo-labelling machine')
const BEAM = see('alignment/ctc-decoding', 12, 'Double the width, double the work')

interface Segment {
  start: number
  end: number
  speech: boolean
  text: string
}

/** Speech, a long hold, speech, more hold. The text a decoder writes for each part. */
const SEGMENTS: Segment[] = [
  { start: 0, end: 1.2, speech: true, text: 'let me look that up for you' },
  { start: 1.2, end: 3.4, speech: false, text: 'thank you very much' },
  { start: 3.4, end: 4.4, speech: true, text: 'thank you very much for waiting' },
  { start: 4.4, end: 6, speech: false, text: 'thanks for watching' },
]

function Fig({ choice }: FigureProps) {
  const sound = useMemo(() => {
    const talk = (d: number, f0: number) => concat([vowel({ vowel: 'a', f0, duration: d / 2, amp: 0.7 }), vowel({ vowel: 'o', f0: f0 + 10, duration: d / 2, amp: 0.6 })])
    const hold = (d: number, seed: number) => noise({ duration: d, amp: 0.015, seed })
    return concat([talk(1.2, 130), hold(2.2, 3), talk(1, 140), hold(1.6, 4), silence(0.01)])
  }, [])

  const lines = SEGMENTS.map(s => {
    if (choice === 'vad' && !s.speech) return { ...s, out: null, note: 'skipped: no speech' }
    if (choice === 'phrases' && s.text.includes('thank')) return { ...s, out: null, note: s.speech ? 'removed, but it was real speech' : 'removed by the phrase list' }
    if (choice === 'phrases' && s.text.includes('thanks for watching')) return { ...s, out: null, note: 'removed by the phrase list' }
    if (choice === 'louder' && !s.speech) return { ...s, out: s.text, note: 'louder hiss, same invention' }
    return { ...s, out: s.text, note: s.speech ? '' : 'nobody said this' }
  })
  const invented = lines.filter(l => !l.speech && l.out).length
  const lostReal = lines.filter(l => l.speech && !l.out).length

  return (
    <>
      <Figure label="A call recording · speech, a hold, speech, a hold" caption="The flat parts are line hiss while the customer waits.">
        <Waveform samples={sound} sampleRate={SR} height={110} ghosts={SEGMENTS.filter(s => !s.speech).map(s => ({ start: s.start, length: s.end - s.start }))} label="Waveform with two talking parts and two near-silent holds." />
      </Figure>
      <ol className="pr-segs">
        {lines.map((l, i) => (
          <li key={i} className={l.speech ? 'is-speech' : 'is-gap'}>
            <span className="label tabular">
              {l.start.toFixed(1)} to {l.end.toFixed(1)} s · {l.speech ? 'speech' : 'hold'}
            </span>
            <span className={l.out && !l.speech ? 'pr-invented' : l.out ? '' : 'pr-struck'}>{l.out ?? l.text}</span>
            {l.note && <span className="pr-seg-note">{l.note}</span>}
          </li>
        ))}
      </ol>
      <Result good={invented === 0 && lostReal === 0 ? true : invented === 0 ? undefined : false}>
        {invented} invented line{invented === 1 ? '' : 's'}, {lostReal} real line{lostReal === 1 ? '' : 's'} lost.
      </Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You transcribe support calls with an open Whisper model. The calls have long holds where the customer waits in silence.</p>
      <p>The transcripts contain lines such as “thank you very much” and “thanks for watching” where nobody spoke.</p>
    </>
  ),
  ask: 'What do you add to the pipeline?',
  options: [
    {
      id: 'vad',
      label: 'Voice activity detection: send only the parts with speech to the model',
      verdict: 'right',
      why: (
        <p>
          A decoder is a language model. Given nothing to hear, it still writes something likely, a <b>hallucination</b>. Voice activity detection finds the speech first, so the decoder never sees the holds.
          Granary runs Silero VAD before transcribing for the same reason.
        </p>
      ),
      see: [SILENCE, MACHINE],
    },
    {
      id: 'phrases',
      label: 'Delete known hallucination phrases from the output',
      verdict: 'partly',
      why: <p>Granary does filter known phrases when it cleans training labels, where losing a few good clips is cheap. In a product it also deletes real speech: the agent did say “thank you very much”. Use it as a second check, after VAD.</p>,
      see: [BAD],
    },
    {
      id: 'louder',
      label: 'Normalise the volume so quiet parts are easier to hear',
      verdict: 'wrong',
      why: <p>Turning up a hold turns up the hiss. There is still no speech in it, so the decoder still invents text.</p>,
    },
    {
      id: 'beam',
      label: 'Use a wider beam so the decoder considers more options',
      verdict: 'wrong',
      why: <p>A wider beam searches harder for the most likely text. Over silence, a fluent invented sentence is often the most likely text, so it can make things worse.</p>,
      see: [BEAM],
    },
  ],
  Figure: Fig,
  takeaway: <p>Encoder-decoders write fluent text even when there is nothing to hear. Cut out non-speech before decoding, and treat phrase lists as a backup.</p>,
  see: [SILENCE, BAD],
}

export default exercise
