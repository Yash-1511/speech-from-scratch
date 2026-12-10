import type { Lesson } from '../../../engine/types'
import { StreamingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm10-l01',
  title: 'Streaming recognition',
  summary: 'Feed the model audio in chunks as it arrives, remember what came before, and write text a fixed delay behind the speaker.',
  minutes: 15,
  level: 'intermediate',
  notebook: 'notebooks/m10-l01-streaming.ipynb',
  youWillLearn: [
    'Why an offline model makes the listener wait',
    'What chunks, left context and lookahead are',
    'Why streaming text arrives a fixed delay late',
    'How chunk size trades delay against errors',
    'Why recomputing the past costs more than caching it',
  ],
  readouts: [
    { id: 'chunk', label: 'Chunk', value: '—', unit: 'ms' },
    { id: 'lookahead', label: 'Lookahead', value: '—', unit: 'ms' },
    { id: 'left', label: 'Left context', value: '—', unit: 'ms' },
    { id: 'delay', label: 'Average delay', value: '—' },
  ],
  Stage: StreamingStage,
  steps: [
    {
      title: 'Waiting for the end',
      kind: 'problem',
      body: (
        <>
          <p>
            Every model so far is <b>offline</b>: it reads the whole recording, then writes the text. That is fine for a file. It is no good for live captions.
          </p>
          <p>
            Watch our tone model hear the word “badcebad”. The first letter is over after 0.15 s. You see it written only after about 1.3 s, when the speaker stops.
          </p>
        </>
      ),
      keyIdea: 'An offline model makes you wait for the whole utterance before it writes a single letter.',
    },
    {
      title: 'Cut the audio into chunks',
      kind: 'concept',
      body: (
        <>
          <p>
            A <b>streaming</b> recogniser writes text while the audio is still arriving. The simplest plan: cut the audio into <b>chunks</b> of a fixed length, here 160 ms. Decode each one as soon as it is complete.
          </p>
          <p>Each chunk on its own is a sliver of sound. A tone split by a chunk edge sounds like two half tones. On this word the model loses the last letter. Over 40 test clips, about 30% of letters come out wrong.</p>
        </>
      ),
      keyIdea: 'A chunk on its own is too little sound. The model needs to hear around it.',
      code: {
        language: 'python',
        source: `from sfs.streaming import StreamingConfig, simulate_stream

cfg = StreamingConfig(chunk_ms=160, left_ms=0, lookahead_ms=0)
report = simulate_stream(loaded, wave, cfg)   # 20 ms pieces, like a microphone
print(report.text)                            # "badceba": the last letter is lost`,
        highlight: [3],
      },
    },
    {
      title: 'Remember what you heard',
      kind: 'concept',
      body: (
        <>
          <p>
            Give each step some <b>left context</b>: audio from before the chunk. The encoder reads the context and the chunk together, then keeps only the chunk’s output.
          </p>
          <p>The grey bar is the context, the orange bar is the chunk. With 1.28 s of context, errors on our 40 test clips fall from about 30% to under 2%.</p>
        </>
      ),
      keyIdea: 'The past is free to use. Feed it in with every chunk, then keep only the new part.',
      code: {
        language: 'python',
        source: `cfg = StreamingConfig(chunk_ms=160, left_ms=1280, lookahead_ms=0)
rec = StreamingRecognizer(loaded, cfg)
for piece in microphone():          # any size, as it arrives
    for step in rec.push(piece):    # one result per finished chunk
        print(step.new_text, end="")`,
        highlight: [1],
      },
    },
    {
      title: 'Peek a little ahead',
      kind: 'concept',
      body: (
        <>
          <p>
            A letter that ends just after a chunk edge is still cut. So let each chunk wait for a short <b>lookahead</b>: a little future audio, read but not yet decoded.
          </p>
          <p>The dashed bar is the lookahead. The same frames are decoded properly in the next step, when they are the chunk.</p>
        </>
      ),
      keyIdea: 'Lookahead gives the end of each chunk the context it lacked. It costs waiting time.',
    },
    {
      title: 'A fixed delay',
      kind: 'concept',
      body: (
        <>
          <p>
            A chunk’s text can only appear once its lookahead has arrived. So every chunk’s text is late by the same amount: the lookahead plus the time to compute it.
          </p>
          <p>
            A sound at the start of a chunk also waits for the rest of the chunk. On average that is half a chunk. The <b>latency</b>, the time from a sound to its text, is about half a chunk plus the lookahead plus compute.
          </p>
        </>
      ),
      keyIdea: 'Streaming text runs a fixed delay behind the speaker: half a chunk plus lookahead plus compute, on average.',
      code: {
        language: 'python',
        source: `from sfs.streaming import expected_latency_ms

cfg = StreamingConfig(chunk_ms=320, lookahead_ms=160)
expected_latency_ms(cfg, compute_ms=3)
# {'average': 323.0, 'worst': 483.0}`,
        highlight: [4],
      },
    },
    {
      title: 'Trade delay for errors',
      kind: 'try',
      body: (
        <>
          <p>Drag the chunk and the lookahead. Switch the left context. Every number comes from running <code>sfs.streaming</code> on 40 test clips.</p>
          <p>Find the smallest delay that still writes “badcebad”. Then turn the left context off and try again.</p>
        </>
      ),
      keyIdea: 'Short chunks answer fast and make more mistakes. Context, behind or ahead, buys the accuracy back.',
    },
    {
      title: 'Recompute or cache',
      kind: 'concept',
      body: (
        <>
          <p>
            Our recogniser <b>recomputes</b>: every step runs the encoder over the whole left context again. That works with any model, but the same frames are processed many times.
          </p>
          <p>
            A <b>cache</b> keeps each layer’s results for the past, so a step only computes the new frames. It only gives the right answer if the model was trained never to look further ahead than its lookahead.
          </p>
        </>
      ),
      keyIdea: 'Recompute is simple and works with any model. A cache is cheaper but needs a model trained for streaming.',
    },
    {
      title: 'A real streaming model',
      kind: 'case',
      body: (
        <>
          <p>
            NVIDIA’s nemotron-3.5-asr-streaming-0.6b uses a cache-aware streaming encoder: a FastConformer trained to work chunk by chunk.
          </p>
          <p>On FLEURS Hindi, with the language given, its word error rate is 8.13 with 80 ms chunks and 6.81 with 1.12 s chunks. That is the same trade you just explored (see <code>docs/research/models.md</code>).</p>
        </>
      ),
      keyIdea: 'Production streaming models make the same choice: a longer wait for fewer errors.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Offline models write nothing until the speaker stops.</li>
            <li>Streaming feeds the encoder a window: left context, the chunk, and a lookahead. Only the chunk is decoded.</li>
            <li>Text appears a fixed delay late: about half a chunk plus the lookahead plus compute.</li>
            <li>Longer chunks and more context mean fewer errors and a longer wait.</li>
            <li>Recomputing the context works with any model. Caching it is cheaper but needs a model trained to stream.</li>
          </ul>
          <p>In the notebook, stream the tone model yourself and measure the time each chunk takes.</p>
        </>
      ),
      keyIdea: 'Hear around each chunk, then write its text a fixed delay late.',
    },
  ],
}

export default lesson
