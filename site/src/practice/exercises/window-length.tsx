import { useMemo } from 'react'
import { concat, Figure, noise, Spectrogram, stft, toDb, vowel } from '../../ui'
import { silence, SR } from '../../lessons/sound/_shared/audio'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const SHORT_LONG = see('sound/spectrograms', 9, 'Short windows sharpen time and blur pitch')
const WINDOW = see('sound/spectrograms', 2, 'Cut out 25 ms of sound')
const READ = see('sound/spectrograms', 6, 'Each note is a flat line')
const EATS = see('sound/mel-features', 12, 'A model reads 80 numbers every 10 ms')


/** A vowel, two taps 40 ms apart, then another vowel. */
function makeSound() {
  const tap = (seed: number) => noise({ duration: 0.006, amp: 0.9, seed })
  return concat([silence(0.05), vowel({ vowel: 'a', f0: 140, duration: 0.35, amp: 0.7 }), silence(0.08), tap(3), silence(0.034), tap(4), silence(0.08), vowel({ vowel: 'i', f0: 150, duration: 0.35, amp: 0.6 }), silence(0.05)])
}

function Fig({ choice }: FigureProps) {
  const sound = useMemo(makeSound, [])
  const ms = choice === 'speech' ? 25 : choice === 'tiny' ? 4 : 200
  const spec = useMemo(() => {
    const win = Math.round((ms / 1000) * SR)
    const nFft = Math.max(256, 2 ** Math.ceil(Math.log2(win)))
    return toDb(stft(sound, SR, { nFft, winLength: win, hop: Math.max(16, Math.round(win / 4)) }), { topDb: 60 })
  }, [ms, sound])

  const text =
    choice === 'speech'
      ? { good: true, line: 'Two separate taps, and the vowels still show their harmonics as stripes.' }
      : choice === 'tiny'
        ? { good: false, line: 'The taps are sharp, but each vowel is a vertical smear: 4 ms is too short to measure its pitch.' }
        : choice === 'mels'
          ? { good: false, line: 'Same 200 ms window, so the taps still blur. More bands only slice the blur more finely.' }
          : { good: false, line: 'The two taps are one wide blur. A 200 ms window covers both of them at once.' }

  return (
    <>
      <Figure label={`Window ${ms} ms · a vowel, two taps 40 ms apart, a vowel`} caption="Time runs left to right. The taps sit in the middle.">
        <Spectrogram spec={spec} fMax={5000} height={220} valueUnit="dB" label={`Spectrogram with a ${ms} ms window. ${text.line}`} />
      </Figure>
      <Result good={text.good}>{choice ? text.line : `Your features now: ${text.line}`}</Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You wrote your own feature code with 200 ms windows, to get sharp frequency detail. The model now confuses words that differ only in a quick sound, such as the short burst of a “p” or a “t”.</p>
      <p>In the figure, two taps 40 ms apart sit between two vowels.</p>
    </>
  ),
  ask: 'Which window do you use?',
  options: [
    {
      id: 'speech',
      label: '25 ms windows, a new one every 10 ms',
      verdict: 'right',
      why: (
        <p>
          A window this short still holds a few cycles of a voice, so the harmonics show, and it is short enough to keep quick events apart. Whisper and <code>sfs.audio.log_mel</code> both use 25 ms windows every 10 ms.
        </p>
      ),
      see: [SHORT_LONG, EATS],
    },
    {
      id: 'tiny',
      label: '4 ms windows, for the sharpest timing',
      verdict: 'partly',
      why: <p>The taps separate, but a 4 ms window is shorter than one cycle of a low voice. The frequency detail that tells vowels apart turns into a smear. Every window trades time detail for frequency detail.</p>,
      see: [SHORT_LONG],
    },
    {
      id: 'mels',
      label: 'Keep 200 ms and use more mel bands',
      verdict: 'wrong',
      why: <p>Mel bands slice the frequency axis. The blur is along the time axis, and only a shorter window fixes it.</p>,
      see: [READ],
    },
  ],
  Figure: Fig,
  takeaway: <p>A window is one exposure. Long windows give sharp pitch and blurred timing, short windows the opposite. Speech sits at about 25 ms.</p>,
  see: [WINDOW, SHORT_LONG, EATS],
}

export default exercise
