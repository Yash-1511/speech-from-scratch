"""Smaller and faster: int8 weights and ONNX.

A trained model stores every weight as a 32-bit float. Two tricks make it
cheaper to ship:

int8 quantization
    Store each weight matrix as 8-bit integers plus one float scale:
    `w ≈ scale * q` with `q` in -128..127 and `scale = max|w| / 127`. The
    file shrinks about 4x and matrix multiplies run on fast integer units.
    "Dynamic" quantization converts the weights once, ahead of time, and the
    activations on the fly for each input, so it needs no calibration data.
    Only `nn.Linear` layers are converted; in a Conformer they hold most of
    the weights (feed-forward and attention).

ONNX
    A file format for the computation graph itself, so a model trained in
    PyTorch runs in another engine (here onnxruntime) with no Python model
    code at all. onnxruntime has its own int8 pass for the exported graph.

`compare_variants` measures size, speed and accuracy of all four on one
manifest; `measure_variants` measures size and speed of a real-sized
untrained model. Lesson m10-l02 shows both tables.

The exported graph takes any batch size and any number of frames, like the
PyTorch model. `export_onnx(..., dynamic=False)` fixes both instead: batch 1
and exactly `frames` frames, with a `lengths` input marking how many are
real and shorter inputs zero-padded. Fixed windows are what a streaming
server feeds the model anyway, and some engines run a fixed graph faster.

Used by lessons:
    m10-l02 quantization   quantize_int8, quantize_weights, export_onnx, quantize_onnx, OnnxCTC,
                           build_variants, measure_variants, compare_variants
"""

from __future__ import annotations

import io
import time
from pathlib import Path

import numpy as np
import torch
from torch import nn

from .audio import load_audio, wave_to_features
from .ctc import greedy_decode
from .data import read_manifest
from .metrics import corpus_counts
from .models import CTCModel
from .transcribe import LoadedModel


def quantize_weights(w: torch.Tensor, bits: int = 8) -> tuple[torch.Tensor, float]:
    """Symmetric per-tensor quantization: integers `q` and a `scale` with `w ≈ scale * q`.

    The arithmetic behind int8, for any bit width, so a notebook can plot
    the error as `bits` shrinks.
    """
    levels = 2 ** (bits - 1) - 1
    scale = w.abs().max().item() / levels
    q = torch.clamp(torch.round(w / scale), -levels - 1, levels)
    return q, scale


def quantize_int8(model: nn.Module) -> nn.Module:
    """A copy of `model` with every `nn.Linear` stored as int8 (PyTorch dynamic quantization, CPU only).

    `torch.ao.quantization` is deprecated in favour of the separate `torchao`
    package, but still ships with PyTorch and needs nothing extra installed.
    """
    if torch.backends.quantized.engine == "none":            # Arm builds (Apple silicon) start with none selected
        torch.backends.quantized.engine = "qnnpack"
    return torch.ao.quantization.quantize_dynamic(model, {nn.Linear}, dtype=torch.qint8)


def state_dict_bytes(model: nn.Module) -> int:
    """How big the weights are once saved with `torch.save`."""
    buf = io.BytesIO()
    torch.save(model.state_dict(), buf)
    return buf.tell()


def onnx_bytes(path: str | Path) -> int:
    """Size of an ONNX model, including its external-data file if it has one."""
    path = Path(path)
    data = path.with_name(path.name + ".data")
    return path.stat().st_size + (data.stat().st_size if data.exists() else 0)


