import type { Lesson } from '../../../engine/types'
import { AugmentationStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 7.1.
const lesson: Lesson = {
  id: 'm07-l01',
  title: 'SpecAugment and noise',
  summary: 'Blank out bands of time and frequency, add noise and change speed, so the model cannot lean on any one detail of its training clips.',
  mystery: 'The model hears the same clip every epoch, so it can learn its tiny details by heart. How do you make one clip look new every time?',
  cliffhanger: 'A batch is a rectangle, so every short clip is padded to the longest. How much of your GPU is paying for padding?',
  minutes: 14,
  level: 'intermediate',
  notebook: 'notebooks/m07-l01-augmentation.ipynb',
  youWillLearn: [
    'Why a model memorises clean training clips',
    'What frequency and time masks do',
    'How noise and speed changes make new versions of a clip',
    'Why augmentation is only used in training',
  ],
  readouts: [
    { id: 'masked', label: 'Cells masked', value: 0, unit: '%', tone: 'violet' },
    { id: 'snr', label: 'Noise SNR', value: '—', tone: 'orange' },
    { id: 'speed', label: 'Speed', value: '1.0×', tone: 'amber' },
  ],
  legend: [
    { label: 'clean clip', tone: 'blue', shape: 'dot' },
    { label: 'augmented clip', tone: 'violet', shape: 'dot' },
    { label: 'station off', tone: 'sand', shape: 'ring' },
  ],
  Stage: AugmentationStage,
  steps: [
    {
      title: 'The same clip, every epoch',
      short: 'Problem',
      kind: 'problem',
      body: (
        <>
          <p>
            Press Play. In 50 passes over the data, the model sees this exact picture 50 times. Each pass is an <b>epoch</b>. Will it learn speech, or just this picture?
          </p>
          <p>Every station on the line is off, so blue packets reach the model unchanged. Your hello on a phone is not clean: real users talk over noise, on cheap microphones, fast or slow.</p>
        </>
      ),
      changed: [{ op: '+', text: 'One clean clip · normalised log-mel' }],
    },
    {
      title: 'Hiding part of the input can only hurt, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: the model needs every detail of this picture to learn the words. Blank out part of it and you throw information away, so the model can only get worse.</p>
          <p>The next steps hide parts of the clip on purpose, and look at what the model has to do instead.</p>
        </>
      ),
    },
    {
      title: 'Mask frequency bands',
      short: 'Bands',
      kind: 'idea',
      body: (
        <>
          <p>
            SpecAugment edits the features, not the sound. Its first trick is the <b>frequency mask</b>: the flat horizontal bands, each up to 27 mel rows set to the average value.
          </p>
          <p>The model can no longer lean on one band, so it learns to use the others, as with a phone line that cuts off high pitches. Press Draw again.</p>
        </>
      ),
      changed: [
        { op: '+', text: '2 frequency masks · up to 27 bands each' },
        { op: '~', text: 'Cells masked 0% → a few %' },
      ],
    },
    {
      title: 'Mask time spans',
      short: 'Spans',
      kind: 'idea',
      body: (
        <>
          <p>
            The second trick is the <b>time mask</b>: the flat vertical stripes, each a stretch of frames up to 5% of the clip, set to the average in every band.
          </p>
          <p>The model has to fill short gaps from the context around them, like a listener who missed a syllable.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Frequency masks' },
        { op: '+', text: '10 time masks · up to 5% of the clip each' },
      ],
    },
    {
      title: 'Mask it yourself',
      short: 'Mask it',
      kind: 'try',
      body: (
        <>
          <p>Set how many masks of each kind to draw and how wide each can be. Press New masks for another random draw.</p>
          <p>Watch Cells masked. Too much and even a person could not read the clip. The sfs defaults button restores the settings sfs trains with.</p>
        </>
      ),
      aside: { label: 'So', body: 'Masks are random, small and many. Each is easy to work around, so the model learns to use everything.' },
      changed: [
        { op: '+', text: 'Both kinds of mask, with four sliders' },
        { op: '+', text: 'Buttons · new masks, sfs defaults' },
      ],
      code: {
        language: 'python',
        source: `import torch
from sfs.data import SpecAugmentConfig, spec_augment

cfg = SpecAugmentConfig(freq_masks=2, freq_width=27,
                        time_masks=10, time_width=0.05)
masked = spec_augment(feats, lengths, cfg)   # feats: [batch, time, 80]`,
        highlight: [6],
      },
    },
    {
      title: 'Check: the two kinds of mask',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'two-masks',
        question: 'SpecAugment hides parts of a clip’s features so the model cannot lean on one detail. What are its two kinds of mask?',
        choices: ['Frequency bands and time spans', 'Noise and speed', 'Words and letters'],
        answer: 0,
        explain: 'Frequency masks blank horizontal bands of pitch, time masks blank short vertical stretches. Noise and speed change the sound itself.',
      },
    },
    {
      title: 'Guess where the noise shows first',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Noise is added to the sound itself: the orange noise station is on. On the right, white noise is mixed in so quietly it barely shows.</p>
          <p>Turn it up until it is as loud as the speech. Where will it show first: in the loud speech, or in the quiet gaps?</p>
        </>
      ),
      choices: ['In the loud speech', 'In the quiet gaps', 'Evenly everywhere'],
      changed: [
        { op: '+', text: 'Original and changed, side by side' },
        { op: '~', text: 'Noise SNR — → 30 dB' },
      ],
    },
    {
      title: 'Noise fills the gaps first',
      short: 'Noise',
      kind: 'try',
      body: (
        <>
          <p>
            Drag the slider down. Noise loudness is the <b>signal-to-noise ratio</b> (SNR), in decibels: 20 dB is quiet noise, 0 dB is as loud as the speech.
          </p>
          <p>The quiet gaps fill in first, because no speech is there to cover the noise. Listen at 0 dB.</p>
        </>
      ),
      aside: { label: 'So', body: 'Mixing noise in at a random SNR teaches the model to ignore it.' },
      changed: [
        { op: '+', text: 'SNR slider · −5 to 30 dB' },
        { op: '~', text: 'Noise SNR 30 dB → 10 dB' },
      ],
      code: {
        language: 'python',
        source: `from sfs.data import add_noise

noisy = add_noise(wave, snr_db=10)   # white noise, 10 dB below the speech`,
        highlight: [3],
      },
    },
    {
      title: 'Change the speed',
      short: 'Speed',
      kind: 'try',
      body: (
        <>
          <p>
            <b>Speed perturbation</b> plays the clip a little faster or slower, like a tape. At 1.1× it gets shorter and higher; below 1.0× longer and lower. Compare the two lengths in the labels.
          </p>
          <p>Each speed gives the model a new voice and speaking rate, for free.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Noise' },
        { op: '~', text: 'Speed 1.0× → 1.10×' },
        { op: '+', text: 'Speed slider · 0.8× to 1.2×' },
      ],
      code: {
        language: 'python',
        source: `from sfs.data import speed_perturb

fast = speed_perturb(wave, factor=1.1)   # 10% shorter, a little higher`,
        highlight: [3],
      },
    },
    {
      title: 'Different every epoch',
      short: 'Epochs',
      kind: 'idea',
      body: (
        <>
          <p>Each time the clip comes round, masks, noise and speed are drawn again. Three pictures are epochs 1, 2 and 3, each masked differently. In 50 epochs the model sees 50 versions.</p>
          <p>The fourth, Test time, is how the model hears real use: nothing masked or added.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Epochs 1, 2, 3 · fresh masks each' },
        { op: '+', text: 'Test time · no augmentation' },
      ],
    },
    {
      title: 'Check: what test time gets',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'no-augment-at-test',
        question: 'A trained model transcribes a real phone call. Which augmentations does it apply to that audio?',
        choices: ['Fresh masks, noise and speed', 'Only noise', 'None: it hears the audio as it is'],
        answer: 2,
        explain: 'Augmentation is for training only. The test-time picture had nothing masked or added.',
      },
    },
    {
      title: 'Your own sound',
      short: 'Your own',
      kind: 'try',
      body: (
        <>
          <p>Record yourself or choose a file. The sound stays in your browser.</p>
          <p>Switch noise, speed and SpecAugment on and off, and press Next epoch to draw again. Play it back: could you still understand it?</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'If a person could not understand the augmented clip, it is too strong for the model to learn from.' },
      changed: [
        { op: '+', text: 'Your recording or a file' },
        { op: '+', text: 'Toggles · noise 10 dB, speed 1.1×, SpecAugment' },
      ],
    },
    {
      title: 'Hide, add, stretch',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: bands and stripes made it use everything.</li>
          <li>Lower SNR filled the quiet gaps first.</li>
          <li>Epochs 1 to 3 each looked different.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
