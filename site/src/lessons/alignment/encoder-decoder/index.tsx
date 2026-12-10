import type { Lesson } from '../../../engine/types'
import { EncoderDecoderStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm04-l06',
  title: 'Attention encoder-decoder',
  summary: "Whisper's way: an encoder listens to the whole clip, then a decoder writes the text one token at a time, like a language model.",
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
    { id: 'step', label: 'Step', value: '—' },
    { id: 'out', label: 'Text', value: '—' },
    { id: 'frames', label: 'Encoder frames', value: '—' },
  ],
  Stage: EncoderDecoderStage,
  steps: [
    {
      title: 'Forget the frames',
      kind: 'problem',
      body: (
        <>
          <p>CTC and transducers tie every output to frames. That is what makes them streamable, and also what limits them: every decision is made frame by frame.</p>
          <p>
            An <b>encoder-decoder</b> drops the alignment. It reads the whole clip, then writes the text token by token, the way a language model writes a sentence.
          </p>
        </>
      ),
      keyIdea: 'An encoder-decoder writes text freely. It does not walk the frames.',
    },
    {
      title: 'Encoder and decoder',
      kind: 'concept',
      body: (
        <>
          <p>
            The <b>encoder</b> turns the audio into frames, as before. The <b>decoder</b> predicts the next token from the tokens it already wrote, and feeds each new token back in.
          </p>
          <p>
            To hear, each decoder step uses <b>cross-attention</b>: attention from one token to every encoder frame, as in the attention lesson.
          </p>
        </>
      ),
      keyIdea: 'The decoder is a language model that can look at the audio.',
    },
    {
      title: 'The prompt',
      kind: 'concept',
      body: (
        <>
          <p>
            Before any words, the decoder input holds <b>special tokens</b>. In Whisper they select the language, the task (transcribe or translate) and whether to write timestamps (<code>docs/research/models.md</code>).
          </p>
          <p>The names here are shortened for reading. The decoder can also predict the language token itself: that is language detection.</p>
        </>
      ),
      keyIdea: 'Special tokens at the start tell the decoder which language and which job.',
    },
    {
      title: 'Decode token by token',
      kind: 'try',
      body: (
        <>
          <p>Press the button to write one token at a time. The bars show the decoder's top choices. The lower strip shows where it looked in the audio for that choice.</p>
          <p>The numbers are hand-set, to show the mechanism. Turn timestamps on and decode again.</p>
        </>
      ),
      keyIdea: 'Each step: look at the audio, look at the text so far, pick the next token.',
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
      title: 'Where it looked',
      kind: 'concept',
      body: (
        <>
          <p>Stack the cross-attention rows of every token. The bright cells form a staircase from top left to bottom right.</p>
          <p>Nobody taught the model an alignment. It finds one by itself, because looking at the right frames helps it predict the right word.</p>
        </>
      ),
      keyIdea: 'Cross-attention learns a soft alignment as a side effect of training.',
    },
    {
      title: 'Timestamps are tokens',
      kind: 'concept',
      body: (
        <>
          <p>With timestamps on, the decoder writes time tokens around the text: where speech starts and where it ends.</p>
          <p>This is how such a model gives subtitles their timing. The times come from the decoder's choices, so they can be off by a frame or two.</p>
        </>
      ),
      keyIdea: 'Time is just more tokens for the decoder to predict.',
    },
    {
      title: 'Writing over silence',
      kind: 'problem',
      body: (
        <>
          <p>Switch the audio to silence and decode. The decoder still writes a fluent sentence. A <b>hallucination</b> is text the audio does not contain.</p>
          <p>
            NVIDIA's Granary pipeline filters out phrases Whisper is known to hallucinate, such as "Thank you very much" (<code>docs/research/granary.md</code>). Whisper's training kept silent clips with a "no speech" target (<code>docs/research/models.md</code>). Turn on the check.
          </p>
        </>
      ),
      keyIdea: 'A decoder is a language model. With nothing to hear, it can still write something likely.',
    },
    {
      title: 'Thirty seconds at a time',
      kind: 'case',
      body: (
        <>
          <p>Whisper reads audio in 30-second windows (<code>docs/research/models.md</code>). Longer recordings are cut into windows and decoded one after another.</p>
          <p>Drag the audio length. Each window costs a full encoder pass and a decoder run.</p>
        </>
      ),
      keyIdea: 'An encoder-decoder needs the whole window before it writes. It does not stream as built.',
    },
    {
      title: 'Four ways compared',
      kind: 'case',
      body: (
        <>
          <p>
            Parakeet comes with CTC, RNN-T and TDT decoders on one encoder family. Whisper and NVIDIA's Canary are encoder-decoders (<code>docs/research/models.md</code>).
          </p>
          <p>None is best at everything. The choice depends on speed, streaming, and how much the model should lean on language.</p>
        </>
      ),
      keyIdea: 'CTC for speed, transducers for streaming, encoder-decoders for language-heavy tasks such as translation.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>The encoder reads the whole window. The decoder writes one token at a time.</li>
            <li>Special tokens set the language, the task and timestamps.</li>
            <li>Cross-attention finds the frames for each token, a soft alignment.</li>
            <li>With no speech, a decoder can hallucinate fluent text.</li>
          </ul>
          <p>Next, build a tiny decoder loop in the notebook. Module 05 opens up the encoder.</p>
        </>
      ),
      keyIdea: 'An encoder listens, a decoder writes like a language model.',
    },
  ],
}

export default lesson
