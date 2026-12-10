"""A transcription server: one endpoint for whole files, one for live audio.

    sfs-serve --checkpoint runs/tiny-ctc/checkpoints/best.pt                 # http://127.0.0.1:8000
    sfs-serve --checkpoint ... --int8 --chunk-ms 320 --lookahead-ms 160 --demo demo

POST /transcribe   batch: upload an audio file, get its text and timings back
    curl -F file=@clip.wav http://127.0.0.1:8000/transcribe
    → {"text": "...", "audio_seconds": 3.2, "timings": {"read_ms": .., "transcribe_ms": .., "total_ms": ..},
       "real_time_factor": 0.01}

WebSocket /stream  streaming: send audio as it is recorded, get text back as it is decoded
    client → server   binary messages of 16-bit little-endian mono PCM at 16 kHz, any length;
                      then the text message "end"
    server → client   {"type": "ready", "sample_rate": 16000, "chunk_ms": .., "lookahead_ms": ..}
                      {"type": "partial", "text": .., "new_text": .., "audio_seconds": .., "decoded_seconds": ..,
                       "compute_ms": ..}       once per decoded chunk
                      {"type": "final", "text": .., "audio_seconds": .., "steps": .., "mean_compute_ms": ..}

The model is loaded once and shared; each WebSocket gets its own
`StreamingRecognizer`. Model calls run in a worker thread so one busy
stream doesn't block the others from being read.

Used by lessons:
    m10-l03 serving   create_app, sfs-serve (and demo/index.html)
"""

from __future__ import annotations

import argparse
import asyncio
import io
import time
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from fastapi import FastAPI, File, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse

from .audio import resample
from .export import quantize_int8
from .streaming import StreamingConfig, StreamingRecognizer
from .transcribe import LoadedModel, load_model, transcribe


def read_upload(data: bytes, sample_rate: int) -> torch.Tensor:
    """Decode an uploaded audio file (any libsndfile format) to a mono float tensor at `sample_rate`."""
    samples, sr = sf.read(io.BytesIO(data), dtype="float32", always_2d=True)
    wave = torch.from_numpy(samples.mean(axis=1))
    return resample(wave, sr, sample_rate) if sr != sample_rate else wave


def pcm16_to_float(data: bytes) -> torch.Tensor:
    """16-bit little-endian PCM bytes to floats in [-1, 1]."""
    return torch.from_numpy(np.frombuffer(data, dtype="<i2").astype(np.float32) / 32768.0)


def create_app(loaded: LoadedModel, stream_cfg: StreamingConfig | None = None,
               demo_dir: str | Path | None = None) -> FastAPI:
    """The FastAPI app around one loaded model. `demo_dir` serves `demo/index.html` at `/`."""
    stream_cfg = stream_cfg or StreamingConfig()
    sample_rate = loaded.features.sample_rate
    app = FastAPI(title="sfs speech-to-text")

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok", "model": type(loaded.model).__name__, "sample_rate": sample_rate}

    @app.post("/transcribe")
    def transcribe_file(file: UploadFile = File(...)) -> dict:
        start = time.perf_counter()
        wave = read_upload(file.file.read(), sample_rate)
        read_done = time.perf_counter()
        text = transcribe(loaded, wave)
        end = time.perf_counter()
        audio_seconds = wave.shape[0] / sample_rate
        return {
            "text": text,
            "audio_seconds": audio_seconds,
            "timings": {"read_ms": 1000 * (read_done - start), "transcribe_ms": 1000 * (end - read_done),
                        "total_ms": 1000 * (end - start)},
            "real_time_factor": (end - read_done) / max(audio_seconds, 1e-9),
        }

    @app.websocket("/stream")
    async def stream(ws: WebSocket) -> None:
        await ws.accept()
        rec = StreamingRecognizer(loaded, stream_cfg)
        await ws.send_json({"type": "ready", "sample_rate": sample_rate, "chunk_ms": stream_cfg.chunk_ms,
                            "lookahead_ms": stream_cfg.lookahead_ms})
        try:
            while True:
                message = await ws.receive()
                if message["type"] == "websocket.disconnect":
                    return
                if message.get("bytes") is not None:
                    steps = await asyncio.to_thread(rec.push, pcm16_to_float(message["bytes"]))
                elif message.get("text") == "end":
                    steps = await asyncio.to_thread(rec.finish)
                else:
                    continue
                for s in steps:
                    await ws.send_json({"type": "partial", "text": s.text, "new_text": s.new_text,
                                        "audio_seconds": s.audio_seconds, "decoded_seconds": s.decoded_seconds,
                                        "compute_ms": s.compute_ms})
                if message.get("text") == "end":
                    break
        except WebSocketDisconnect:
            return
        steps = rec.results
        await ws.send_json({"type": "final", "text": rec.text, "audio_seconds": rec.received / sample_rate,
                            "steps": len(steps),
                            "mean_compute_ms": sum(s.compute_ms for s in steps) / max(len(steps), 1)})
        await ws.close()

    if demo_dir is not None:
        page = Path(demo_dir) / "index.html"

        @app.get("/")
        def demo() -> FileResponse:
            return FileResponse(page)

    return app


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Serve an sfs checkpoint over HTTP and WebSocket.")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--device", default="cpu")
    parser.add_argument("--int8", action="store_true", help="quantize Linear layers to int8 (CPU only)")
    parser.add_argument("--chunk-ms", type=int, default=320)
    parser.add_argument("--left-ms", type=int, default=1280)
    parser.add_argument("--lookahead-ms", type=int, default=160)
    parser.add_argument("--demo", help="folder holding the demo index.html, served at /")
    args = parser.parse_args(argv)

    import uvicorn
    loaded = load_model(args.checkpoint, args.device)
    if args.int8:
        if loaded.device.type != "cpu":
            parser.error("--int8 runs on CPU only; add --device cpu")
        loaded.model = quantize_int8(loaded.model)
    cfg = StreamingConfig(args.chunk_ms, args.left_ms, args.lookahead_ms)
    uvicorn.run(create_app(loaded, cfg, args.demo), host=args.host, port=args.port)


if __name__ == "__main__":
    main()
