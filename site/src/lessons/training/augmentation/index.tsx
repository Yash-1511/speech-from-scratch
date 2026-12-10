import type { Lesson } from '../../../engine/types'
import { AugmentationStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm07-l01',
  title: 'SpecAugment and noise',
  summary: 'Blank out bands of time and frequency, add noise and change speed, so the model cannot lean on any one detail of its training clips.',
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
    { id: 'masked', label: 'Cells masked', value: 0, unit: '%' },
    { id: 'snr', label: 'Noise SNR', value: '—' },
    { id: 'speed', label: 'Speed', value: '1.0×' },
  ],
  Stage: AugmentationStage,
  steps: [
    {
      title: 'The same clip, every epoch',
      kind: 'problem',
      body: (
        <>
          <p>
            Training goes over the data many times. One pass is an <b>epoch</b>. A model can learn the exact pictures of its clips instead of what speech sounds like.
          </p>
          <p>Training clips are often clean. Real users talk over noise, on cheap microphones, fast or slow. A model that leans on one detail breaks when that detail is missing.</p>
        </>
      ),
      keyIdea: 'Show the model many slightly different versions of each clip, so it learns the speech and not the recording.',
    },
    {
      title: 'Mask frequency bands',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>SpecAugment</b> changes the features, not the sound. Its first trick is a <b>frequency mask</b>: pick a random band of mel rows and set it to the average value.
          </p>
          <p>The model can no longer rely on any single band. It must also use the others, as it would with a phone line that cuts off high pitches.</p>
        </>
      ),
      keyIdea: 'A frequency mask hides a random band of pitch for the whole clip.',
    },
    {
      title: 'Mask time spans',
      kind: 'concept',
      body: (
        <>
          <p>
            The second trick is a <b>time mask</b>: pick a random stretch of frames and set every band in it to the average.
          </p>
          <p>The model has to fill short gaps from the context around them, like a listener who missed a syllable.</p>
        </>
      ),
      keyIdea: 'A time mask hides a short stretch of the clip in every band.',
    },
    {
      title: 'Mask it yourself',
      kind: 'try',
      body: (
        <>
          <p>Set how many masks of each kind to draw, and how wide each can be. Press <b>New masks</b> for another random draw.</p>
          <p>The readout shows the share of cells masked. Too much and even a person could not read the clip. The <b>sfs defaults</b> button restores the settings sfs trains with.</p>
        </>
      ),
      keyIdea: 'Masks are random, small and many. Each one is easy to work around, so the model learns to use everything.',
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
      title: 'Add noise',
      kind: 'concept',
      body: (
        <>
          <p>
            Noise is added to the sound itself. Its loudness is set by the <b>signal-to-noise ratio</b> (SNR), in decibels. 20 dB is quiet noise. 0 dB is noise as loud as the speech.
          </p>
          <p>Drag the slider and listen. The noise fills the empty parts of the picture first.</p>
        </>
      ),
      keyIdea: 'Mixing noise in at a random SNR teaches the model to ignore it.',
      code: {
        language: 'python',
        source: `from sfs.data import add_noise

noisy = add_noise(wave, snr_db=10)   # white noise, 10 dB below the speech`,
        highlight: [3],
      },
    },
    {
      title: 'Change the speed',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Speed perturbation</b> plays the clip a little faster or slower, like a tape. It gets shorter and higher, or longer and lower.
          </p>
          <p>Each speed gives the model a new speaker and a new speaking rate, for free.</p>
        </>
      ),
      keyIdea: 'Speed changes make new speakers and speaking rates out of the clips you already have.',
      code: {
        language: 'python',
        source: `from sfs.data import speed_perturb

fast = speed_perturb(wave, factor=1.1)   # 10% shorter, a little higher`,
        highlight: [3],
      },
    },
    {
      title: 'Different every epoch',
      kind: 'concept',
      body: (
        <>
          <p>Each time the clip comes round, the masks, noise and speed are drawn again. In 50 epochs the model sees 50 different versions.</p>
          <p>At test time, and when people use the model, nothing is masked or added.</p>
        </>
      ),
      keyIdea: 'Augmentation is random, fresh each epoch, and switched off at test time.',
    },
    {
      title: 'Your own sound',
      kind: 'try',
      body: (
        <>
          <p>Record yourself or choose a file. The sound stays in your browser.</p>
          <p>Switch noise, speed and SpecAugment on and off, and press <b>Next epoch</b> to draw again. Play it back: could you still understand it?</p>
        </>
      ),
      keyIdea: 'If a person can still understand the augmented clip, the model can learn from it.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Models memorise clean clips. Augmentation makes each clip different every epoch.</li>
            <li>Frequency masks hide bands of pitch. Time masks hide stretches of frames.</li>
            <li>Noise at a random SNR and small speed changes alter the sound itself.</li>
            <li>None of it is used at test time.</li>
          </ul>
          <p>Next, apply the same masks in the notebook. Then learn how to batch clips efficiently.</p>
        </>
      ),
      keyIdea: 'Hide, add, stretch: the model learns what stays the same.',
    },
  ],
}

export default lesson
