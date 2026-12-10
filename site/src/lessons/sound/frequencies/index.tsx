import type { Lesson } from '../../../engine/types'
import { FrequenciesStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm01-l03',
  title: 'From time to frequency',
  summary: 'Any sound is a sum of sine waves. The Fourier transform finds which sines, and how strong each one is.',
  minutes: 15,
  level: 'beginner',
  notebook: 'notebooks/m01-l03-frequencies.ipynb',
  youWillLearn: [
    'What a sine wave, its frequency and its amplitude are',
    'How sines add up to any shape',
    'How multiplying by a test sine finds one frequency',
    'What the FFT returns',
    'Why a voice is a stack of related sines',
  ],
  readouts: [
    { id: 'sines', label: 'Sines', value: '—' },
    { id: 'nfft', label: 'FFT size', value: '—' },
    { id: 'bin', label: 'Bin spacing', value: '—', unit: 'Hz' },
  ],
  Stage: FrequenciesStage,
  steps: [
    {
      title: 'What is in a vowel?',
      kind: 'problem',
      body: (
        <>
          <p>Play the vowel. Zoomed in, its waveform repeats one bumpy shape again and again.</p>
          <p>The shape is not a smooth wave. Where do the bumps come from, and how can a computer tell?</p>
        </>
      ),
      keyIdea: 'A waveform shows the shape of a sound. It does not say what the shape is made of.',
    },
    {
      title: 'The sine wave',
      kind: 'concept',
      body: (
        <>
          <p>
            The simplest sound is a <b>sine wave</b>. Picture a point turning round a circle at a steady speed. Its height over time draws the wave.
          </p>
          <p>
            Turns per second is the <b>frequency</b>, in hertz (Hz). The size of the circle is the <b>amplitude</b>: how far the wave swings.
          </p>
        </>
      ),
      keyIdea: 'A sine wave has a frequency and an amplitude. It sounds like a pure whistle.',
    },
    {
      title: 'Add sines together',
      kind: 'concept',
      body: (
        <>
          <p>Take three sines and add their heights at every moment. The sum is a new, bumpy shape.</p>
          <p>
            The French mathematician Joseph Fourier showed that this works the other way too. Any repeating shape can be built from sines. You only need the right frequencies and amplitudes.
          </p>
        </>
      ),
      keyIdea: 'Adding sines gives complex shapes. Any sound can be written as a sum of sines.',
      code: {
        language: 'python',
        source: `import numpy as np

sr = 16000
t = np.arange(sr) / sr                     # one second of time stamps
parts = [(220, 0.8), (550, 0.5), (1200, 0.3)]
wave = sum(a * np.sin(2 * np.pi * f * t) for f, a in parts)`,
        highlight: [6],
      },
    },
    {
      title: 'Build a sound',
      kind: 'try',
      body: (
        <>
          <p>Drag the sliders to set the frequency and amplitude of each sine. Play the result after each change.</p>
          <p>Try three sines at 200, 400 and 600 Hz. Whole-number multiples of one frequency blend into one note. Unrelated frequencies sound like separate tones heard together.</p>
        </>
      ),
      keyIdea: 'You chose three numbers per sine. The next steps recover them from the sound alone.',
    },
    {
      title: 'Test one frequency',
      kind: 'concept',
      body: (
        <>
          <p>How can a computer find your sines? Multiply the sound by a test sine, sample by sample, and take the average.</p>
          <p>If the sound holds that frequency, the two rise and fall together. The product stays positive and the average is large. If not, it averages out to almost zero.</p>
          <p>Drag the test frequency onto one of your sines.</p>
        </>
      ),
      keyIdea: 'Multiply by a test sine and average: the result measures how much of that frequency the sound holds.',
    },
    {
      title: 'Watch the FFT find them',
      kind: 'concept',
      body: (
        <>
          <p>
            The <b>Fourier transform</b> runs that test for every frequency. The <b>FFT</b> (fast Fourier transform) is a quick way to compute it. It also tests a shifted copy of each sine, so the start time of a wave does not matter.
          </p>
          <p>
            The result is a <b>spectrum</b>: amplitude for each frequency. Watch it sweep. Each peak sits at one of your sines. Go back, change a slider, and return.
          </p>
        </>
      ),
      keyIdea: 'The FFT turns a list of samples into a list of frequencies and their strengths.',
      code: {
        language: 'python',
        source: `import torch

n = 4096
x = torch.tensor(wave[:n], dtype=torch.float32)
frame = x * torch.hann_window(n)            # fade the edges
spec = torch.fft.rfft(frame).abs() * 4 / n  # 2049 amplitudes
freqs = torch.fft.rfftfreq(n, d=1 / 16000)  # 0, 3.9, 7.8, ... 8000 Hz
print(freqs[spec.argmax()])                 # the strongest sine`,
        highlight: [6],
      },
    },
    {
      title: 'A voice is a stack of sines',
      kind: 'concept',
      body: (
        <>
          <p>Now look at a vowel. Its spectrum is a row of peaks at whole-number multiples of the voice's pitch. These are called <b>harmonics</b>.</p>
          <p>
            The shape of your mouth makes some harmonics louder. Those loud groups are the <b>formants</b>. Switch vowels and watch them move. The formants tell an "a" from an "i".
          </p>
        </>
      ),
      keyIdea: 'Vowels differ in which harmonics are loud. The spectrum shows that, the waveform hides it.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A sine wave has a frequency (turns per second) and an amplitude (size).</li>
            <li>Any sound is a sum of sines.</li>
            <li>Multiplying by a test sine and averaging measures one frequency.</li>
            <li>The FFT does that for every frequency at once and returns a spectrum.</li>
            <li>A vowel is a stack of harmonics. Its formants tell it apart from other vowels.</li>
          </ul>
          <p>Speech changes every few milliseconds, so one spectrum for a whole sound is not enough. The next lesson takes the FFT of many short windows.</p>
        </>
      ),
      keyIdea: 'The Fourier transform turns time into frequency.',
    },
  ],
}

export default lesson
