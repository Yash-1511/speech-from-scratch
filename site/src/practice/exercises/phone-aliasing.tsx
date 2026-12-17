import { useMemo } from 'react'
import { chirp, concat, Figure, Spectrogram, stft, toDb } from '../../ui'
import { hiss, reconstruct, silence, SR } from '../../lessons/sound/_shared/audio'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const ALIASING = see('sound/sampling', 7, 'A filter stops the whistle from folding')
const NYQUIST = see('sound/sampling', 5, 'Half the sample rate is the limit')
const BITS = see('sound/sampling', 8, 'Each sample is rounded to a level')
const MODELS = see('sound/sampling', 10, 'Speech models sample at 16 000 Hz')

/** A windowed-sinc low-pass filter, the step a good resampler does first. */
function lowPass(x: Float32Array, cutoff: number, fs: number, taps = 101) {
  const h = new Float32Array(taps)
  const m = (taps - 1) / 2
  const fc = cutoff / fs
  let sum = 0
  for (let i = 0; i < taps; i++) {
    const n = i - m
    const sinc = n === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * n) / (Math.PI * n)
    h[i] = sinc * (0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (taps - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (taps - 1)))
    sum += h[i]
  }
  const y = new Float32Array(x.length)
  for (let i = 0; i < x.length; i++) {
    let s = 0
    for (let k = 0; k < taps; k++) {
      const j = i - k + m
      if (j >= 0 && j < x.length) s += x[j] * h[k]
    }
    y[i] = s / sum
  }
  return y
}

const everySecond = (x: Float32Array) => x.filter((_, i) => i % 2 === 0)

type Shown = { samples: Float32Array; rate: number; label: string; caption: string; good?: boolean; result: string }

function Fig({ choice }: FigureProps) {
  const source = useMemo(() => concat([chirp({ f0: 100, f1: 7500, duration: 1.4, method: 'linear', amp: 0.6 }), silence(0.1), hiss(0.5, 5, 0.5), silence(0.1)]), [])
  const shown: Shown = useMemo(() => {
    const naive = everySecond(source)
    if (choice === 'filter')
      return { samples: everySecond(lowPass(source, 3800, SR)), rate: 8000, label: 'Low-pass, then every second sample · 8 kHz', caption: 'The whistle stops at 4 kHz. The hiss keeps only its lower half. Nothing folds back.', good: true, result: 'Clean 8 kHz audio. What is missing is gone, and nothing fake was added.' }
    if (choice === 'upsample')
      return { samples: reconstruct(naive, 8000, SR), rate: SR, label: 'Every second sample, then resampled back to 16 kHz', caption: 'The folded line is still there. The top half is empty: resampling cannot bring lost frequencies back.', good: false, result: 'Still whistles. Upsampling only adds samples between the ones you have.' }
    if (choice === 'bits')
      return { samples: naive, rate: 8000, label: 'Every second sample, stored in 24 bits · 8 kHz', caption: 'Bit depth sets how finely each sample is rounded. It does not change which frequencies fold.', good: false, result: 'Same whistles, stored more precisely.' }
    if (choice === 'keep16')
      return { samples: source, rate: SR, label: 'The original clips, still 16 kHz', caption: 'No whistles, but the model trains on sound the phone line never delivers: everything above 4 kHz.', good: undefined, result: 'Clean, but it does not match the phone audio the product hears.' }
    return { samples: naive, rate: 8000, label: 'Your pipeline: every second sample · 8 kHz', caption: 'Above 4 kHz the whistle folds back and falls. The hiss folds onto itself.', good: false, result: 'Pick a fix to see what it does to this picture.' }
  }, [choice, source])

  const before = useMemo(() => toDb(stft(source, SR, { nFft: 512, winLength: 400, hop: 160 })), [source])
  const after = useMemo(() => {
    const scale = shown.rate / SR
    return toDb(stft(shown.samples, shown.rate, { nFft: Math.round(512 * scale), winLength: Math.round(400 * scale), hop: Math.round(160 * scale) }))
  }, [shown])

  return (
    <>
      <Figure label="The 16 kHz original · a rising whistle, then an “s”" caption="The whistle climbs to 7.5 kHz. The hiss fills the top of the picture.">
        <Spectrogram spec={before} fMax={8000} height={130} label="Spectrogram of the original: a straight rising line to 7.5 kHz, then a burst of noise strongest at high frequencies." />
      </Figure>
      <Figure label={shown.label} caption={shown.caption}>
        <Spectrogram spec={after} fMax={8000} height={130} label={`Spectrogram after the change. ${shown.caption}`} />
      </Figure>
      <Result good={shown.good}>{shown.result}</Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your product transcribes phone calls, which arrive at 8 kHz. To make your training clips match, you turned your 16 kHz recordings into 8 kHz by keeping every second sample.</p>
      <p>Now the model hears whistles that nobody made, and it gets the “s” sounds wrong.</p>
    </>
  ),
  ask: 'What do you change?',
  options: [
    {
      id: 'filter',
      label: 'Filter out everything above 4 kHz, then keep every second sample',
      verdict: 'right',
      why: (
        <p>
          At 8 kHz the <b>Nyquist frequency</b> is 4 kHz. Anything above it folds back and pretends to be a lower sound. A low-pass filter removes it first, so nothing can fold. This is what a resampler such as <code>sfs.audio.resample</code> does.
        </p>
      ),
      see: [ALIASING, NYQUIST],
    },
    {
      id: 'bits',
      label: 'Store the samples with 24 bits instead of 16',
      verdict: 'wrong',
      why: <p>Bit depth decides how finely each sample is rounded, so it changes the noise floor. Aliasing comes from how often you sample, not how finely.</p>,
      see: [BITS],
    },
    {
      id: 'upsample',
      label: 'Resample the 8 kHz clips back up to 16 kHz before training',
      verdict: 'wrong',
      why: <p>Once a high tone has folded down, it sits in the same place as a real low tone. No later step can tell them apart, so the whistles stay. The top half of the picture also stays empty.</p>,
      see: [NYQUIST],
    },
    {
      id: 'keep16',
      label: 'Skip the conversion and train on the 16 kHz clips',
      verdict: 'partly',
      why: <p>The training audio is clean, but it holds sound up to 8 kHz that a phone line never carries. The model learns from detail it will not get at run time. Convert properly instead, so training matches what the product hears.</p>,
      see: [MODELS],
    },
  ],
  Figure: Fig,
  takeaway: <p>To lower a sample rate, filter first, then drop samples. Anything above half the new rate has to go before sampling, or it comes back as a fake lower sound.</p>,
  see: [NYQUIST, ALIASING, MODELS],
}

export default exercise
