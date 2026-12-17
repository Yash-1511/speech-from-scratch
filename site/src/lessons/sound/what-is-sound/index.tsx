import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { WhatIsSoundStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 1.1.
const lesson: Lesson = {
  id: 'm01-l01',
  title: 'What sound is',
  summary: 'Sound is air pressure that rises and falls over time. A microphone measures it again and again and turns it into a list of numbers.',
  mystery: 'You say “Hello, can you hear me?” and your phone writes it down. But a phone has no ears. What does it actually get from you?',
  cliffhanger: 'Your phone measured your hello 16 000 times a second. Why that many, and what goes wrong if it measures less often?',
  minutes: 12,
  level: 'beginner',
  notebook: 'notebooks/m01-l01-what-is-sound.ipynb',
  youWillLearn: [
    'What a phone actually gets when you speak',
    'Why sound is a pressure wave in the air',
    'How a microphone turns pressure into numbers',
    'What a sample and a sample rate are',
    'How loudness and pitch look in a waveform',
  ],
  readouts: [
    { id: 'sr', label: 'Sample rate', value: 16000, unit: 'Hz', tone: 'blue' },
    { id: 'duration', label: 'Shown', value: '—', tone: 'amber' },
    { id: 'samples', label: 'Samples shown', value: '—', tone: 'green' },
    { id: 'pitch', label: 'Pitch', value: '—', unit: 'Hz', tone: 'violet' },
  ],
  legend: [
    { label: 'sound in the air', tone: 'amber', shape: 'dot' },
    { label: 'samples', tone: 'blue', shape: 'square' },
  ],
  Stage: WhatIsSoundStage,
  steps: [
    {
      title: 'Say hello and watch the line',
      short: 'Hello',
      legend: [],
      kind: 'problem',
      body: (
        <>
          <p>Press Record and say “Hello, can you hear me?”, or keep the 1.00-second made-up word. Press play and watch the line move as you listen.</p>
          <p>
            This line is a <b>waveform</b>. The course follows your recording from here all the way to text. First stop: what does the line measure?
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Waveform of your recording, or of a made-up word · 1.00 s' }],
    },
    {
      title: 'The phone hears your words, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>Most people picture it like this: the phone listens like a tiny ear and catches your words. So somewhere in that line there must be a copy of “hello”.</p>
          <p>Keep that picture in mind. The next steps follow the sound from your mouth to the phone, and then zoom into the line to test it.</p>
        </>
      ),
    },
    {
      title: 'Sound is air bunching up and spreading out',
      short: 'Air',
      legend: [
        { label: 'crowded air: high pressure', tone: 'amber', shape: 'square' },
        { label: 'pressure curve', tone: 'blue', shape: 'dot' },
      ],
      kind: 'idea',
      body: (
        <>
          <p>Your voice reaches the phone through the air. Here the amber speaker on the left pushes the air, then pulls back. Watch the dots: amber bands of crowded dots travel away from it.</p>
          <p>
            Where the dots crowd, the air's <b>pressure</b> is a little higher. Where they spread out, it is a little lower. The blue curve on the back sheet draws that pressure.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Air in front of a speaker' },
        { op: '+', text: 'Amber bands where the air crowds' },
        { op: '+', text: 'Blue pressure curve' },
        { op: '-', text: 'Waveform' },
      ],
    },
    {
      title: 'A microphone writes the pressure down',
      short: 'Mic',
      legend: [
        { label: 'high pressure', tone: 'amber', shape: 'square' },
        { label: 'samples', tone: 'blue', shape: 'square' },
      ],
      kind: 'idea',
      body: (
        <>
          <p>The blue microphone on the right is like the one in your phone. The pressure pushes it back and forth, and it turns that motion into an electric signal.</p>
          <p>
            The blue sampler chip measures the signal at fixed moments and writes each value down. One measurement is a <b>sample</b>: one blue square on the wire, one blue dot in the lower plot.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Microphone and sampler' },
        { op: '+', text: 'Plot of what it measured, one dot per sample' },
      ],
    },
    {
      title: 'Guess what full zoom shows',
      short: 'Predict',
      legend: [{ label: 'zoomed part', tone: 'blue', shape: 'square' }],
      kind: 'predict',
      body: (
        <>
          <p>The made-up word has clearly marked parts, so we zoom into it first. The lower view shows 57 ms of its vowel "a". The line looks smooth.</p>
          <p>If you keep zooming until only a millisecond or two is left, what will the line turn into?</p>
        </>
      ),
      choices: ['A smoother curve', 'Separate dots', 'A flat line'],
      changed: [
        { op: '+', text: 'Zoomed view of the vowel · 57 ms' },
        { op: '+', text: 'Samples shown · 904' },
      ],
    },
    {
      title: 'Zoom in until the line breaks into dots',
      short: 'Zoom',
      legend: [{ label: 'zoomed part', tone: 'blue', shape: 'square' }],
      kind: 'try',
      body: (
        <>
          <p>Drag the zoom slider to the right, and move the blue box on the top waveform to pick a spot. The hiss is random. The vowel repeats one shape.</p>
          <p>At 1.5 ms only 24 separate dots are left. No words, no voice, no copy of “hello”. The phone only ever had the dots.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Zoom slider · 1.10 s down to 1.5 ms' }],
    },
    {
      title: 'Check: what the phone gets',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'what-a-mic-gives',
        question: 'You say “hello” to your phone. What does its microphone hand the computer?',
        choices: ['The word “hello”', 'A list of pressure measurements', 'A picture of your voice'],
        answer: 1,
        explain: 'It measures the air pressure at fixed moments. At full zoom the line broke into dots, and each dot is one measurement.',
      },
    },
    {
      title: 'Each dot is one number',
      short: 'Numbers',
      legend: [{ label: 'sample now read', tone: 'blue', shape: 'square' }],
      kind: 'idea',
      body: (
        <>
          <p>The list below holds the same 24 blue dots as numbers between -1 and 1. Positive means the pressure was above normal, negative means below.</p>
          <p>
            How many dots per second is the <b>sample rate</b>. Here it is 16 000 a second, so the dots are 1/16 000 of a second apart.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'The 24 samples as a list of numbers' }],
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
      title: 'Louder is a bigger swing, not a higher note',
      short: 'Louder',
      legend: [
        { label: 'the tone', tone: 'blue', shape: 'dot' },
        { label: 'one wave', tone: 'violet', shape: 'ring' },
      ],
      kind: 'try',
      body: (
        <>
          <p>Many people think a louder sound is also a higher one. Drag only the loudness slider: the blue wave and the speaker's swing gauge grow, but the violet "one wave" marker stays put.</p>
          <p>
            Now drag the pitch slider. More waves fit in the window and the note sounds higher. Waves per second is the <b>frequency</b>, measured in hertz (Hz).
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'A pure tone · 220 Hz · swing 0.60' },
        { op: '+', text: 'Loudness and pitch sliders' },
      ],
    },
    {
      title: 'Zoom into your own hello',
      short: 'Yours',
      legend: [],
      kind: 'try',
      body: (
        <>
          <p>Back to your recording. If you skipped it, press Record and say “Hello, can you hear me?”. The sound stays in your browser.</p>
          <p>Zoom into the “e” of hello and find the shape that repeats. Then zoom into the breathy “h” at the start and look for random fuzz.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Your recording, a file or a sample' }],
    },
    {
      title: 'A model starts from 16 000 numbers a second',
      short: 'Input',
      legend: [
        { label: 'samples', tone: 'blue', shape: 'square' },
        { label: 'shorter clips', tone: 'violet', shape: 'square' },
      ],
      kind: 'case',
      body: (
        <>
          <p>The models in this course take audio at 16 000 samples a second. OpenAI's Whisper also converts every input to that rate and reads 30-second pieces.</p>
          <p>30 seconds is 480 000 numbers, the longest blue bar, feeding the model. That is a lot to read one by one, so the next lessons make it smaller.</p>
        </>
      ),
      aside: {
        label: 'Good to know',
        body: (
          <>
            The Whisper numbers are from its paper: <Cite bare to={['models:W1']} />.
          </>
        ),
      },
      changed: [{ op: '+', text: 'Bars for 1 s, 4 s and 30 s of sound' }],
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
      title: 'Check: louder or higher',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'louder-not-higher',
        question: 'You drag only the loudness slider up. What changes in the wave?',
        choices: ['It swings further', 'More waves fit in the window', 'Both'],
        answer: 0,
        explain: 'Loudness is the size of the swing. The number of waves per second, the frequency, sets the pitch and stayed put.',
      },
    },
    {
      title: 'Pressure in, numbers out',
      short: 'Recap',
      legend: [],
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: at 1.5 ms the line was 24 dots, with no copy of your words.</li>
          <li>Air: the amber bands of crowded dots were high pressure.</li>
          <li>Mic and sampler: one blue sample at each fixed moment.</li>
          <li>Loud and high: the loudness slider changed the swing, the pitch slider the number of waves.</li>
          <li>Your hello is now 16 000 numbers a second, what every model here starts from.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
