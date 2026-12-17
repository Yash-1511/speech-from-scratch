import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { SamplingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 1.2.
const lesson: Lesson = {
  id: 'm01-l02',
  title: 'Sampling and bit depth',
  summary: 'How often you measure a sound and how finely you round each measurement decide what you keep and what you lose.',
  mystery: 'A 1 000 Hz whistle goes into the computer and a 200 Hz hum comes out. Nothing is broken. Where did the whistle go?',
  cliffhanger: 'Your hello is now a clean list of numbers. But in the numbers, a vowel is just a squiggle. What notes are hiding inside it?',
  minutes: 15,
  level: 'beginner',
  notebook: 'notebooks/m01-l02-sampling.ipynb',
  youWillLearn: [
    'Why measuring too slowly turns a high tone into a low one',
    'What the Nyquist frequency is',
    'Why a filter comes before the sampler',
    'What bit depth is and how rounding adds noise',
    'Why the course uses 16 000 samples a second',
  ],
  readouts: [
    { id: 'sr', label: 'Sample rate', value: 1200, unit: 'Hz', tone: 'blue' },
    { id: 'nyquist', label: 'Nyquist', value: 600, unit: 'Hz', tone: 'violet' },
    { id: 'bits', label: 'Bit depth', value: '—', tone: 'amber' },
    { id: 'levels', label: 'Levels', value: '—', tone: 'green' },
  ],
  Stage: SamplingStage,
  legend: [
    { label: 'sound in', tone: 'amber', shape: 'dot' },
    { label: 'samples', tone: 'blue', shape: 'square' },
    { label: 'a different tone comes out', tone: 'violet', shape: 'ring' },
  ],
  steps: [
    {
      title: 'A 1 000 Hz tone comes back as 200 Hz',
      short: 'Few dots',
      kind: 'problem',
      body: (
        <>
          <p>The dashed grey line is a 1 000 Hz tone, easier to follow than your hello. The blue dots measure it 1 200 times a second. Played back, the dots give a 200 Hz tone.</p>
          <p>Look at the dots alone. They sit on the fast wave, but they fit the slow violet wave just as well. The computer keeps only the dots, so it plays the slow one.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Dashed tone · 1 000 Hz' },
        { op: '+', text: 'Blue dots · 1 200 a second' },
        { op: '+', text: 'Violet line · what the dots describe, 200 Hz' },
      ],
    },
    {
      title: 'Fewer dots just blur the tone, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: measure less often and the tone gets a bit rougher, like a photo with fewer pixels. Here there are only 3 dots per wave, and the blue line still follows the tone.</p>
          <p>So 1 200 dots a second should give a rough 1 000 Hz tone, not a clean 200 Hz one. The next two steps test it.</p>
        </>
      ),
      changed: [{ op: '~', text: 'Sample rate 1 200 → 3 000 Hz' }],
    },
    {
      title: 'Guess how many dots per wave you need',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            Here the tone is measured 16 000 times a second: 16 dots per wave, and the solid blue line matches the tone. Measurements per second is the <b>sample rate</b>.
          </p>
          <p>You will lower it next. Below how many dots per wave does the tone go wrong?</p>
        </>
      ),
      choices: ['Below 8', 'Below 2', 'Below 1'],
      changed: [{ op: '~', text: 'Sample rate 3 000 → 16 000 Hz' }],
    },
    {
      title: 'Below two dots per wave, the tone changes',
      short: 'Drag rate',
      kind: 'try',
      body: (
        <>
          <p>Drag the slider down from 16 000 Hz and watch: the line stays smooth and blue while there are more than two dots per wave. No blur at all.</p>
          <p>
            Below two it turns violet: not a rougher tone but a slower, different one. This is <b>aliasing</b>, one tone posing as another.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Sample rate slider · 16 000 to 1 200 Hz' }],
    },
    {
      title: 'Half the sample rate is the limit',
      short: 'Nyquist',
      legend: [{ label: 'folds back', tone: 'violet', shape: 'square' }],
      kind: 'try',
      body: (
        <>
          <p>
            Half the sample rate is the <b>Nyquist frequency</b>, the dashed blue marker. Tones below it come out as they went in, along the blue line. Tones in the violet band fold back below it.
          </p>
          <p>Drag the tone past the marker and watch the violet dot turn round and go down. Then change the sample rate and watch the fold move.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Chart: tone you play → tone you hear' },
        { op: '~', text: 'Sample rate 16 000 → 8 000 Hz · Nyquist 4 000 Hz' },
      ],
      code: {
        language: 'python',
        source: `def heard(f, fs):
    """The frequency you hear after sampling a tone of f Hz at fs Hz."""
    r = f % fs
    return min(r, fs - r)

print(heard(3000, 16000))   # 3000: below the Nyquist frequency of 8000
print(heard(3000, 4000))    # 1000: folded back`,
        highlight: [3, 4],
      },
    },
    {
      title: 'Check: the highest pitch you keep',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'highest-pitch-16k',
        question: 'A recorder measures 16 000 samples a second. What is the highest pitch it can keep without folding?',
        choices: ['16 000 Hz', '8 000 Hz', '4 000 Hz', '32 000 Hz'],
        answer: 1,
        explain: 'Half the sample rate is the Nyquist frequency. Above 8 000 Hz a tone folds back as a lower one.',
      },
    },
    {
      title: 'A filter stops the whistle from folding',
      short: 'Whistle',
      legend: [
        { label: 'sound in', tone: 'amber', shape: 'dot' },
        { label: 'samples', tone: 'blue', shape: 'square' },
        { label: 'low-pass filter', tone: 'teal', shape: 'square' },
      ],
      kind: 'try',
      body: (
        <>
          <p>This whistle rises from 100 Hz to 7 500 Hz. At 8 000 Hz its line bounces back down halfway: you hear the pitch fall while the real whistle still rises.</p>
          <p>
            Turn on the <b>low-pass filter</b>, the teal block before the sampler. It removes every frequency above the Nyquist frequency, so the whistle stops instead of folding.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'Real recorders filter out the high frequencies before they sample, so nothing can fold back.' },
      changed: [
        { op: '+', text: 'Spectrogram of a rising whistle' },
        { op: '+', text: 'Low-pass filter switch' },
      ],
    },
    {
      title: 'Each sample is rounded to a level',
      short: 'Bit depth',
      legend: [{ label: 'rounded samples', tone: 'blue', shape: 'square' }],
      kind: 'try',
      body: (
        <>
          <p>A computer cannot store every possible number, so each blue dot jumps to the nearest dashed level. The blue staircase is what gets stored.</p>
          <p>
            The <b>bit depth</b> sets how many levels there are. With b bits there are 2<sup>b</sup>: 3 bits give 8, 16 bits give 65 536. Drag the slider and watch the steps shrink.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Staircase of rounded samples' },
        { op: '~', text: 'Bit depth — → 3 · Levels 8' },
      ],
    },
    {
      title: 'Fewer bits add a hiss',
      short: 'Rounding',
      legend: [{ label: 'rounded samples', tone: 'blue', shape: 'square' }],
      kind: 'try',
      body: (
        <>
          <p>Drag the bit depth down and play the blue word each time. Then play only the noise, the lower waveform: the difference between the rounded word and the original.</p>
          <p>
            That hiss is <b>quantisation noise</b>. Each extra bit makes it about 6 dB quieter. At 16 bits it is far too quiet to hear.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'The word, rounded · and the noise alone' },
        { op: '~', text: 'Bit depth 3 → 4' },
      ],
    },
    {
      title: 'Speech models sample at 16 000 Hz',
      short: 'Models',
      legend: [],
      kind: 'case',
      body: (
        <>
          <p>The models in this course, and OpenAI's Whisper, work at 16 000 Hz. The Nyquist frequency is 8 000 Hz. Halve the rate and the top half of the picture is gone, with most of the "s".</p>
          <p>
            Changing a file's rate is called <b>resampling</b>. A good resampler filters first, as you saw with the whistle.
          </p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: (
          <>
            Whisper resamples all audio to 16 000 Hz before it reads it <Cite to={['models:W1']} />.
          </>
        ),
      },
      changed: [
        { op: '+', text: 'The word at 16 000 Hz and at 8 000 Hz' },
        { op: '~', text: 'Bit depth → 16' },
      ],
      code: {
        language: 'python',
        source: `from sfs.audio import load_audio, resample

wave, sr = load_audio("speech_44k.wav")     # sr == 44100
wave16 = resample(wave, sr, 16000)          # low-pass filter, then resample
wave8 = resample(wave16, 16000, 8000)       # loses everything above 4 kHz`,
        highlight: [4],
      },
    },
    {
      title: 'Check: why filter first',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'filter-before-sampling',
        question: 'Why does a recorder remove high frequencies before it samples?',
        choices: ['So they cannot fold back as lower tones', 'To make the file smaller', 'To remove the rounding hiss'],
        answer: 0,
        explain: 'Without the low-pass filter the rising whistle bounced back down above the Nyquist frequency. With it, the whistle stopped.',
      },
    },
    {
      title: 'Measure often and finely, filter first',
      short: 'Recap',
      legend: [],
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: at 1 200 Hz the tone did not blur. It came back as a violet 200 Hz wave.</li>
          <li>Limit: above two dots per wave the line stayed blue.</li>
          <li>Filter: the whistle stopped instead of folding.</li>
          <li>Bits: each bit doubled the levels and made the hiss about 6 dB quieter.</li>
          <li>Your hello at 16 000 Hz keeps everything up to 8 000 Hz.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
