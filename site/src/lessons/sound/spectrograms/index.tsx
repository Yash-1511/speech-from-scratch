import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { SpectrogramStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 1.4.
const lesson: Lesson = {
  id: 'm01-l04',
  title: 'Spectrograms',
  summary: 'Slice a sound into short windows, find the frequencies in each, and stack them into a picture of time, frequency and energy.',
  mystery: 'The waveform shows when you spoke but hides which notes you used. How can one picture show both at once?',
  cliffhanger: 'Your hello is a picture now. But half its rows show only hiss your ear barely notices. Can we squash it the way ears do?',
  minutes: 15,
  level: 'beginner',
  notebook: 'notebooks/m01-l04-spectrograms.ipynb',
  youWillLearn: [
    'Why a waveform hides which notes are playing',
    'What a window and a hop are',
    'How the FFT turns one window into frequencies',
    'Why window length trades time against frequency',
    'What a speech model takes as input',
  ],
  readouts: [
    { id: 'sr', label: 'Sample rate', value: 16000, unit: 'Hz', tone: 'blue' },
    { id: 'window', label: 'Window', value: '—', unit: 'ms', tone: 'blue' },
    { id: 'hop', label: 'Hop', value: '—', unit: 'ms', tone: 'green' },
    { id: 'fps', label: 'Frames / s', value: '—', tone: 'amber' },
    { id: 'bins', label: 'Bins', value: '—', tone: 'violet' },
  ],
  Stage: SpectrogramStage,
  legend: [
    { label: 'samples in the window', tone: 'blue', shape: 'square' },
    { label: 'one column of energy', tone: 'amber', shape: 'square' },
  ],
  steps: [
    {
      title: 'The waveform hides the notes',
      short: 'Wave',
      legend: [],
      kind: 'problem',
      body: (
        <>
          <p>
            This tune plays three notes and then a chord, notes that are easier to name than the ones in your hello. The picture is its <b>waveform</b>: air pressure, measured 16 000 times a second.
          </p>
          <p>Play it. You can hear the notes change, but you cannot read them from the wiggles.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Waveform · 1.95 s · 31 200 samples' }],
    },
    {
      title: 'Cut out 25 ms of sound',
      short: 'Window',
      kind: 'idea',
      body: (
        <>
          <p>
            How many samples fit in 25 milliseconds? At 16 000 a second, 400. That short piece is a <b>window</b>: the blue box riding on the sound ribbon.
          </p>
          <p>Inside one window the note does not change, so the zoomed view below repeats one steady shape. Drag the window slider to see other parts.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Window · 25 ms · 400 samples' },
        { op: '+', text: 'Zoomed view of the window' },
      ],
      code: {
        language: 'python',
        source: `sr = 16000
win = int(0.025 * sr)    # 400 samples
start = 8000             # half a second in
window = audio[start:start + win]`,
        highlight: [2, 4],
      },
    },
    {
      title: 'The FFT finds the notes in one window',
      short: 'FFT',
      kind: 'idea',
      body: (
        <>
          <p>
            Which frequencies are in this window? The <b>FFT</b>, the fast way to run lesson 3's Fourier transform, answers with one bar per frequency: 257 bars, 31.25 Hz apart, from 0 to 8 000 Hz.
          </p>
          <p>Drag the window slider onto each note and watch the tallest bar move.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'The FFT pads the 400 samples to 512 first. 512 samples give 257 frequency bins.' },
      changed: [
        { op: '+', text: 'Bar chart: energy per frequency' },
        { op: '~', text: 'Bins — → 257' },
      ],
      code: {
        language: 'python',
        source: `import numpy as np

shaped = window * np.hanning(len(window))   # fade the edges
energy = np.abs(np.fft.rfft(shaped, n=512)) # 257 values
freqs = np.fft.rfftfreq(512, d=1 / sr)      # 0, 31.25, ... 8000 Hz
print(freqs[energy.argmax()])               # the loudest pitch`,
        highlight: [4],
      },
    },
    {
      title: 'Slide the window and stack the bars',
      short: 'Stack',
      kind: 'idea',
      body: (
        <>
          <p>Slide the window along the sound 10 ms at a time, and take the FFT of each piece. Turn each bar chart on its side, colour it by height, and line the columns up.</p>
          <p>
            That picture is a <b>spectrogram</b>: time runs across, frequency runs up, and colour shows energy.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'A 10 ms step between windows gives 100 columns for every second of sound.' },
      changed: [
        { op: '+', text: 'Hop · 10 ms' },
        { op: '+', text: 'Spectrogram, built one column at a time' },
      ],
      code: {
        language: 'python',
        source: `hop = int(0.010 * sr)    # 160 samples
starts = range(0, len(audio) - win + 1, hop)
shape = np.hanning(win)
columns = [np.abs(np.fft.rfft(audio[s:s + win] * shape, n=512))
           for s in starts]
spec = np.stack(columns)                   # (frames, 257)
spec_db = 20 * np.log10(spec + 1e-10)      # decibels, for display`,
        highlight: [4, 5, 6],
      },
    },
    {
      title: 'Check: samples in one window',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'samples-per-window',
        question: 'The sound has 16 000 samples a second. How many samples fit in one 25 ms window?',
        choices: ['160', '400', '512', '16 000'],
        answer: 1,
        explain: '16 000 × 0.025 = 400. The FFT then pads those 400 to 512, which gives 257 bars.',
      },
    },
    {
      title: 'Each note is a flat line',
      short: 'Read it',
      legend: [],
      kind: 'idea',
      body: (
        <>
          <p>Which part is the chord? Each note is a flat line of strong colour at its pitch. The notes step up: C4, E4, G4. The chord, C5 + E5, is two lines at once.</p>
          <p>The waveform could not show that. Hover any cell to read its time, frequency and energy.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'The fainter lines above each note are overtones: whole-number multiples of the note that give an instrument its sound.' },
      changed: [
        { op: '+', text: 'Labels C4 · E4 · G4 · C5 + E5' },
        { op: '-', text: 'Waveform' },
      ],
    },
    {
      title: 'A longer window is always sharper, right?',
      short: 'Myth',
      legend: [],
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a longer window holds more samples, so it always gives a sharper spectrogram. By that logic 128 ms beats 32 ms, and 32 ms beats 4 ms.</p>
          <p>The flat lines here do look crisp at 25 ms. The next two steps test the belief on a tune with three short taps.</p>
        </>
      ),
    },
    {
      title: 'Guess what a shorter window sharpens',
      short: 'Predict',
      legend: [],
      kind: 'predict',
      body: (
        <>
          <p>The tune now has three short taps on top. The window is 32 ms.</p>
          <p>If you shrink the window to 4 ms, what gets sharper: the taps or the notes?</p>
        </>
      ),
      choices: ['The taps', 'The notes', 'Both'],
      changed: [
        { op: '+', text: 'Three taps on top of the tune' },
        { op: '~', text: 'Window 25 ms → 32 ms' },
      ],
    },
    {
      title: 'Short windows sharpen time and blur pitch',
      short: 'Trade-off',
      legend: [],
      kind: 'try',
      body: (
        <>
          <p>Drag the slider down to 4 ms. The taps become thin vertical lines, but the notes melt into thick bands: a short window holds too few waves to measure pitch.</p>
          <p>
            Drag up to 128 ms and the opposite happens. This is the <b>time–frequency trade-off</b>. Find a length where both look clear.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Window slider · 4 to 128 ms' }],
    },
    {
      title: 'Check: catch the taps',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'window-for-taps',
        question: 'You need to see exactly when each short tap happens. Which window do you pick?',
        choices: ['4 ms', '128 ms', 'Any length works the same'],
        answer: 0,
        explain: 'A short window sharpens time: at 4 ms each tap was a thin vertical line, while the notes blurred into thick bands.',
      },
    },
    {
      title: 'Read your own voice',
      short: 'Your own',
      legend: [],
      kind: 'try',
      body: (
        <>
          <p>What does your hello look like? Press Record and say “Hello, can you hear me?”, or pick a sample. The sound stays in your browser.</p>
          <p>
            <b>Vowels</b> show as stacks of even lines. A hissing “s” spreads across the high frequencies.
          </p>
        </>
      ),
      aside: { label: 'Good to know', body: 'Switch the axis to Mel spaced to give the low frequencies more room. Lesson 5 explains why.' },
      changed: [
        { op: '+', text: 'Your recording, a file or a sample' },
        { op: '+', text: 'Axis switch · linear Hz / mel spaced' },
      ],
    },
    {
      title: 'A model reads 100 frames a second',
      short: 'Input',
      legend: [],
      kind: 'case',
      body: (
        <>
          <p>
            How many numbers does a model get for one second of speech? Windows are 25 ms long and start every 10 ms, so each second has 100 columns, called <b>frames</b>.
          </p>
          <p>Lesson 5 squeezes each frame into 80 mel bands and takes the log. One second becomes 100 × 80 = 8 000 numbers.</p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: (
          <>
            OpenAI's Whisper uses the same window and hop, and 80 bands (128 in large-v3 and turbo) <Cite to={['models:W1', 'models:W3', 'models:W4']} />.
          </>
        ),
      },
      changed: [
        { op: '~', text: 'Bins 257 → 80 mel bands' },
        { op: '+', text: 'Frame strip · one cell per 10 ms' },
      ],
      code: {
        language: 'python',
        source: `from sfs.audio import load_audio, log_mel

wave, sr = load_audio("hello.wav", sample_rate=16000)
feats = log_mel(wave)    # 25 ms windows, 10 ms hop, 80 mel bands
print(feats.shape)       # (frames, 80): about 100 frames per second`,
        highlight: [4],
      },
    },
    {
      title: 'Slice, transform, stack',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Sound: the waveform showed pressure, 16 000 times a second, but no notes.</li>
          <li>Windows: the blue 25 ms box held one steady shape.</li>
          <li>FFT: it turned that window into 257 bars, one per frequency.</li>
          <li>Stack: columns every 10 ms made C4, E4 and G4 into flat lines. At 4 ms the taps were sharp and the notes blurred.</li>
          <li>Your hello: a model reads 100 frames a second.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
