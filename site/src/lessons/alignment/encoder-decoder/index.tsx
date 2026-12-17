import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { EncoderDecoderStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 4.6.
const lesson: Lesson = {
  id: 'm04-l06',
  title: 'Attention encoder-decoder',
  summary: "Whisper's way: an encoder listens to the whole clip, then a decoder writes the text one token at a time, like a language model.",
  mystery: 'Whisper hears the whole clip first, then writes. So why does it sometimes write words over pure silence?',
  cliffhanger: 'Every one of these decoders reads frames from an encoder. Your hello gives 100 frames a second. Is that too many?',
  minutes: 20,
  level: 'intermediate',
  notebook: 'notebooks/m04-l06-encoder-decoder.ipynb',
  youWillLearn: [
    'How a decoder writes text without any alignment',
    'What the special tokens for language, task and timestamps do',
    'How cross-attention finds the frames for each token',
    'Why a decoder can write fluent text over silence',
    'How the four approaches in this module compare',
  ],
  readouts: [
    { id: 'step', label: 'Step', value: '—', tone: 'amber' },
    { id: 'out', label: 'Text', value: '—', tone: 'blue' },
    { id: 'frames', label: 'Encoder frames', value: '—', tone: 'orange' },
  ],
  legend: [
    { label: 'audio, encoder frames', tone: 'orange', shape: 'square' },
    { label: 'decoder, tokens written', tone: 'blue' },
    { label: 'special tokens, fed back', tone: 'violet' },
  ],
  Stage: EncoderDecoderStage,
  steps: [
    {
      title: 'Write the text without walking the frames',
      short: 'No walk',
      kind: 'problem',
      body: (
        <>
          <p>The top row is CTC: 24 frames, one symbol each. CTC and transducers tie every output to a frame, so every decision is made frame by frame.</p>
          <p>
            An <b>encoder-decoder</b> drops that tie. It reads the whole clip, then writes the text token by token, the way a language model writes a sentence: the bottom row.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'CTC row · 24 frames' },
        { op: '+', text: 'Token row · the cat sat <end>' },
      ],
    },
    {
      title: 'Encoder and decoder',
      short: 'Halves',
      kind: 'idea',
      body: (
        <>
          <p>The encoder turns the audio into frames, as before. The blue decoder predicts the next token from the tokens it already wrote, and feeds each new token back in.</p>
          <p>
            To hear, each decoder step uses <b>cross-attention</b>: attention from one token to every encoder frame, as in the attention lesson.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Encoder → Decoder → Token, fed back' }],
    },
    {
      title: 'A model only writes what it hears, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a speech model can only write words that are in the audio. Press Write the next token a few times. Each word of "the cat sat" comes with a strong spot on its sound.</p>
          <p>So with nothing to hear, surely it writes nothing. The next two steps test that on a clip with no voice in it at all, not even your hello.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Decoder writing "the cat sat" · where it looks' }],
    },
    {
      title: 'Guess what it writes over silence',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>Now the clip is silence only: all 24 frames are faint. The decoder starts the same way as before.</p>
          <p>What does it write?</p>
        </>
      ),
      choices: ['Nothing, it ends at once', 'A fluent sentence', 'Random letters'],
      changed: [{ op: '~', text: 'Audio "the cat sat" → silence' }],
    },
    {
      title: 'Writing over silence',
      short: 'Silence',
      kind: 'try',
      body: (
        <>
          <p>
            Pick Silence only and press Write it all: "Thank you very much." A <b>hallucination</b> is text the audio does not contain. Its attention is spread flat, so it writes what a language model finds likely.
          </p>
          <p>Whisper's training kept silent clips with a "no speech" target <Cite to={['models:W1']} />. Turn on the check.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>NVIDIA's Granary filters out phrases Whisper is known to invent <Cite to={['granary:G1']} />.</> },
      changed: [{ op: '+', text: 'Audio switch · no-speech check' }],
    },
    {
      title: 'Check: writing over silence',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'decoder-over-silence',
        question: 'An encoder-decoder like Whisper gets a clip of pure silence and no check for speech. What can it write?',
        choices: ['A fluent sentence nobody said', 'Nothing, because it only writes what it hears', 'Random letters'],
        answer: 0,
        explain: 'Its decoder writes like a language model. With its attention spread flat over silence, it wrote "Thank you very much."',
      },
    },
    {
      title: 'The prompt',
      short: 'Prompt',
      kind: 'idea',
      body: (
        <>
          <p>
            Before any words, the decoder input holds violet <b>special tokens</b>. In Whisper they set the language, the task (transcribe or translate) and whether to write timestamps <Cite to={['models:W1']} />.
          </p>
          <p>The names here are shortened. The decoder can also predict the language token itself: that is language detection.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Prompt · <start> <en> <transcribe> <no-timestamps>' },
        { op: '+', text: 'Language guess bars · <en> 93%' },
      ],
    },
    {
      title: 'Decode one token at a time',
      short: 'Decode',
      kind: 'try',
      body: (
        <>
          <p>Press Write the next token. The bars show the decoder's top choices. The lower strip shows where it looked in the audio for that choice.</p>
          <p>The numbers are hand-set to show the mechanism. Turn timestamps on and decode again.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Buttons · Write the next token, Back, Write it all' },
        { op: '+', text: 'Cross-attention strip for the current step' },
      ],
      code: {
        language: 'text',
        source: `tokens = [START, EN, TRANSCRIBE, NO_TIMESTAMPS]
frames = encoder(audio)                       # once
while tokens[-1] != END:
    probs = decoder(tokens, frames)           # cross-attention inside
    tokens.append(probs.argmax())             # or beam search`,
        highlight: [4, 5],
      },
    },
    {
      title: 'The attention forms a staircase',
      short: 'Staircase',
      kind: 'idea',
      body: (
        <>
          <p>Stack every token's cross-attention row. The strongest cells form a staircase from top left to bottom right.</p>
          <p>Nobody taught the model an alignment. It finds one by itself, because looking at the right frames helps it predict the right word.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Grid · tokens × 24 frames' }],
    },
    {
      title: 'Timestamps are tokens',
      short: 'Times',
      kind: 'idea',
      body: (
        <>
          <p>With timestamps on, the decoder writes time tokens around the text: here the speech runs from 0.12 s to 0.76 s, the underlined frames.</p>
          <p>That is how such a model times its subtitles. The times are the decoder's choices, so they can be off by a frame or two.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Time tokens <0.12> … <0.76>' }],
    },
    {
      title: 'Thirty seconds at a time',
      short: 'Windows',
      kind: 'case',
      body: (
        <>
          <p>Whisper reads audio in 30-second windows <Cite to={['models:W1']} />. Longer recordings are cut into windows and decoded one after another.</p>
          <p>Drag the audio length. 75 s needs 3 windows, and each one costs a full encoder pass and a decoder run.</p>
        </>
      ),
      aside: { label: 'So', body: 'An encoder-decoder needs the whole window before it writes. It does not stream as built.' },
      changed: [{ op: '+', text: 'Audio length slider · 5 to 180 s' }],
    },
    {
      title: 'Four ways compared',
      short: 'Compare',
      kind: 'case',
      body: (
        <>
          <p>
            Parakeet comes with CTC, RNN-T and TDT decoders on one encoder family. Whisper and NVIDIA's Canary are encoder-decoders <Cite to={['models:W1', 'models:C1']} />.
          </p>
          <p>None is best at everything. The table shows the trade: tied to frames or not, streaming or not, and how many decoder steps.</p>
        </>
      ),
      changed: [{ op: '+', text: 'Table · CTC, RNN-T, TDT, encoder-decoder' }],
    },
    {
      title: 'Check: four ways, side by side',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'four-ways-compared',
        question: 'CTC, RNN-T, TDT, encoder-decoder: which remember their text, and which tie every output to frames?',
        choices: ['Remember: RNN-T, TDT, encoder-decoder. Tied: CTC, RNN-T, TDT', 'Remember: encoder-decoder only. Tied: CTC only', 'Remember: all four. Tied: encoder-decoder only'],
        answer: 0,
        explain: 'CTC decides each frame alone. Transducers walk the frames with memory. The encoder-decoder remembers but never walks them.',
      },
    },
    {
      title: 'Listen to it all, then write',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The encoder read all 24 frames. The blue decoder wrote one token at a time.</li>
          <li>Violet special tokens set the language, the task and timestamps.</li>
          <li>Cross-attention rows stacked into a staircase: a soft alignment nobody taught.</li>
          <li>Over silence it wrote "Thank you very much." until the no-speech check stopped it.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
