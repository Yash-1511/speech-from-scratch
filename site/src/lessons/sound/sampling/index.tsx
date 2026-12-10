import type { Lesson } from '../../../engine/types'
import { SamplingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm01-l02',
  title: 'Sampling and bit depth',
  summary: 'How often you measure a sound and how finely you round each measurement decide what you keep and what you lose.',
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
    { id: 'sr', label: 'Sample rate', value: 1200, unit: 'Hz' },
    { id: 'nyquist', label: 'Nyquist', value: 600, unit: 'Hz' },
    { id: 'bits', label: 'Bit depth', value: '—' },
    { id: 'levels', label: 'Levels', value: '—' },
  ],
  Stage: SamplingStage,
  steps: [
    {
      title: 'Too few dots',
      kind: 'problem',
      body: (
        <>
          <p>The dashed line is a 1 000 Hz tone. The dots are measurements taken 1 200 times a second.</p>
          <p>Look at the dots alone. They fit a slow wave just as well as the fast one. The computer keeps only the dots, so it plays the slow wave.</p>
        </>
      ),
      keyIdea: 'If you measure too rarely, a high tone turns into a different, lower one.',
    },
    {
      title: 'Drag the sample rate',
      kind: 'try',
      body: (
        <>
          <p>
            The <b>sample rate</b> is how many measurements you take per second. Drag the slider from 16 000 Hz down to 1 200 Hz.
          </p>
          <p>
            The solid line is the wave the dots describe. While there are more than two dots per wave, it matches the tone. Below two, it turns into a slower wave. This is <b>aliasing</b>: one tone posing as another.
          </p>
        </>
      ),
      keyIdea: 'You need more than two samples for every wave you want to keep.',
    },
    {
      title: 'The Nyquist frequency',
      kind: 'concept',
      body: (
        <>
          <p>
            Half the sample rate is the <b>Nyquist frequency</b>. Tones below it are kept as they are. Tones above it fold back below it.
          </p>
          <p>Drag the tone past the dashed line. The pitch you hear turns round and goes down. Then change the sample rate and watch the fold move.</p>
        </>
      ),
      keyIdea: 'A sample rate of R keeps every frequency below R / 2. Anything higher folds back and pretends to be lower.',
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
      title: 'Hear aliasing',
      kind: 'try',
      body: (
        <>
          <p>This whistle rises from 100 Hz to 7 500 Hz. Play it at 16 000 Hz, then lower the sample rate and play it again.</p>
          <p>
            Past the Nyquist frequency you hear the pitch fall. Now turn on the <b>low-pass filter</b>: it removes every frequency above the Nyquist frequency before sampling. The whistle stops instead of folding.
          </p>
        </>
      ),
      keyIdea: 'Real recorders filter out high frequencies before sampling, so nothing can fold back.',
    },
    {
      title: 'Bit depth',
      kind: 'concept',
      body: (
        <>
          <p>A computer cannot store every possible number. Each sample is rounded to the nearest of a fixed set of levels.</p>
          <p>
            The <b>bit depth</b> sets how many levels there are. With b bits there are 2<sup>b</sup> levels: 3 bits give 8, 16 bits give 65 536. Drag the slider and watch the staircase.
          </p>
        </>
      ),
      keyIdea: 'Bit depth is how finely each sample is measured. Each bit doubles the number of levels.',
    },
    {
      title: 'Hear the rounding',
      kind: 'try',
      body: (
        <>
          <p>Drag the bit depth down and play the word each time. Then play only the noise: the difference between the rounded word and the original.</p>
          <p>
            That hiss is <b>quantisation noise</b>. Each extra bit makes it about 6 dB quieter. At 16 bits it is far too quiet to hear.
          </p>
        </>
      ),
      keyIdea: 'Too few bits add a hiss. 16 bits make it too quiet to matter.',
    },
    {
      title: 'What speech models use',
      kind: 'case',
      body: (
        <>
          <p>
            The models in this course work at 16 000 Hz. OpenAI's Whisper also resamples all audio to that rate (see <code>docs/research/models.md</code>). Its Nyquist frequency is 8 000 Hz.
          </p>
          <p>Halve the rate and the top half of the picture is gone, including most of the "s". Play both versions and listen to the hiss.</p>
          <p>
            To change the rate of a file, <b>resample</b> it. A good resampler filters first, as you saw with the whistle.
          </p>
        </>
      ),
      keyIdea: '16 000 samples a second keeps everything below 8 000 Hz, which holds the sounds that tell words apart.',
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
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>The sample rate is how often you measure. The bit depth is how finely.</li>
            <li>You need more than two samples per wave. Half the sample rate is the Nyquist frequency.</li>
            <li>Tones above the Nyquist frequency fold back and pose as lower tones. A low-pass filter before sampling stops that.</li>
            <li>Each bit doubles the levels and makes rounding noise about 6 dB quieter.</li>
            <li>Speech models use 16 000 Hz, which keeps everything up to 8 000 Hz.</li>
          </ul>
          <p>Next, try it in the notebook. Then go on to frequencies.</p>
        </>
      ),
      keyIdea: 'Measure often enough and finely enough, and filter before you sample.',
    },
  ],
}

export default lesson