class _ExportWrapper(nn.Module):
    def __init__(self, model: CTCModel):
        super().__init__()
        self.model = model

    def forward(self, features: torch.Tensor, lengths: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        return self.model(features, lengths)


def export_onnx(model: CTCModel, path: str | Path, n_mels: int, frames: int = 400, dynamic: bool = True) -> Path:
    """Write a CTC model as ONNX: `features [batch, time, n_mels]`, `lengths [batch]` → `log_probs`, `out_lengths`.

    With `dynamic=False` the graph is fixed to `features [1, frames, n_mels]`.
    Otherwise `frames` is only the length of the example traced during export.
    """
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    example = (torch.zeros(1, frames, n_mels), torch.tensor([frames]))
    dynamic_shapes = None
    if dynamic:
        batch, time = torch.export.Dim("batch"), torch.export.Dim("time")
        dynamic_shapes = {"features": {0: batch, 1: time}, "lengths": {0: batch}}
    program = torch.onnx.export(_ExportWrapper(model.cpu().eval()).eval(), example, dynamo=True,
                                input_names=["features", "lengths"], output_names=["log_probs", "out_lengths"],
                                dynamic_shapes=dynamic_shapes, verbose=False)
    program.save(str(path))
    return path


def quantize_onnx(src: str | Path, dst: str | Path) -> Path:
    """onnxruntime's dynamic int8 pass over an exported model (weights int8, activations per input)."""
    from onnxruntime.quantization import QuantType, quantize_dynamic
    quantize_dynamic(str(src), str(dst), weight_type=QuantType.QInt8)
    return Path(dst)


class OnnxCTC:
    """Run an exported CTC model in onnxruntime with the same call as `CTCModel`.

    Takes `feats [batch, T, n_mels]` and returns `(log_probs, out_lengths)`
    as torch tensors. A fixed-window export (`frames` is a number, not None)
    takes batch 1 with `T <= frames` and pads to the exported size.
    """

    def __init__(self, path: str | Path):
        import onnxruntime as ort
        self.session = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
        time = self.session.get_inputs()[0].shape[1]
        self.frames = time if isinstance(time, int) else None

    def __call__(self, feats: torch.Tensor, lengths: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        if self.frames is None:
            log_probs, out_lengths = self.session.run(None, {"features": feats.cpu().numpy(),
                                                             "lengths": lengths.cpu().numpy()})
            return torch.from_numpy(log_probs), torch.from_numpy(out_lengths)
        t = feats.shape[1]
        if t > self.frames:
            raise ValueError(f"{t} frames is longer than the exported window of {self.frames}")
        padded = np.zeros((1, self.frames, feats.shape[2]), dtype=np.float32)
        padded[:, :t] = feats.cpu().numpy()
        log_probs, out_lengths = self.session.run(None, {"features": padded, "lengths": lengths.cpu().numpy()})
        return torch.from_numpy(log_probs), torch.from_numpy(out_lengths)


def build_variants(model: CTCModel, n_mels: int, workdir: str | Path, frames: int = 400) -> list[tuple[str, object, int]]:
    """The four ways to ship one CTC model: `(name, runner, size_in_bytes)`.

    Every runner is called like the model: `run(feats, lengths) -> (log_probs, out_lengths)`.
    """
    model = model.cpu().eval()
    if not isinstance(model, CTCModel):
        raise TypeError("only CTC models are exported")
    workdir = Path(workdir)
    fp32_onnx = export_onnx(model, workdir / "model.onnx", n_mels, frames)
    int8_onnx = quantize_onnx(fp32_onnx, workdir / "model.int8.onnx")
    int8 = quantize_int8(model)
    return [
        ("pytorch float32", model, state_dict_bytes(model)),
        ("pytorch int8", int8, state_dict_bytes(int8)),
        ("onnx float32", OnnxCTC(fp32_onnx), onnx_bytes(fp32_onnx)),
        ("onnx int8", OnnxCTC(int8_onnx), onnx_bytes(int8_onnx)),
    ]


@torch.no_grad()
def time_ms(run, feats: torch.Tensor, repeats: int = 10) -> float:
    """Average wall time of `run(feats, lengths)` in milliseconds, after one warm-up call."""
    lengths = torch.tensor([feats.shape[1]])
    run(feats, lengths)
    start = time.perf_counter()
    for _ in range(repeats):
        run(feats, lengths)
    return 1000 * (time.perf_counter() - start) / repeats


def measure_variants(model: CTCModel, n_mels: int, workdir: str | Path, frames: int = 400,
                     repeats: int = 10) -> list[dict]:
    """Size and speed of each variant on one `frames`-long window of random features (no accuracy).

    Use it on an untrained model of a real size, e.g. `build_ctc_model(30, size="tiny")`.
    """
    feats = torch.randn(1, frames, n_mels)
    return [{"name": name, "bytes": size, "ms_per_window": time_ms(run, feats, repeats)}
            for name, run, size in build_variants(model, n_mels, workdir, frames)]


def compare_variants(loaded: LoadedModel, manifest: str | Path, workdir: str | Path, frames: int = 400) -> list[dict]:
    """Size, speed, WER and CER of a trained CTC checkpoint in all four variants, on one manifest.

    Returns one row per variant: `name`, `bytes`, `ms_per_utterance`, `wer`, `cer`.
    Times are wall time on this machine: compare rows with each other, not
    with numbers from another computer.
    """
    entries = read_manifest(manifest)
    feats = [wave_to_features(load_audio(e["audio_filepath"], loaded.features.sample_rate)[0], loaded.features)[None]
             for e in entries]
    refs = [e["text"] for e in entries]
    rows = []
    for name, run, size in build_variants(loaded.model, loaded.features.n_mels, workdir, frames):
        hyps, ms = [], 0.0
        with torch.no_grad():
            for f in feats:
                lengths = torch.tensor([f.shape[1]])
                start = time.perf_counter()
                log_probs, out_lengths = run(f, lengths)
                ms += 1000 * (time.perf_counter() - start)
                ids = greedy_decode(log_probs, out_lengths, loaded.tokenizer.blank_id)[0]
                hyps.append(loaded.tokenizer.decode(ids))
        rows.append({"name": name, "bytes": size, "ms_per_utterance": ms / len(feats),
                     "wer": corpus_counts(refs, hyps, "word").rate, "cer": corpus_counts(refs, hyps, "char").rate})
    return rows
