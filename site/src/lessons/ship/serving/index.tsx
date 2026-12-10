import type { Lesson } from '../../../engine/types'
import { ServingStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm10-l03',
  title: 'Serving and a demo app',
  summary: 'Put the model behind an API for files and live audio, estimate what an hour of audio costs, and use it from a browser.',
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
    { id: 'rtfx', label: 'RTFx', value: '—' },
    { id: 'price', label: 'GPU price', value: '—' },
    { id: 'cost', label: 'Per audio hour', value: '—' },
  ],
  Stage: ServingStage,
  steps: [
    {
      title: 'A model nobody can reach',
      kind: 'problem',
      body: (
        <>
          <p>Your trained model is a checkpoint file and some Python on one computer. A phone app or a web page has no way to call it.</p>
          <p>
            A <b>server</b> is a program that waits for requests over the network and answers them. The set of requests it accepts is its <b>API</b>.
          </p>
        </>
      ),
      keyIdea: 'To be useful, a model needs a server around it: audio in over the network, text out.',
    },
    {
      title: 'Batch: one file, one answer',
      kind: 'concept',
      body: (
        <>
          <p>
            The simplest API takes a whole recording. The client sends the file in one HTTP <b>POST</b> request to <code>/transcribe</code>. The server runs the model and sends back the text and how long each part took.
          </p>
          <p>Our server is built with <b>FastAPI</b>, a Python library for writing web APIs. The JSON on the right is a real answer, averaged over 20 tone clips.</p>
        </>
      ),
      keyIdea: 'A batch API is a function call over the network: the whole file in, the whole text out.',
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
      title: 'Streaming: an open line',
      kind: 'concept',
      body: (
        <>
          <p>
            For live audio, the client opens a <b>WebSocket</b>: one connection that stays open, so both sides can send messages at any time.
          </p>
          <p>
            The client sends 20 ms of audio at a time. The server feeds it to the streaming recogniser from lesson 1 and sends back a <b>partial</b> message for each chunk. When the client says “end”, a <b>final</b> message closes the conversation.
          </p>
        </>
      ),
      keyIdea: 'A WebSocket lets audio flow in and text flow back over the same connection, at the same time.',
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
      title: 'Batch or streaming?',
      kind: 'try',
      body: (
        <>
          <p>Switch between the two APIs and watch when the text appears for the same word.</p>
          <p>Batch waits for the whole recording and answers once. Streaming answers chunk by chunk, a fixed delay behind the speaker, with many small messages.</p>
        </>
      ),
      keyIdea: 'Use batch for finished recordings and streaming when someone is waiting for the words as they speak.',
    },
    {
      title: 'How fast is fast enough?',
      kind: 'concept',
      body: (
        <>
          <p>
            The <b>real-time factor</b> compares compute time with audio time. <b>RTFx</b> turns it around: seconds of audio transcribed per second of compute. An RTFx of 100 means one second of work for 100 seconds of speech.
          </p>
          <p>
            A streaming server needs an RTFx above 1 for each stream, or it falls behind. The Open ASR Leaderboard lists RTFx for open models (see <code>docs/research/leaderboard.md</code>).
          </p>
        </>
      ),
      keyIdea: 'RTFx is audio seconds per compute second. Above 1 keeps up with live speech. Higher is cheaper.',
    },
    {
      title: 'What an hour of audio costs',
      kind: 'try',
      body: (
        <>
          <p>A GPU rented by the hour transcribes RTFx hours of audio in that hour, if it is busy the whole time. So the cost of one audio hour is the price divided by RTFx times the busy share.</p>
          <p>Pick a GPU, a model and a busy share. Prices are RunPod’s from <code>docs/research/compute.md</code>. The result is an <b>estimate</b>, not a quote. The RTFx comes from the leaderboard, which does not name its GPU, so changing the GPU here changes only the price.</p>
        </>
      ),
      keyIdea: 'Cost per audio hour ≈ GPU price per hour ÷ (RTFx × busy share). Idle time is what makes streaming dearer.',
    },
    {
      title: 'The demo page',
      kind: 'concept',
      body: (
        <>
          <p>
            <code>demo/index.html</code> is one static page. It asks for the microphone and turns the browser’s 48 kHz audio into 16 kHz 16-bit samples. It sends 640 bytes over the WebSocket every 20 ms.
          </p>
          <p>Run <code>sfs-serve --checkpoint best.pt --demo demo</code> and open <code>http://127.0.0.1:8000</code>. Grey text is partial, dark text is final.</p>
        </>
      ),
      keyIdea: 'The browser does the recording and resampling. The server only ever sees 16 kHz samples.',
      code: {
        language: 'text',
        source: `uv sync --extra serve
uv run sfs-serve --checkpoint runs/tiny-ctc/checkpoints/best.pt --demo demo
# open http://127.0.0.1:8000 and press Start recording`,
        highlight: [2],
      },
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A server wraps the model so other programs can reach it. Its requests are its API.</li>
            <li>Batch: POST a file to <code>/transcribe</code>, get the text and timings back.</li>
            <li>Streaming: a WebSocket carries audio in and partial and final text out.</li>
            <li>RTFx is audio seconds per compute second. It sets both whether you keep up and what you pay.</li>
            <li>Cost per audio hour is the GPU price over RTFx times busy share, and it is an estimate until you measure.</li>
          </ul>
          <p>In the notebook, start the app in-process, send it a file and a stream, and time both.</p>
        </>
      ),
      keyIdea: 'Wrap the model in an API, stream when someone is waiting, and know what each hour of audio costs.',
    },
  ],
}

export default lesson
