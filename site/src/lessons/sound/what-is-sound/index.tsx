import type { Lesson } from '../../../engine/types'
import { WhatIsSoundStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm01-l01',
  title: 'What sound is',
  summary: 'Sound is air pressure that rises and falls over time. A microphone measures it again and again and turns it into a list of numbers.',
  minutes: 12,
  level: 'beginner',
  notebook: 'notebooks/m01-l01-what-is-sound.ipynb',
  youWillLearn: [
    'What a waveform shows',
    'Why sound is a pressure wave in the air',
    'How a microphone turns pressure into numbers',
    'What a sample and a sample rate are',
    'How loudness and pitch look in a waveform',
  ],
  readouts: [
    { id: 'sr', label: 'Sample rate', value: 16000, unit: 'Hz' },
    { id: 'duration', label: 'Shown', value: '—' },
    { id: 'samples', label: 'Samples shown', value: '—' },
  ],
  Stage: WhatIsSoundStage,
  steps: [
    {
      title: 'Hear a word',
      kind: 'problem',
      body: (
        <>
          <p>Press play. You hear a short made-up word: a hiss, then two vowels.</p>
          <p>
            The picture is the word's <b>waveform</b>. It is a line that goes up and down over time. What is that line, and how did a computer get it?
          </p>
        </>
      ),
      keyIdea: 'A computer stores sound as a line that moves up and down over time.',
    },
    {
      title: 'Sound is moving air',
      kind: 'concept',
      body: (
        <>
          <p>A speaker cone pushes the air in front of it, then pulls back. The air bunches up, then spreads out.</p>
          <p>
            The bunches travel across the room. Where the air is bunched up, its <b>pressure</b> is a little higher. Where it is spread out, the pressure is a little lower.
          </p>
          <p>Your ear feels these small changes in pressure. That is hearing.</p>
        </>
      ),
      keyIdea: 'Sound is a wave of high and low air pressure that travels through the air.',
    },
    {
      title: 'A microphone measures it',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>microphone</b> has a thin plate that the pressure pushes back and forth. It turns that motion into an electric signal.
          </p>
          <p>
            A chip then measures the signal at fixed moments and writes down each value. One measurement is a <b>sample</b>. How many samples it takes per second is the <b>sample rate</b>.
          </p>
        </>
      ),
      keyIdea: 'A microphone and a sampler turn a pressure wave into a list of numbers.',
    },
    {
      title: 'Zoom into the word',
      kind: 'try',
      body: (
        <>
          <p>Drag the zoom slider to the right. Move the box on the top waveform to choose which part to zoom into.</p>
          <p>Zoom into the hiss, then into a vowel. The hiss is random. The vowel repeats the same shape. Keep going until you see single dots.</p>
        </>
      ),
      keyIdea: 'Zoom in far enough and the smooth line turns into separate dots, one per sample.',
    },
    {
      title: 'Sound is a list of numbers',
      kind: 'concept',
      body: (
        <>
          <p>Each dot is one number between -1 and 1. Positive means the pressure was above normal. Negative means below.</p>
          <p>The computer keeps only these numbers and their order. At 16 000 samples a second, the dots are 1/16 000 of a second apart.</p>
        </>
      ),
      keyIdea: 'Digital sound is a list of numbers, measured at evenly spaced moments.',
      code: {
        language: 'python',
        source: `from sfs.audio import load_audio

wave, sr = load_audio("word.wav")
print(sr)            # 16000 samples per second
print(wave.shape)    # torch.Size([16000]) for one second
print(wave[7200:7224])   # 24 numbers between -1 and 1`,
        highlight: [3, 6],
      },
    },
    {
      title: 'Loud and high',
      kind: 'try',
      body: (
        <>
          <p>Drag the two sliders and play the tone each time.</p>
          <p>
            A bigger swing pushes the air harder, so the sound is <b>louder</b>. More waves per second make the sound <b>higher</b>. Waves per second is the <b>frequency</b>, measured in hertz (Hz).
          </p>
        </>
      ),
      keyIdea: 'The height of the swing is loudness. How often it repeats is pitch.',
    },
    {
      title: 'Your own voice',
      kind: 'try',
      body: (
        <>
          <p>
            Press <b>Record</b> and say a word, or pick a file. The sound stays in your browser.
          </p>
          <p>Zoom into a vowel and find the repeating shape. Then zoom into an "s" or "sh" and see the random fuzz.</p>
        </>
      ),
      keyIdea: 'Every recording is the same kind of thing: a long list of pressure values.',
    },
    {
      title: 'What a model gets',
      kind: 'case',
      body: (
        <>
          <p>
            The models in this course take audio at 16 000 samples a second. OpenAI's Whisper also converts every input to that rate first, and reads the sound in 30-second pieces (see <code>docs/research/models.md</code>).
          </p>
          <p>30 seconds at that rate is 480 000 numbers. That is a lot to read one by one, so the next lessons make it smaller.</p>
        </>
      ),
      keyIdea: 'A speech model starts from a very long list of numbers: 16 000 for every second.',
      code: {
        language: 'python',
        source: `from sfs.audio import load_audio, save_audio

wave, sr = load_audio("speech.wav", sample_rate=16000)  # resample on load
print(len(wave) / sr)       # duration in seconds
save_audio("copy.wav", wave, sr)`,
        highlight: [3],
      },
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Sound is air pressure that rises and falls over time.</li>
            <li>A microphone measures the pressure at evenly spaced moments. Each measurement is a sample.</li>
            <li>A waveform draws the samples in order. Zoom in and you see the single dots.</li>
            <li>A bigger swing is louder. More repeats per second is higher.</li>
            <li>Speech models start from 16 000 samples a second.</li>
          </ul>
          <p>Next, build the same thing in the notebook. Then go on to sampling and bit depth.</p>
        </>
      ),
      keyIdea: 'Sound is pressure over time. A computer keeps it as a list of numbers.',
    },
  ],
}

export default lesson
