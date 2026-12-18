import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { StreamingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 10.1.
const lesson: Lesson = {
  id: 'm10-l01',
  title: 'Streaming recognition',
  summary: 'Feed the model audio in chunks as it arrives, remember what came before, and write text a fixed delay behind the speaker.',
  mystery: 'Your phone writes your words while you are still saying them. A model waiting for the end cannot. How do you write half a sentence?',
  cliffhanger: 'It streams. But every weight is a 32-bit number, too big for a phone. Can you shrink it without breaking it?',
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
    { id: 'chunk', label: 'Chunk', value: '—', unit: 'ms', tone: 'blue' },
    { id: 'lookahead', label: 'Lookahead', value: '—', unit: 'ms', tone: 'pink' },
    { id: 'left', label: 'Left', value: '—', unit: 'ms', tone: 'sand' },
    { id: 'delay', label: 'Avg delay', value: '—', tone: 'orange' },
    { id: 'errors', label: 'Errors', value: '—', tone: 'red' },
  ],
  legend: [
    { label: 'blue · audio, the chunk', tone: 'blue' },
    { label: 'pink · lookahead, letters out', tone: 'pink' },
    { label: 'sand · left context', tone: 'sand', shape: 'square' },
  ],
  Stage: StreamingStage,
  steps: [
    {
      title: 'Waiting for the end',
      short: 'Offline',
      kind: 'problem',
      body: (
        <>
          <p>
            A word of tones, “badcebad”, is easier to time than your hello: each tone is one letter. The first is over after 0.15 s. When does it appear? Watch the blue line, which is now: nothing is written until about 1.3 s.
          </p>
          <p>
            Every model so far is <b>offline</b>: it reads the whole recording, then writes. Fine for a file, no good for live captions.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Timeline · audio and text rows' },
        { op: '~', text: 'Avg delay — → about 1.3 s' },
      ],
    },
    {
      title: 'It needs the whole recording, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>A common belief: a model has to hear the whole sentence before it can write any of it. Speech only makes sense once it is finished, so live captions must wait.</p>
          <p>The next steps cut the sound into pieces and test it.</p>
        </>
      ),
    },
    {
      title: 'Cut the audio into chunks',
      short: 'Chunks',
      kind: 'try',
      body: (
        <>
          <p>
            A streaming recogniser writes while the audio is still arriving. The simplest plan: cut it into <b>chunks</b> of a fixed length, here 160 ms, and decode each as soon as it is complete. Switch between the two.
          </p>
          <p>Letters now appear early. But a tone split by a chunk edge sounds like two half tones: about 30% of letters come out wrong over 40 test clips.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Switch · offline / 160 ms chunks' },
        { op: '+', text: 'Window row · the blue chunk' },
        { op: '~', text: 'Chunk — → 160 ms · Left context — → 0 ms' },
      ],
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
      title: 'Guess what the past is worth',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>
            Each chunk is decoded on its own and 29.7% of letters come out wrong. Now give each step <b>left context</b>: 1.28 s of audio from before the chunk, read together with it. Only the chunk's output is kept.
          </p>
          <p>What happens to the error rate?</p>
        </>
      ),
      choices: ['Still about 30%', 'About 15%', 'Under 2%'],
      changed: [{ op: '~', text: 'Same chunks · character errors 29.7%' }],
    },
    {
      title: 'Remember what you heard',
      short: 'Memory',
      kind: 'idea',
      body: (
        <>
          <p>Errors fall from 29.7% to 1.6% on our 40 test clips. The sand bar is the left context, the blue bar the chunk. The model now hears the end of a chunk together with what came before it.</p>
          <p>The past has already arrived, so using it costs no waiting.</p>
        </>
      ),
      changed: [
        { op: '+', text: 'Sand left-context bar' },
        { op: '~', text: 'Left context 0 → 1 280 ms · errors 29.7% → 1.6%' },
      ],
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
      short: 'Peek',
      kind: 'idea',
      body: (
        <>
          <p>
            A letter that ends just after a chunk edge is still cut. So each chunk waits for a short <b>lookahead</b>, the pink dashed bar: a little future audio, read but not yet decoded.
          </p>
          <p>The same frames are decoded properly in the next step, when they are the chunk.</p>
        </>
      ),
      aside: { label: 'So', body: 'Lookahead gives the end of each chunk the context it lacked, and costs waiting time.' },
      changed: [
        { op: '+', text: 'Pink dashed lookahead bar' },
        { op: '~', text: 'Lookahead 0 → 160 ms' },
      ],
    },
    {
      title: 'Check: what the past is worth',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'left-context-worth',
        question: 'A streaming model decodes 160 ms chunks. Each step also reads 1.28 s of audio from before the chunk. What happens?',
        choices: ['Errors fall a lot, with no extra waiting', 'Errors fall a little, with 1.28 s more waiting', 'Nothing changes'],
        answer: 0,
        explain: 'Errors fell from 29.7% to 1.6% on 40 clips. The past has already arrived, so using it costs no waiting.',
      },
    },
    {
      title: 'A fixed delay',
      short: 'Delay',
      kind: 'idea',
      body: (
        <>
          <p>A chunk's text appears only once its lookahead has arrived, so every blue delay line on the text row has the same length: lookahead plus compute.</p>
          <p>
            A sound at the start of a chunk also waits for the rest of it. The <b>latency</b>, from a sound to its text, is on average half a chunk plus the lookahead plus compute.
          </p>
        </>
      ),
      changed: [
        { op: '~', text: 'Chunk 160 → 320 ms' },
        { op: '+', text: 'Best, average and worst delay' },
      ],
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
      short: 'Trade-off',
      kind: 'try',
      body: (
        <>
          <p>Drag the chunk and the lookahead, and switch the left context. Every number comes from running <code>sfs.streaming</code> on 40 test clips; the plot draws errors against delay.</p>
          <p>Find the smallest delay that still writes “badcebad”. Then turn the left context off and try again.</p>
        </>
      ),
      aside: { label: 'So', body: 'Short chunks answer fast and make more mistakes. Context, behind or ahead, buys the accuracy back.' },
      changed: [
        { op: '+', text: 'Chunk and lookahead sliders · left-context switch' },
        { op: '+', text: 'Errors-against-delay plot, one line per lookahead' },
      ],
    },
    {
      title: 'Recompute or cache',
      short: 'Cost',
      kind: 'idea',
      body: (
        <>
          <p>Our recogniser recomputes: every step runs the encoder over the whole left context again, the blue block. That works with any model, but the same frames are processed many times.</p>
          <p>
            A <b>cache</b>, the pink block, keeps each layer's results for the past and computes only new frames. It is right only if the model was trained never to look past its lookahead.
          </p>
        </>
      ),
      changed: [
        { op: '-', text: 'Timeline' },
        { op: '+', text: 'Frames per second of audio · offline, recompute, cache blocks' },
      ],
    },
    {
      title: 'A real streaming model',
      short: 'Nemotron',
      kind: 'case',
      body: (
        <>
          <p>NVIDIA's nemotron-3.5-asr-streaming-0.6b uses a cache-aware streaming encoder: a FastConformer trained to work chunk by chunk.</p>
          <p>On FLEURS Hindi, with the language given, its word error rate is 8.13 with 80 ms chunks and 6.81 with 1.12 s chunks: the same trade you just explored.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>Both numbers are NVIDIA's, from its model card: <Cite bare to={['models:N1']} />.</> },
      changed: [
        { op: '-', text: 'Frame blocks' },
        { op: '+', text: 'Hindi WER · 80 ms and 1.12 s chunks' },
      ],
    },
    {
      title: 'Check: the price of a short delay',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'shorter-delay-trade',
        question: 'You shrink a streaming model’s chunks so text appears sooner. What do you trade for the shorter delay?',
        choices: ['More errors', 'Nothing', 'More words written per second'],
        answer: 0,
        explain: 'Short chunks answer fast and make more mistakes. nemotron scored 8.13 WER on FLEURS Hindi with 80 ms chunks and 6.81 with 1.12 s.',
      },
    },
    {
      title: 'Hear around each chunk',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>The myth broke: with chunks, letters appeared before the speaker stopped, not at 1.3 s.</li>
          <li>Chunks alone got 29.7% of letters wrong; sand left context cut that to 1.6%.</li>
          <li>The pink lookahead fixed letters cut at a chunk's edge, at the cost of waiting.</li>
          <li>Every blue delay line had the same length: a fixed delay.</li>
          <li>Recompute redid the past each step; a cache needs a model trained to stream.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
