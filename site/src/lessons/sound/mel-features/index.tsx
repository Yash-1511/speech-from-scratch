import type { Lesson } from '../../../engine/types'
import { MelFeaturesStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm01-l05',
  title: 'Mel scale and log-mel features',
  summary: 'Group the frequencies the way ears do, take the log, and you have the picture almost every speech model reads.',
  minutes: 18,
  level: 'beginner',
  notebook: 'notebooks/m01-l05-mel-features.ipynb',
  youWillLearn: [
    'Why a linear frequency axis wastes rows',
    'What the mel scale is',
    'How triangle filters turn 257 bins into 80 bands',
    'Why the features use the log of the energy',
    'What the 80 × 100-per-second input of a speech model is',
  ],
  readouts: [
    { id: 'rows', label: 'Rows', value: 257 },
    { id: 'fps', label: 'Frames / s', value: 100 },
    { id: 'perSecond', label: 'Numbers / s', value: 25700 },
  ],
  Stage: MelFeaturesStage,
  steps: [
    {
      title: 'Too many rows in the wrong place',
      kind: 'problem',
      body: (
        <>
          <p>
            This is the spectrogram from lesson 4. It has 257 rows, one per <b>frequency bin</b>, each 31.25 Hz tall.
          </p>
          <p>The vowels, which tell words apart, squeeze into the bottom rows. Half the rows, everything above 4 000 Hz, show only the hiss. That is 25 700 numbers every second.</p>
        </>
      ),
      keyIdea: 'Even spacing in hertz gives too few rows to low sounds and too many to high ones.',
    },
    {
      title: 'Ears hear ratios',
      kind: 'concept',
      body: (
        <>
          <p>Play the three pairs. Each pair is two tones, one after the other.</p>
          <p>200 to 300 Hz is a big jump. 4 000 to 4 100 Hz is the same 100 Hz gap, but it sounds tiny. 4 000 to 6 000 Hz has the same ratio as 200 to 300, and it sounds like a big jump again.</p>
        </>
      ),
      keyIdea: 'Above about 1 000 Hz, your ear hears ratios between frequencies, not differences.',
    },
    {
      title: 'The mel scale',
      kind: 'concept',
      body: (
        <>
          <p>
            The <b>mel scale</b> renames frequencies so equal steps sound equal. Below 1 000 Hz it is a straight line. Above, it grows with the logarithm, so each doubling adds the same amount.
          </p>
          <p>Drag the slider. 200 to 300 Hz is 1.5 mels on the Slaney scale that sfs uses. 4 000 to 4 100 Hz is far less.</p>
        </>
      ),
      keyIdea: 'The mel scale stretches low frequencies and squeezes high ones, like the ear.',
      code: {
        language: 'python',
        source: `from sfs.audio import hz_to_mel, mel_to_hz

print(hz_to_mel(300) - hz_to_mel(200))     # 1.5
print(hz_to_mel(4100) - hz_to_mel(4000))   # much smaller
print(mel_to_hz(hz_to_mel(1000)))          # 1000.0`,
        highlight: [3, 4],
      },
    },
    {
      title: 'Triangle filters',
      kind: 'concept',
      body: (
        <>
          <p>
            Space some points evenly on the mel scale. Put a triangle between each pair of neighbours. Each triangle is a <b>mel filter</b>.
          </p>
          <p>Low filters are narrow and close together. High filters are wide. Drag the slider up to 80, the usual number.</p>
        </>
      ),
      keyIdea: 'A mel filterbank is a row of triangles, evenly spaced in mels, so narrow at the bottom and wide at the top.',
      code: {
        language: 'python',
        source: `from sfs.audio import mel_filterbank

fb = mel_filterbank(n_mels=80, n_fft=512, sample_rate=16000)
print(fb.shape)    # torch.Size([80, 257]): 80 triangles over 257 bins`,
        highlight: [3],
      },
    },
    {
      title: 'One frame through the filters',
      kind: 'try',
      body: (
        <>
          <p>The grey shape is the energy of one 25 ms frame of the vowel. Drag the filter slider.</p>
          <p>Each filter weighs the bins under its triangle and adds them up. The result is one number, a <b>mel band</b>. 80 filters turn 257 numbers into 80.</p>
        </>
      ),
      keyIdea: 'Each mel band is a weighted sum of the FFT bins under one triangle.',
      code: {
        language: 'python',
        source: `from sfs.audio import power_spectrogram

spec = power_spectrogram(wave)   # [257, frames]
mel = fb @ spec                  # [80, frames]: each row is one triangle's sum`,
        highlight: [4],
      },
    },
    {
      title: 'Warp the whole picture',
      kind: 'concept',
      body: (
        <>
          <p>Do that for every frame. Each column of 257 bins becomes a column of 80 bands.</p>
          <p>The vowels now fill most of the height. The hiss, which needs little detail, fits in a few wide bands.</p>
        </>
      ),
      keyIdea: 'A mel spectrogram has fewer rows, spent where speech carries detail.',
    },
    {
      title: 'Take the log',
      kind: 'concept',
      body: (
        <>
          <p>The energy in a loud vowel is millions of times the energy in a quiet hiss. On a plain scale, only a few cells show.</p>
          <p>
            Take the <b>logarithm</b> of every value. Big numbers shrink and small ones spread out. Ears work the same way, which is why loudness is measured in decibels. Switch the scale and compare.
          </p>
        </>
      ),
      keyIdea: 'The log brings loud and quiet sounds into the same range, so the model can see both.',
    },
    {
      title: 'What the model eats',
      kind: 'case',
      body: (
        <>
          <p>
            The result is the <b>log-mel spectrogram</b>: 80 numbers every 10 ms, so 100 frames a second. One second of audio becomes 8 000 numbers, half of the 16 000 samples.
          </p>
          <p>
            OpenAI's Whisper uses this recipe: 16 kHz audio, 25 ms windows every 10 ms, and 80 mel bins. Only large-v3 and large-v3-turbo use 128 (see <code>docs/research/models.md</code>).
          </p>
        </>
      ),
      keyIdea: 'A speech model reads a grid: 80 log-mel numbers for each 10 ms of sound.',
      code: {
        language: 'python',
        source: `from sfs.audio import load_audio, log_mel, normalize_features

wave, sr = load_audio("hello.wav", sample_rate=16000)
feats = log_mel(wave)                 # 25 ms windows, 10 ms hop, 80 mel bands, log
print(feats.shape)                    # (frames, 80): about 100 frames per second
feats = normalize_features(feats)     # each band: mean 0, spread 1`,
        highlight: [4],
      },
    },
    {
      title: 'Your voice as features',
      kind: 'try',
      body: (
        <>
          <p>
            Record a word or pick a file. The figure shows its log-mel features, the exact grid a model would read.
          </p>
          <p>
            Turn on <b>normalise</b>. Each band is shifted and scaled to an average of 0 and a spread of 1. Then a loud and a quiet recording of the same word look alike.
          </p>
        </>
      ),
      keyIdea: 'Models read normalised log-mel features, so the recording level matters less.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A linear spectrogram spends too many rows on high frequencies.</li>
            <li>The mel scale spaces frequencies the way ears hear them.</li>
            <li>80 triangle filters turn 257 FFT bins into 80 mel bands.</li>
            <li>The log brings loud and quiet into one range.</li>
            <li>The result, 80 numbers every 10 ms, is the input to the models in this course.</li>
          </ul>
          <p>Build it in the notebook. Module 2 turns to the other side of speech recognition: the text.</p>
        </>
      ),
      keyIdea: 'Window, FFT, mel filters, log: that is the front end of a speech model.',
    },
  ],
}

export default lesson
