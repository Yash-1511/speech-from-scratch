"""Write the measurements the module 10 lessons draw from. Every number comes from running sfs.

    uv run --extra serve python site/src/lessons/ship/_shared/make_data.py

Trains the tone-alphabet CTC model (about 30 s on a laptop CPU), then measures
streaming accuracy and compute over a grid of window sizes, the four export
variants, and the /transcribe endpoint. Times depend on the machine, so the
file records which one ran it.
"""

from __future__ import annotations

import json
import platform
import random
import tempfile
import time
from pathlib import Path

import torch

from sfs.audio import load_audio
from sfs.data import read_manifest
from sfs.export import compare_variants, measure_variants
from sfs.metrics import corpus_counts
from sfs.models import build_ctc_model, count_parameters
from sfs.streaming import StreamingConfig, simulate_stream
from sfs.synthetic import ALPHABET, FREQS, make_tone_corpus, tone_training_config
from sfs.train import train
from sfs.transcribe import load_model, transcribe

HERE = Path(__file__).resolve().parent
CHUNKS = [80, 160, 240, 320, 480, 640, 960]
LOOKAHEADS = [0, 80, 160, 320]
LEFTS = [0, 320, 1280]


def write_ts(path: Path, name: str, value) -> None:
    path.write_text("// Written by ship/_shared/make_data.py from real sfs runs. Do not edit by hand.\n"
                    f"export const {name} = {json.dumps(value, indent=1)} as const\n")


def example_utterance(rng: random.Random) -> tuple[torch.Tensor, list[dict]]:
    """A tone utterance with its letter timings, rebuilt the way sfs.synthetic builds one."""
    sr, text = 16000, "badcebad"
    pieces, segs, t = [torch.zeros(int(sr * 0.05))], [], 0.05
    for ch in text:
        n = int(sr * rng.uniform(0.09, 0.14))
        x = torch.arange(n) / sr
        env = torch.hann_window(n, periodic=False) ** 0.3
        pieces.append(0.4 * env * torch.sin(2 * torch.pi * FREQS[ALPHABET.index(ch)] * x))
        segs.append({"letter": ch, "start": round(t, 4), "end": round(t + n / sr, 4)})
        gap = int(sr * rng.uniform(0.03, 0.06))
        pieces.append(torch.zeros(gap))
        t += (n + gap) / sr
    wave = torch.cat(pieces)
    return wave + 0.005 * torch.randn(wave.shape, generator=torch.Generator().manual_seed(0)), segs


