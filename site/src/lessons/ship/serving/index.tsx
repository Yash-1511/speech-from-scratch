import type { Lesson } from '../../../engine/types'
import { Cite } from '../../../ui'
import { ServingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, guess, cliffhanger) come from docs/STORY.md, chapter 10.3.
const lesson: Lesson = {
  id: 'm10-l03',
  title: 'Serving and a demo app',
  summary: 'Put the model behind an API for files and live audio, estimate what an hour of audio costs, and use it from a browser.',
  mystery: 'Your model sits on your laptop where nobody can reach it. How does your phone’s hello get to it and come back as text?',
  cliffhanger: 'You followed one hello from air to text, through a model you built. Whose voice, in which language, will your model hear next?',
  minutes: 15,
  level: 'intermediate',
  notebook: 'notebooks/m10-l03-serving.ipynb',
  youWillLearn: [
    'What a server and an API are',
    'How a batch request differs from a streaming connection',
    'What the real-time factor measures',
    'How to estimate the cost of an hour of audio',
    'How a browser sends live audio to the server',
  ],
  readouts: [
    { id: 'rtfx', label: 'RTFx', value: '—', tone: 'blue' },
    { id: 'price', label: 'GPU price', value: '—', tone: 'green' },
    { id: 'cost', label: 'Per audio hour', value: '—', tone: 'orange' },
  ],
  legend: [
    { label: 'blue · audio in', tone: 'blue', shape: 'square' },
    { label: 'pink · text back', tone: 'pink' },
    { label: 'green · the API server', tone: 'green', shape: 'square' },
  ],
  Stage: ServingStage,
  steps: [
    {
      title: 'A model nobody can reach',
      short: 'No way in',
      kind: 'problem',
      body: (
        <>
          <p>How does your hello, said into a phone app, reach <code>best.pt</code>? In the figure, a faded server marked “?” sits between the phone app and the model: nothing joins them. The model is a file and some Python on one computer.</p>
          <p>
            A <b>server</b> is a program that waits for requests over the network and answers them. The set of requests it accepts is its API.
          </p>
        </>
      ),
      changed: [{ op: '+', text: 'Phone app, browser, ?, model' }],
    },
    {
      title: 'Pick how the audio arrives',
      short: 'API',
      kind: 'try',
      body: (
        <>
          <p>
            Switch between the two. A finished file goes in one HTTP POST request to <code>/transcribe</code>, and the server, built with FastAPI, sends back text and timings as JSON, here averaged over 20 tone clips.
          </p>
          <p>
            Live audio, like your hello as you say it, needs a <b>WebSocket</b>: one connection that stays open. The client sends 20 ms at a time. The server answers with “partial” messages, then a “final” one.
          </p>
        </>
      ),
      changed: [
        { op: '+', text: 'Switch · finished file / live from the mic' },
        { op: '+', text: 'Batch pipeline and JSON answer · streaming pipeline and message log' },
        { op: '~', text: 'RTFx — → 263 for the file' },
      ],
      code: {
        language: 'python',
        source: `from fastapi.testclient import TestClient
from sfs.serve import create_app

client = TestClient(create_app(loaded))   # the app, in this process
with open("clip.wav", "rb") as f:
    r = client.post("/transcribe", files={"file": f})
print(r.json()["text"], r.json()["timings"])`,
        highlight: [6],
      },
    },
    {
      title: 'Batch or streaming?',
      short: 'Compare',
      kind: 'try',
      body: (
        <>
          <p>Switch between the two APIs and watch when the text appears for the same word.</p>
          <p>Batch waits for the whole recording and answers once. Streaming answers chunk by chunk, a fixed delay behind the speaker, with many small messages.</p>
        </>
      ),
      aside: { label: 'So', body: 'Use batch for finished recordings, and streaming when someone is waiting for the words as they speak.' },
      changed: [
        { op: '-', text: 'Pipelines' },
        { op: '+', text: 'API switch · batch / streaming' },
        { op: '+', text: 'Timeline of when text appears' },
      ],
      code: {
        language: 'python',
        source: `with client.websocket_connect("/stream") as ws:
    print(ws.receive_json())             # {"type": "ready", ...}
    for piece in pcm16_pieces(wave):     # 640 bytes = 20 ms
        ws.send_bytes(piece)
    ws.send_text("end")
    # then read "partial" messages until "final"`,
        highlight: [4, 5],
      },
    },
    {
      title: 'How fast is fast enough?',
      short: 'RTFx',
      kind: 'idea',
      body: (
        <>
          <p>
            <b>RTFx</b> is seconds of audio transcribed per second of compute. The blue bars are ours, on a laptop CPU; the pink bars are leaderboard models on a GPU. An RTFx of 100 means one second of work for 100 seconds of speech.
          </p>
          <p>A streaming server needs an RTFx above 1 for each stream, or it falls behind.</p>
        </>
      ),
      aside: { label: 'Good to know', body: <>The RTFx figures are from the <Cite bare to={['leaderboard:L1']} />, which does not name its GPU.</> },
      changed: [
        { op: '-', text: 'Timeline' },
        { op: '+', text: 'RTFx bars, log scale · 2 ours, 3 leaderboard' },
        { op: '~', text: 'RTFx — → 263' },
      ],
    },
    {
      title: 'Guess what an hour of audio costs',
      short: 'Predict',
      kind: 'predict',
      body: (
        <>
          <p>An RTX 4090 rents for $0.34 an hour. Parakeet v3 runs at an RTFx of 6 322, and say the GPU is busy half the time.</p>
          <p>Roughly what does it cost to transcribe one hour of audio?</p>
        </>
      ),
      choices: ['About $1', 'About 10 cents', 'Less than a tenth of a cent'],
      changed: [
        { op: '-', text: 'RTFx bars' },
        { op: '+', text: 'Inputs · price, RTFx, busy time' },
        { op: '~', text: 'RTFx 263 → 6 322 · GPU price — → $0.34/h' },
      ],
    },
    {
      title: 'What an hour of audio costs',
      short: 'Cost',
      kind: 'try',
      body: (
        <>
          <p>About a hundredth of a cent. In one hour the GPU transcribes RTFx × busy share hours of audio, so cost per audio hour is the price divided by that.</p>
          <p>Pick a GPU, a model and a busy share. The blue bar is the <b>estimate</b> for one hour, not a quote: the RTFx came from an unnamed GPU, so changing the GPU here changes only the price.</p>
        </>
      ),
      aside: { label: 'Watch out', body: 'A streaming server must answer each stream as audio arrives, so it sits idle more. Idle time is what makes streaming dearer.' },
      changed: [
        { op: '+', text: 'GPU, tier, model and busy-time controls' },
        { op: '+', text: 'Cost bars · 1 hour and 1 000 hours' },
        { op: '~', text: 'Per audio hour — → $0.00011' },
      ],
    },
    {
      title: 'Check: live captions',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'live-caption-api',
        question: 'You want captions to appear while someone is still talking. Which kind of API do you use?',
        choices: ['Batch: POST the finished file', 'Streaming: an open WebSocket', 'Either, they give text at the same time'],
        answer: 1,
        explain: 'Batch answers once, after the whole recording. Streaming answers chunk by chunk, a fixed delay behind the speaker.',
      },
    },
    {
      title: 'The browser does the recording',
      short: 'Browser',
      kind: 'idea',
      body: (
        <>
          <p>
            <code>demo/index.html</code> is one static page. It asks for the microphone, shrinks the browser's 48 kHz audio to 16 kHz 16-bit samples, and sends 640 bytes over the WebSocket every 20 ms.
          </p>
          <p>Run the command below and open <code>http://127.0.0.1:8000</code>. Grey text is partial, dark text is final.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Cost estimate' },
        { op: '+', text: 'Browser pipeline · mic to WebSocket' },
      ],
      code: {
        language: 'text',
        source: `uv sync --extra serve
uv run sfs-serve --checkpoint runs/tiny-ctc/checkpoints/best.pt --demo demo
# open http://127.0.0.1:8000 and press Start recording`,
        highlight: [2],
      },
    },
    {
      title: 'Wrap it, stream it, price it',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Server: the faded “?” server became an API.</li>
          <li>Batch: one POST, one JSON answer with text and timings.</li>
          <li>Streaming: the WebSocket log filled with partial messages, then a final one.</li>
          <li>RTFx: our laptop models ran at 158 and 263; Parakeet at 6 322.</li>
          <li>Cost: about $0.00011 per audio hour on a 4090, an estimate until you measure.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
