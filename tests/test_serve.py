import io
import random

import numpy as np
import pytest
import soundfile as sf
import torch

pytest.importorskip("fastapi")

from fastapi.testclient import TestClient

from sfs.audio import FeatureConfig, resample
from sfs.models import build_ctc_model
from sfs.serve import create_app, main, pcm16_to_float, read_upload
from sfs.streaming import StreamingConfig, simulate_stream
from sfs.synthetic import tone_utterance
from sfs.text import CharTokenizer
from sfs.train import load_config
from sfs.transcribe import LoadedModel, transcribe


@pytest.fixture
def loaded():
    torch.manual_seed(0)
    tok = CharTokenizer("abcde")
    model = build_ctc_model(tok.vocab_size, n_mels=40, d_model=32, n_layers=2, n_heads=4, conv_kernel=7,
                            dropout=0.0, subsampling=8)
    return LoadedModel(model.eval(), tok, FeatureConfig(n_mels=40), torch.device("cpu"))


def wav_bytes(wave, sr=16000):
    buf = io.BytesIO()
    sf.write(buf, wave.numpy(), sr, format="WAV", subtype="FLOAT")
    return buf.getvalue()


def pcm16(wave):
    return (wave.clamp(-1, 1) * 32767).round().to(torch.int16).numpy().astype("<i2").tobytes()


def test_audio_helpers():
    wave = tone_utterance("abc", random.Random(0))
    assert torch.allclose(read_upload(wav_bytes(wave), 16000), wave, atol=1e-6)
    assert read_upload(wav_bytes(resample(wave, 16000, 8000), 8000), 16000).shape[0] == pytest.approx(wave.shape[0], abs=2)
    assert torch.allclose(pcm16_to_float(pcm16(wave)), wave, atol=1 / 32768 + 1e-6)


def test_health_and_transcribe(loaded):
    client = TestClient(create_app(loaded))
    assert client.get("/health").json()["sample_rate"] == 16000
    wave = tone_utterance("abcde", random.Random(1))
    r = client.post("/transcribe", files={"file": ("clip.wav", wav_bytes(wave), "audio/wav")})
    assert r.status_code == 200
    body = r.json()
    assert body["text"] == transcribe(loaded, wave)
    assert body["audio_seconds"] == pytest.approx(wave.shape[0] / 16000)
    assert body["timings"]["total_ms"] >= body["timings"]["transcribe_ms"] > 0
    assert body["real_time_factor"] > 0


def test_stream_sends_partials_then_final(loaded):
    cfg = StreamingConfig(chunk_ms=160, left_ms=640, lookahead_ms=80)
    client = TestClient(create_app(loaded, cfg))
    wave = pcm16_to_float(pcm16(tone_utterance("abcdeabcde", random.Random(2))))
    messages = []
    with client.websocket_connect("/stream") as ws:
        assert ws.receive_json() == {"type": "ready", "sample_rate": 16000, "chunk_ms": 160, "lookahead_ms": 80}
        for i in range(0, wave.shape[0], 320):                       # 20 ms pieces, like a microphone
            ws.send_bytes(pcm16(wave[i: i + 320]))
        ws.send_text("end")
        while True:
            m = ws.receive_json()
            messages.append(m)
            if m["type"] == "final":
                break
    partials = [m for m in messages if m["type"] == "partial"]
    assert len(partials) >= 3
    assert all(a["decoded_seconds"] < b["decoded_seconds"] for a, b in zip(partials, partials[1:]))
    final = messages[-1]
    assert final["text"] == partials[-1]["text"] == simulate_stream(loaded, wave, cfg).text
    assert final["steps"] == len(partials)


def test_demo_page_is_served_when_asked(loaded, tmp_path):
    (tmp_path / "index.html").write_text("<h1>demo</h1>")
    assert TestClient(create_app(loaded, demo_dir=tmp_path)).get("/").text == "<h1>demo</h1>"
    assert TestClient(create_app(loaded)).get("/").status_code == 404


def test_cli_loads_checkpoint_and_starts_uvicorn(loaded, tmp_path, monkeypatch):
    cfg = load_config(None, ["features.n_mels=40", "model.d_model=32", "model.n_layers=2", "model.n_heads=4",
                             "model.conv_kernel=7", "model.dropout=0.0", "model.subsampling=8"])
    torch.save({"model": loaded.model.state_dict(), "config": cfg, "tokenizer": loaded.tokenizer.to_dict()},
               tmp_path / "ckpt.pt")
    started = {}
    import uvicorn
    monkeypatch.setattr(uvicorn, "run", lambda app, host, port: started.update(app=app, host=host, port=port))
    main(["--checkpoint", str(tmp_path / "ckpt.pt"), "--int8", "--port", "9123", "--chunk-ms", "240"])
    assert started["port"] == 9123 and started["host"] == "127.0.0.1"
    client = TestClient(started["app"])
    with client.websocket_connect("/stream") as ws:
        assert ws.receive_json()["chunk_ms"] == 240
    wave = tone_utterance("abc", random.Random(3))
    r = client.post("/transcribe", files={"file": ("clip.wav", wav_bytes(wave), "audio/wav")})
    assert r.status_code == 200 and set(r.json()["text"]) <= set("abcde ")