def main() -> None:
    torch.manual_seed(0)
    work = Path(tempfile.mkdtemp(prefix="sfs-m10-"))
    train_manifest = make_tone_corpus(work / "train", 240, seed=10)
    test_manifest = make_tone_corpus(work / "test", 40, seed=20)
    train(tone_training_config(work / "run", train_manifest, test_manifest, max_steps=300))
    loaded = load_model(work / "run" / "checkpoints" / "last.pt", device="cpu")
    entries = read_manifest(test_manifest)
    waves = [load_audio(e["audio_filepath"], 16000)[0] for e in entries]
    refs = [e["text"] for e in entries]
    offline = [transcribe(loaded, w) for w in waves]
    machine = f"{platform.machine()} {platform.system()}, {torch.get_num_threads()} threads, PyTorch {torch.__version__}"

    # Streaming: accuracy and compute for every window setting, plus one utterance step by step.
    wave, segs = example_utterance(random.Random(4))
    grid, examples = [], {}
    for left in LEFTS:
        for chunk in CHUNKS:
            for look in LOOKAHEADS:
                cfg = StreamingConfig(chunk, left, look)
                reports = [simulate_stream(loaded, w, cfg) for w in waves]
                hyps = [r.text for r in reports]
                steps = sum(len(r.steps) for r in reports)
                seconds = sum(w.shape[0] for w in waves) / 16000
                grid.append({"chunk": chunk, "lookahead": look, "left": left,
                             "cer": round(corpus_counts(refs, hyps, "char").rate, 4),
                             "sameAsOffline": sum(h == o for h, o in zip(hyps, offline)),
                             "computeMsPerStep": round(sum(s.compute_ms for r in reports for s in r.steps) / steps, 2),
                             "computeMsPerAudioSecond": round(sum(s.compute_ms for r in reports for s in r.steps) / seconds, 1)})
                ex = simulate_stream(loaded, wave, cfg, piece_ms=10)
                examples[f"{chunk}/{look}/{left}"] = [[round(s.audio_seconds, 3), round(s.decoded_seconds, 3), s.new_text]
                                                      for s in ex.steps]
    streaming = {"machine": machine, "utterances": len(waves), "offlineCer": corpus_counts(refs, offline, "char").rate,
                 "chunks": CHUNKS, "lookaheads": LOOKAHEADS, "lefts": LEFTS, "grid": grid,
                 "example": {"text": "badcebad", "seconds": round(wave.shape[0] / 16000, 3), "letters": segs,
                             "steps": examples}}
    write_ts(HERE.parent / "streaming" / "measured.ts", "MEASURED", streaming)

    # Quantization: one real weight matrix, and size/speed/accuracy of the four variants.
    attn_q = loaded.model.encoder.layers[0].attn.q.weight.detach()
    tiny = build_ctc_model(30, n_mels=80, size="tiny").eval()
    tiny_rows = measure_variants(tiny, 80, work / "tiny", frames=400, repeats=20)
    tone_rows = compare_variants(loaded, test_manifest, work / "tone", frames=200)
    quant = {"machine": machine,
             "weights": [round(v, 4) for v in attn_q.flatten().tolist()],
             "weightsName": "encoder layer 1, attention query weights (64 x 64), tone model",
             "tinyParams": count_parameters(tiny),
             "tiny": [{"name": r["name"], "mb": round(r["bytes"] / 1e6, 2), "ms": round(r["ms_per_window"], 2)}
                      for r in tiny_rows],
             "tone": [{"name": r["name"], "mb": round(r["bytes"] / 1e6, 3), "ms": round(r["ms_per_utterance"], 2),
                       "wer": round(r["wer"], 4), "cer": round(r["cer"], 4)} for r in tone_rows]}
    write_ts(HERE.parent / "quantization" / "measured.ts", "MEASURED", quant)

    # Serving: the /transcribe endpoint on the test clips, in-process.
    from fastapi.testclient import TestClient
    from sfs.serve import create_app
    client = TestClient(create_app(loaded))
    timings = []
    for e in entries[:20]:
        data = Path(e["audio_filepath"]).read_bytes()
        body = client.post("/transcribe", files={"file": ("clip.wav", data, "audio/wav")}).json()
        timings.append(body)
    tiny_ms = next(r["ms_per_window"] for r in tiny_rows if r["name"] == "pytorch float32")
    serving = {"machine": machine,
               "clips": len(timings),
               "meanAudioSeconds": round(sum(t["audio_seconds"] for t in timings) / len(timings), 3),
               "meanTotalMs": round(sum(t["timings"]["total_ms"] for t in timings) / len(timings), 2),
               "meanTranscribeMs": round(sum(t["timings"]["transcribe_ms"] for t in timings) / len(timings), 2),
               "toneRtfx": round(sum(t["audio_seconds"] for t in timings) / sum(t["timings"]["transcribe_ms"] / 1000 for t in timings)),
               "tinyRtfx": round(4.0 / (tiny_ms / 1000))}
    write_ts(HERE.parent / "serving" / "measured.ts", "MEASURED", serving)
    print(json.dumps(serving, indent=1))
    print(json.dumps(quant["tiny"], indent=1), json.dumps(quant["tone"], indent=1))


if __name__ == "__main__":
    start = time.time()
    main()
    print(f"done in {time.time() - start:.0f} s")
