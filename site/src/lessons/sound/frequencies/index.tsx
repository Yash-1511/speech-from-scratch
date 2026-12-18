import type { Lesson } from '../../../engine/types'
import { FrequenciesStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 1.3.
const lesson: Lesson = {
  id: 'm01-l03',
  title: 'From time to frequency',
  summary: 'Any sound is a sum of sine waves. The Fourier transform finds which sines, and how strong each one is.',
  mystery: 'The vowel in your hello repeats one bumpy shape again and again. It is not a smooth wave. So what is it made of?',
  cliffhanger: 'The FFT found the notes in the whole sound at once. But your hello changes as you speak. How do you watch the notes change?',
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
    { id: 'sines', label: 'Sines', value: '—', tone: 'pink' },
    { id: 'nfft', label: 'FFT size', value: '—', tone: 'green' },
    { id: 'bin', label: 'Bin spacing', value: '—', unit: 'Hz', tone: 'amber' },
  ],
  Stage: FrequenciesStage,
  legend: [
    { label: 'one sine', tone: 'pink', shape: 'square' },
    { label: 'the sound, their sum', tone: 'blue', shape: 'square' },
  ],
  steps: [
    {
      title: 'A vowel repeats one bumpy shape',
      short: 'Vowel',
      legend: [],
      kind: 'problem',
      body: (
        <>
          <p>This is a made-up vowel "a", held steadier than the vowels in your hello so the shape is easy to see. Press play to hear it.</p>
          <p>Zoomed into 30 ms, its blue line repeats one bumpy shape about every 7 ms. It is not a smooth wave. What is it made of, and how could a computer tell?</p>
        </>
      ),
      changed: [
        { op: '+', text: 'The vowel "a" · 1 s' },
        { op: '+', text: 'Zoomed view · 30 ms' },
      ],
    },
    {
      title: 'A bumpy wave is one messy sound, right?',
      short: 'Myth',
      legend: [],
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a shape this bumpy is just one messy sound. It looks like no neat wave, so there is nothing simpler inside it to find. Play it again: it sounds like one voice, not several notes.</p>
          <p>The next two steps start from the simplest wave and test the belief.</p>
        </>
      ),
    },
    {
      title: 'A turning point draws a sine wave',
      short: 'Sine',
      legend: [],
      kind: 'idea',
      body: (
        <>
          <p>
            Watch the blue point go round the circle at a steady speed. Its height, traced to the right over time, is a <b>sine wave</b>, the simplest sound: a pure whistle.
          </p>
          <p>Turns per second is the wave's frequency, in hertz (Hz). The radius of the circle is its amplitude: how far the wave swings.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Turning point and the sine it traces' },
        { op: '-', text: 'The vowel' },
      ],
    },
    {
      title: 'Three sines add up to a bumpy shape',
      short: 'Add',
      kind: 'idea',
      body: (
        <>
          <p>The three pink sines are 220, 550 and 1 200 Hz. Add their heights at every moment and you get the blue line: a bumpy shape that looks nothing like a sine.</p>
          <p>The mathematician Joseph Fourier showed it works the other way too. Any repeating shape can be built from sines, with the right frequencies and amplitudes.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Three sines · 220, 550, 1 200 Hz' },
        { op: '+', text: 'Blue sum, one sine added at a time' },
        { op: '~', text: 'Sines 1 → 3' },
      ],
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
      title: 'Check: what a bumpy wave is',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'bumpy-wave-parts',
        question: 'A sound repeats one bumpy shape again and again. What is that shape made of?',
        choices: ['A few pure sine waves added together', 'One messy wave that cannot be split', 'Random noise'],
        answer: 0,
        explain: 'Three pink sines at 220, 550 and 1 200 Hz added up to a bumpy blue shape. Fourier showed any repeating shape works this way.',
      },
    },
    {
      title: 'Build your own sound from three sines',
      short: 'Build',
      kind: 'try',
      body: (
        <>
          <p>Each slider pair sets one sine's frequency and amplitude: the pink generator grows with it. The blue sum on the ribbon changes shape with every move. Play it after each change.</p>
          <p>Try 200, 400 and 600 Hz. Whole-number multiples of one frequency blend into one note. Unrelated frequencies sound like separate tones heard together.</p>
        </>
      ),
      aside: { label: 'So', body: 'You chose two numbers per sine. The next steps get them back from the sound alone.' },
      changed: [{ op: '+', text: 'Frequency and amplitude sliders for each sine' }],
    },
    {
      title: 'Guess what a missing frequency scores',
      short: 'Predict',
      legend: [
        { label: 'test sine', tone: 'pink', shape: 'dot' },
        { label: 'your sound', tone: 'blue', shape: 'square' },
      ],
      kind: 'predict',
      body: (
        <>
          <p>To find your sines, multiply the sound by a test sine, sample by sample, and average the result. The dashed pink test sine is at 300 Hz, which is not one of your sines.</p>
          <p>What will the average come out as?</p>
        </>
      ),
      choices: ['Large', 'Close to zero', 'Exactly 300'],
      changed: [
        { op: '+', text: 'Dashed pink test sine · 300 Hz' },
        { op: '-', text: 'Sliders' },
      ],
    },
    {
      title: 'Only a matching test sine scores high',
      short: 'Test',
      legend: [
        { label: 'test sine', tone: 'pink', shape: 'dot' },
        { label: 'sound and product', tone: 'blue', shape: 'square' },
        { label: 'average', tone: 'green', shape: 'square' },
      ],
      kind: 'try',
      body: (
        <>
          <p>At 300 Hz the blue product swings above and below zero equally, so its average is close to zero.</p>
          <p>Drag the test frequency onto one of your sines. Now the two rise and fall together, the product stays above zero, and the green average tank fills. That average measures how much of the frequency the sound holds.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Blue product: sound × test sine' },
        { op: '+', text: 'Average of the product' },
        { op: '+', text: 'Test frequency slider' },
      ],
    },
    {
      title: 'The FFT runs the test for every frequency',
      short: 'FFT',
      kind: 'idea',
      body: (
        <>
          <p>
            The <b>FFT</b> (fast Fourier transform) runs that test for every frequency at once, one every 3.9 Hz here. It also tests a shifted copy of each sine, so when a wave starts does not matter.
          </p>
          <p>Watch the sweep. The result, amplitude for each frequency, is a spectrum. Each blue peak sits at one of your sines, at its amplitude.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Spectrum of your sound · 0 to 2 000 Hz' },
        { op: '~', text: 'FFT size — → 4 096 · bins 3.91 Hz apart' },
      ],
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
      title: 'Check: what the FFT gives you',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'fft-output',
        question: 'You run the FFT on one stretch of sound. What does it give you?',
        choices: ['How strong each frequency is', 'The loudness over time', 'Only the loudest frequency', 'The words in it'],
        answer: 0,
        explain: 'It runs the multiply-and-average test for every frequency at once. Each sine you built became one peak in the spectrum.',
      },
    },
    {
      title: 'A voice is a stack of harmonics',
      short: 'Stack',
      legend: [],
      kind: 'try',
      body: (
        <>
          <p>
            Here is the vowel from step 1. Its spectrum is a row of blue bars at 140, 280, 420 Hz and up: whole-number multiples of the voice's pitch, called <b>harmonics</b>.
          </p>
          <p>The mouth makes some harmonics louder: the orange hump behind the bars, with a pill on each peak. Switch vowels and watch those loud groups, the formants, move. They tell an "a" from an "i".</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Spectrum of a vowel · vowel switch' },
        { op: '~', text: 'FFT size 4 096 → 2 048' },
      ],
    },
    {
      title: 'Time in, frequencies out',
      short: 'Recap',
      legend: [],
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: three pink sines added up to the bumpy blue shape.</li>
          <li>Sine: the blue point's height drew a wave with a frequency and an amplitude.</li>
          <li>Test: at 300 Hz the average was near zero; on one of your sines it jumped.</li>
          <li>FFT: each sine you built became one blue peak.</li>
          <li>Voice: a vowel was a row of harmonics, and the loud groups told vowels apart.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
