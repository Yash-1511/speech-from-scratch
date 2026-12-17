import { useMemo } from 'react'
import { Cite, concat, Figure, logMel, Spectrogram, vowel } from '../../ui'
import { hiss, silence, SR } from '../../lessons/sound/_shared/audio'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const EATS = see('sound/mel-features', 12, 'A model reads 80 numbers every 10 ms')
const MEL = see('sound/mel-features', 6, 'The mel scale makes equal steps sound equal')
const MODELS = see('sound/sampling', 10, 'Speech models sample at 16 000 Hz')
const WHISPER_SIZES = see('case-studies/whisper', 6, 'Six sizes')

/** What whisper-large-v3 expects, from docs/research/models.md. */
const EXPECTED = { rate: 16000, win: 25, hop: 10, mels: 128 }

const SETTINGS: Record<string, typeof EXPECTED> = {
  now: { rate: 16000, win: 25, hop: 10, mels: 80 },
  mels128: { rate: 16000, win: 25, hop: 10, mels: 128 },
  rate44: { rate: 44100, win: 25, hop: 10, mels: 80 },
  pad: { rate: 16000, win: 25, hop: 10, mels: 128 },
}

function Fig({ choice }: FigureProps) {
  const sound = useMemo(() => concat([silence(0.05), hiss(0.18, 5, 0.35), vowel({ vowel: 'a', f0: 140, duration: 0.35 }), vowel({ vowel: 'i', f0: 150, duration: 0.3, amp: 0.6 }), silence(0.05)]), [])
  const key = choice ?? 'now'
  const s = SETTINGS[key] ?? SETTINGS.now
  const spec = useMemo(() => {
    if (key === 'pad') {
      const m = logMel(sound, SR, { nMels: 80 })
      const lo = Math.min(...m.data.flatMap(c => Array.from(c)))
      const data = m.data.map(c => {
        const out = new Float32Array(128).fill(lo)
        out.set(c)
        return out
      })
      return { ...m, data, nBins: 128 }
    }
    return logMel(sound, SR, { nMels: s.mels })
  }, [key, s.mels, sound])

  const rows = [
    { name: 'Sample rate', want: '16 000 Hz', have: s.rate === 16000 ? '16 000 Hz' : '44 100 Hz', ok: s.rate === EXPECTED.rate },
    { name: 'Window / hop', want: '25 ms / 10 ms', have: `${s.win} ms / ${s.hop} ms`, ok: true },
    { name: 'Mel bands', want: '128', have: key === 'pad' ? '80 + 48 empty' : String(s.mels), ok: s.mels === EXPECTED.mels && key !== 'pad' },
  ]
  const allOk = rows.every(r => r.ok)

  return (
    <>
      <Figure label={`Your log-mel features · ${key === 'pad' ? '80 bands padded to 128' : `${s.mels} bands`}`} caption={key === 'pad' ? 'The top 48 rows are empty. Row 100 should hold high sounds, and here it holds nothing.' : 'Each row is one mel band, low pitch at the bottom.'}>
        <Spectrogram spec={spec} rows="mel" valueUnit="log" height={200} label={`Log-mel spectrogram with ${spec.nBins} rows.`} />
      </Figure>
      <table className="pr-table">
        <thead>
          <tr>
            <th>Setting</th>
            <th>whisper-large-v3 wants</th>
            <th>You give it</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.name} className={r.ok ? '' : 'is-picked'}>
              <td>{r.name}</td>
              <td className="tabular">{r.want}</td>
              <td className="tabular">
                {r.ok ? '✓' : '✗'} {r.have}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result good={choice ? allOk : false}>{allOk ? 'The features match what the model was trained on.' : 'At least one setting differs from training, so the model reads a picture it has never seen.'}</Result>
      <p className="sx-src">Sources: <Cite bare to={['models:W1', 'models:W3']} /></p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You downloaded Whisper large-v3 and feed it features from your own code: 16 kHz audio, 25 ms windows every 10 ms, 80 mel bands. That recipe is right for the older Whisper models.</p>
      <p>The model refuses the input, or writes text that has nothing to do with the audio.</p>
    </>
  ),
  ask: 'What do you change?',
  options: [
    {
      id: 'mels128',
      label: 'Compute 128 mel bands instead of 80',
      verdict: 'right',
      why: (
        <p>
          Whisper large-v3 and large-v3-turbo were trained on 128 mel bins. Every earlier Whisper uses 80. A model only understands the exact picture it was trained on, so match its feature settings, or use the processor that ships with it.
        </p>
      ),
      see: [EATS, WHISPER_SIZES],
    },
    {
      id: 'pad',
      label: 'Keep 80 bands and pad with 48 empty rows',
      verdict: 'wrong',
      why: <p>The shape now fits, but the meaning does not. With 128 bands each row covers a narrower range of pitch, so row 60 of 80 and row 60 of 128 are different frequencies. The model reads every row at the wrong pitch.</p>,
      see: [MEL],
    },
    {
      id: 'rate44',
      label: 'Use the original 44.1 kHz audio for more detail',
      verdict: 'wrong',
      why: <p>Whisper resamples all audio to 16 kHz. At 44.1 kHz the same 25 ms window holds a different number of samples and the bands land on different frequencies, so you add a second mismatch.</p>,
      see: [MODELS],
    },
  ],
  Figure: Fig,
  takeaway: <p>Features are part of the model. Sample rate, window, hop and the number of mel bands must match training exactly. Whisper large-v3 wants 128 bands, older Whisper models want 80.</p>,
  see: [EATS, MEL],
}

export default exercise
