import type { Lesson } from '../../../engine/types'
import { SpectrogramStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm01-l04',
  title: 'Spectrograms',
  summary: 'Slice a sound into short windows, find the frequencies in each, and stack them into a picture of time, frequency and energy.',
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
    { id: 'sr', label: 'Sample rate', value: 16000, unit: 'Hz' },
    { id: 'window', label: 'Window', value: '—', unit: 'ms' },
    { id: 'hop', label: 'Hop', value: '—', unit: 'ms' },
    { id: 'fps', label: 'Frames / s', value: '—' },
    { id: 'bins', label: 'Bins', value: '—' },
  ],
  Stage: SpectrogramStage,
  steps: [
    {
      title: 'A waveform hides the notes',
      kind: 'problem',
      body: (
        <>
          <p>
            This tune plays three notes and then a chord. The picture is its <b>waveform</b>: air pressure, measured 16 000 times a second. That rate is the <b>sample rate</b>.
          </p>
          <p>Play it, then look. You can hear the notes change. You cannot read them from the wiggles.</p>
        </>
      ),
      keyIdea: 'A waveform shows how the pressure moves over time. It does not show which pitches are in the sound.',
    },
    {
      title: 'Look through a short window',
      kind: 'concept',
      body: (
        <>
          <p>
            Cut out a short piece of the sound, 25 milliseconds long. This piece is a <b>window</b>. At 16 000 samples a second, it holds 400 samples.
          </p>
          <p>Inside one window the note does not change. The window holds one steady shape that repeats. Drag the window to see other parts.</p>
        </>
      ),
      keyIdea: 'A window is short enough that the pitch inside it stays the same.',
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
      title: 'Find the frequencies in one window',
      kind: 'concept',
      body: (
        <>
          <p>
            The <b>Fourier transform</b> from lesson 3 says how much of each frequency a piece of sound contains. The fast way to compute it is the <b>FFT</b>.
          </p>
          <p>
            The FFT pads the 400 samples to 512. That gives 257 <b>frequency bins</b>, 31.25 Hz apart, from 0 Hz to 8 000 Hz. Each bar is one bin.
          </p>
          <p>Drag the window onto each note. Watch the tallest bar move.</p>
        </>
      ),
      keyIdea: 'One window goes in. A list of energies, one per frequency, comes out.',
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
      title: 'Stack the windows',
      kind: 'concept',
      body: (
        <>
          <p>
            Now slide the window along the whole sound, 10 ms at a time. This step is the <b>hop</b>.
          </p>
          <p>Take the FFT of every window. Turn each bar chart on its side and colour each bar by its height. Put the columns side by side.</p>
          <p>
            The result is a <b>spectrogram</b>: time runs across, frequency runs up, and colour shows energy.
          </p>
        </>
      ),
      keyIdea: 'A spectrogram is many short spectra, side by side.',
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
      title: 'Read the picture',
      kind: 'concept',
      body: (
        <>
          <p>
            Each note is a flat line of strong colour at its pitch. The fainter lines above it are <b>overtones</b>: whole-number multiples of the note that give an instrument its colour.
          </p>
          <p>The notes step up: C4, E4, G4. The chord shows two lines at once. The waveform could not show that.</p>
          <p>Hover over the picture to read the time, frequency and energy of any cell.</p>
        </>
      ),
      keyIdea: 'Time runs left to right. Pitch runs up. Stronger colour means more energy.',
    },
    {
      title: 'Short or long windows',
      kind: 'try',
      body: (
        <>
          <p>The window length is a choice, and each choice has a cost. Drag the slider.</p>
          <p>
            A <b>short window</b> shows exactly <em>when</em> things happen. It holds too few waves to measure their pitch well. A <b>long window</b> measures pitch finely but smears quick sounds across time.
          </p>
          <p>Find the length where both the taps and the notes look clear.</p>
        </>
      ),
      keyIdea: 'Short windows give sharp time and blurred pitch. Long windows give sharp pitch and blurred time.',
    },
    {
      title: 'Your own sound',
      kind: 'try',
      body: (
        <>
          <p>
            Pick a sample, or press <b>Record</b> and speak for up to four seconds. You can also choose an audio file. The sound stays in your browser.
          </p>
          <p>Vowels show as stacks of even lines. A hissing sound such as “s” spreads over the high frequencies.</p>
          <p>
            Switch the axis to <b>mel spaced</b> to give the low frequencies more room. Lesson 5 explains why.
          </p>
        </>
      ),
      keyIdea: 'Every sound has a spectrogram. Speech has patterns you can learn to read.',
    },
    {
      title: 'What a model sees',
      kind: 'case',
      body: (
        <>
          <p>
            The models in this course read a spectrogram, not the waveform. Lesson 5 adds two changes: frequencies are grouped into 80 <b>mel bands</b>, and each value becomes its logarithm.
          </p>
          <p>
            Windows are 25 ms long and start every 10 ms. That gives 100 columns, called <b>frames</b>, per second. OpenAI's Whisper uses the same window and hop, and 80 bands (128 in large-v3 and turbo; see <code>docs/research/models.md</code>).
          </p>
          <p>A one-second clip becomes 100 × 80 = 8 000 numbers.</p>
        </>
      ),
      keyIdea: 'A speech model takes a picture as input: 100 frames a second, 80 numbers per frame.',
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
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A waveform shows pressure over time but hides pitch.</li>
            <li>A short window holds a steady piece of sound. The FFT turns it into energy per frequency.</li>
            <li>Slide the window by a hop and stack the results. That is a spectrogram.</li>
            <li>Window length trades sharp time against sharp frequency.</li>
            <li>The models in this course read log-mel spectrograms: 100 frames a second, 80 bands.</li>
          </ul>
          <p>Next, build the same thing in the notebook. Then go on to the mel scale.</p>
        </>
      ),
      keyIdea: 'Slice, transform, stack. That is a spectrogram.',
    },
  ],
}

export default lesson
