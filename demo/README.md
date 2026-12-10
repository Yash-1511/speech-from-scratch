# Live transcription demo

One static page, `index.html`, records from your microphone and streams the audio to `sfs-serve` over a WebSocket. Grey text is still being decoded, dark text is final. The page also shows the delay and the compute time per chunk. Lesson m10-l03 (serving) explains each piece.

## Run it

You need a checkpoint. The quickest one is the tone-alphabet model, which trains on a laptop CPU in under a minute (see `notebooks/m10-l03-serving.ipynb`). It only knows five tones, not speech. For real words, use a checkpoint from `recipes/tiny-ctc`.

```bash
uv sync --extra serve
uv run sfs-serve --checkpoint runs/tiny-ctc/checkpoints/best.pt --demo demo
```

Then open http://127.0.0.1:8000/ and press **Start recording**. The browser asks for the microphone the first time. Browsers only allow the microphone on `localhost`, `127.0.0.1` or HTTPS pages. So open the page through the server as above, not from another machine on plain HTTP.

Useful flags:

| Flag | Default | What it changes |
|---|---|---|
| `--chunk-ms` | 320 | Audio decoded per step. Smaller means text sooner and more compute per second of audio. |
| `--lookahead-ms` | 160 | Future audio each chunk waits for. Adds to the delay, helps accuracy at chunk edges. |
| `--left-ms` | 1280 | Past audio recomputed as context for each chunk. |
| `--int8` | off | Store the Linear layers as int8: a smaller model. Whether it is faster depends on your CPU. |
| `--port` | 8000 | Where to listen. |

You can also open `index.html` straight from disk and type the server address into the page. It defaults to `ws://127.0.0.1:8000/stream`.

## The protocol

Every 20 ms the page sends one binary WebSocket message of 16-bit little-endian mono PCM at 16 kHz. When you press Stop it sends the text message `end`. The server answers with JSON: one `ready` message, a `partial` message per decoded chunk, and a `final` message. `sfs/serve.py` documents every field.

The browser records at 44.1 or 48 kHz. The page averages each group of input samples that falls inside one 16 kHz sample. That is a simple low-pass filter and downsampler in one pass.

## Files

- `index.html`: the whole demo. No build step and no dependencies.
