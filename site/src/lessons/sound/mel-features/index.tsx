import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { MelFeaturesStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 1.5.
const lesson: Lesson = {
  id: 'm01-l05',
  title: 'Mel scale and log-mel features',
  summary: 'Group the frequencies the way ears do, take the log, and you have the picture almost every speech model reads.',
  mystery: 'Half the rows of the spectrogram show only the hiss. Your ear hears pitch differently. Why spend half the picture on it?',
  cliffhanger: 'Your hello is 80 numbers every 10 ms. Should a model write “Hello, can you hear me?” or “hello can you hear me”?',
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
    { id: 'rows', label: 'Rows', value: 257, tone: 'teal' },
    { id: 'fps', label: 'Frames / s', value: 100, tone: 'amber' },
    { id: 'perSecond', label: 'Numbers / s', value: 25700, tone: 'green' },
  ],
  Stage: MelFeaturesStage,
  steps: [
    {
      title: 'Half the rows show only the hiss',
      short: 'Hiss',
      kind: 'problem',
      body: (
        <>
          <p>
            This made-up word has one clear hiss and one clear vowel, simpler to read than your hello. Its spectrogram spends 128 of 257 rows above 4 000 Hz, where there is only hiss. Each row is one <b>frequency bin</b>, 31.25 Hz tall.
          </p>
          <p>The vowel, the part that tells words apart, squeezes into the bottom 33 rows. And it costs 25 700 numbers a second. Can we spend the rows better?</p>
        </>
      ),
      changed: [{ op: '+', text: 'Linear spectrogram · 257 rows · 25 700 numbers / s' }],
    },
    {
      title: 'A 100 Hz step is the same anywhere, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a 100 Hz step is a 100 Hz step. On this frequency line, 200 → 300 Hz and 4 000 → 4 100 Hz are the same width, so they should sound like the same jump.</p>
          <p>If that is true, giving every 31.25 Hz its own row is fair. The next two steps test it with your ears.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Three tone pairs on a frequency line' },
        { op: '-', text: 'Spectrogram' },
      ],
    },
    {
      title: 'Guess which 100 Hz step sounds bigger',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Each pair is two tones, one after the other. On the frequency line, the violet pair 1 (200 → 300 Hz) and the blue pair 2 (4 000 → 4 100 Hz) are the same width: a 100 Hz gap.</p>
          <p>Will they sound like the same jump?</p>
        </>
      ),
      choices: ['The same jump', 'Pair 1 sounds bigger', 'Pair 2 sounds bigger'],
    },
    {
      title: 'Ears hear ratios, not gaps',
      short: 'Ears',
      kind: 'try',
      body: (
        <>
          <p>Play the three pairs. 200 to 300 Hz is a big jump. 4 000 to 4 100 Hz is the same 100 Hz gap, but it sounds tiny.</p>
          <p>4 000 to 6 000 Hz has the same ratio as 200 to 300, 1.5, and it sounds like a big jump again. Higher up, your ear hears ratios between frequencies, not differences.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Play button for each pair' }],
    },
    {
      title: 'Check: which step sounds bigger',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'ratios-not-gaps',
        question: 'Two tone pairs: 200 → 300 Hz and 4 000 → 4 100 Hz. Which sounds like the bigger jump?',
        choices: ['200 → 300 Hz', '4 000 → 4 100 Hz', 'They sound the same'],
        answer: 0,
        explain: 'Ears hear ratios, not gaps. 300 is 1.5 times 200, while 4 100 is barely more than 4 000.',
      },
    },
    {
      title: 'The mel scale makes equal steps sound equal',
      short: 'Mel scale',
      kind: 'try',
      body: (
        <>
          <p>
            The blue curve is the <b>mel scale</b>. It renames frequencies so equal steps sound equal: a straight line up to 1 000 Hz, then it bends, so each doubling adds the same number of mels.
          </p>
          <p>Drag the slider. 200 to 300 Hz is 1.5 mels on the Slaney scale that sfs uses. 4 000 to 4 100 Hz is only 0.36.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Blue curve · hertz → mels' },
        { op: '+', text: 'Frequency slider' },
      ],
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
      title: 'Triangles spaced in mels cover the bins',
      short: 'Filters',
      kind: 'try',
      body: (
        <>
          <p>
            Space points evenly on the mel scale and put a triangle between each pair of neighbours. Each blue or violet triangle is a <b>mel filter</b>.
          </p>
          <p>The low ones are narrow and close together, the high ones wide. Drag the slider from 20 up to 80, the usual number.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Triangle filters, blue and violet' },
        { op: '~', text: 'Rows — → 20' },
      ],
      code: {
        language: 'python',
        source: `from sfs.audio import mel_filterbank

fb = mel_filterbank(n_mels=80, n_fft=512, sample_rate=16000)
print(fb.shape)    # torch.Size([80, 257]): 80 triangles over 257 bins`,
        highlight: [3],
      },
    },
    {
      title: 'One filter adds up the bins under it',
      short: '1 frame',
      kind: 'try',
      body: (
        <>
          <p>The thin outline is the energy of one 25 ms frame of the vowel "a". The blue triangle weighs the bins under it and adds them up.</p>
          <p>
            The result is one number, a <b>mel band</b>: the blue bar in the lower plot. Drag the filter slider. 80 filters turn 257 numbers into 80.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'One frame of the vowel, with filter 11' },
        { op: '+', text: '80 filter outputs, one bar each' },
        { op: '~', text: 'Rows 20 → 80' },
      ],
      code: {
        language: 'python',
        source: `from sfs.audio import power_spectrogram

spec = power_spectrogram(wave)   # [257, frames]
mel = fb @ spec                  # [80, frames]: each row is one triangle's sum`,
        highlight: [4],
      },
    },
    {
      title: 'Eighty bands give the vowels most of the height',
      short: 'Warp',
      legend: [
        { label: 'linear columns', tone: 'amber', shape: 'square' },
        { label: 'mel columns', tone: 'teal', shape: 'square' },
      ],
      kind: 'idea',
      body: (
        <>
          <p>Do that for every frame. Each column of 257 bins goes through the teal filters and becomes a column of 80 bands, built left to right in the mel tile and the lower picture.</p>
          <p>The vowels now fill most of the height. The hiss, which needs little detail, fits in a few wide bands at the top.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Mel spectrogram, one column at a time' },
        { op: '+', text: 'Numbers / s · 8 000, down from 25 700' },
      ],
    },
    {
      title: 'Check: numbers per frame',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'numbers-per-10ms',
        question: 'Log-mel features describe each 10 ms of sound with one frame. How many numbers does that frame hold in this course?',
        choices: ['80', '257', '160', '8 000'],
        answer: 0,
        explain: 'The 80 mel filters turn the 257 FFT bins of each frame into 80 bands. 100 frames of 80 make 8 000 a second.',
      },
    },
    {
      title: 'The log lets the quiet parts show',
      short: 'Log',
      legend: [
        { label: 'mel energy', tone: 'teal', shape: 'square' },
        { label: 'log of energy', tone: 'green', shape: 'square' },
      ],
      kind: 'try',
      body: (
        <>
          <p>A loud vowel holds millions of times the energy of a quiet hiss. On the plain scale, only a few bright cells show.</p>
          <p>
            Switch to the <b>logarithm</b> of every value. Big numbers shrink, small ones spread out, and vowels and hiss both appear. Ears work the same way, which is why loudness is measured in decibels.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Scale switch · energy / log of energy' },
        { op: '-', text: 'Linear spectrogram' },
      ],
    },
    {
      title: 'A model reads 80 numbers every 10 ms',
      short: 'Input',
      legend: [
        { label: 'samples', tone: 'blue', shape: 'square' },
        { label: 'log-mel frames', tone: 'green', shape: 'square' },
      ],
      kind: 'case',
      body: (
        <>
          <p>
            The result is the <b>log-mel spectrogram</b>: 80 numbers every 10 ms, 100 frames a second. One second becomes 8 000 numbers, half the 16 000 samples.
          </p>
          <p>The zoomed table shows 8 bands × 12 frames. Where the hiss turns into the vowel, the numbers jump.</p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: (
          <>
            OpenAI's Whisper uses this recipe: 16 kHz audio, 25 ms windows every 10 ms, and 80 mel bins. Only large-v3 and large-v3-turbo use 128 <Cite to={['models:W1', 'models:W3', 'models:W4']} />.
          </>
        ),
      },
      changed: [
        { op: '+', text: 'Log-mel features · 80 bands' },
        { op: '+', text: 'Table of values · 8 bands × 12 frames' },
      ],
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
      title: 'Normalise your own features',
      short: 'Your own',
      kind: 'try',
      body: (
        <>
          <p>Record your hello, or pick a file. The figure shows its log-mel features, the exact grid a model would read.</p>
          <p>
            Turn on <b>normalise</b>: each band is shifted and scaled to an average of 0 and a spread of 1. Then a loud and a quiet recording of the same word look alike.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Your recording, a file or a sample' },
        { op: '+', text: 'Normalise switch' },
      ],
    },
    {
      title: 'Window, FFT, mel filters, log',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Rows: the linear picture spent 128 of 257 rows on hiss.</li>
          <li>The myth broke: 4 000 to 4 100 Hz sounded tiny next to 200 to 300 Hz.</li>
          <li>Filters: 80 triangles, narrow low and wide high, turned 257 bins into 80 bands.</li>
          <li>Log: the plain scale showed a few bright cells, the log showed vowels and hiss.</li>
          <li>Input: your hello as 80 numbers every 10 ms.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
