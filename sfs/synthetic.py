"""Synthetic "speech" for tests and notebooks: a 5-letter alphabet spoken in tones.

Each letter of "abcde" is a sine tone at its own frequency, with short
silences between letters. A model has to learn the same two things it learns
from real speech: which frequency pattern is which symbol, and where one
symbol ends and the next begins. It trains in seconds on a laptop CPU, so
lessons can train a real model end to end without downloading anything.

Used by lessons:
    m04-l04 transducer        make_tone_corpus
    m04-l05 tdt               make_tone_corpus, tone_utterance (long pauses)
    m04-l06 encoder-decoder   tone_utterance
    m04-l04/l05               tone_training_config (a tiny model that trains on CPU in under a minute)
    (and the test suite)
"""

from __future__ import annotations

import random
from pathlib import Path

import torch

from .audio import save_audio
from .data import manifest_entry, write_manifest

ALPHABET = "abcde"
FREQS = [400.0, 700.0, 1100.0, 1700.0, 2600.0]
SAMPLE_RATE = 16000


def tone_utterance(text: str, rng: random.Random, gap: tuple[float, float] = (0.03, 0.06),
                   letter: tuple[float, float] = (0.09, 0.14), noise: float = 0.005) -> torch.Tensor:
    """One utterance: a tone per letter of `text`, `gap` seconds of silence between letters."""
    sr = SAMPLE_RATE
    pieces = [torch.zeros(int(sr * rng.uniform(0.03, 0.08)))]
    for ch in text:
        n = int(sr * rng.uniform(*letter))
        t = torch.arange(n) / sr
        envelope = torch.hann_window(n, periodic=False) ** 0.3
        pieces.append(0.4 * envelope * torch.sin(2 * torch.pi * FREQS[ALPHABET.index(ch)] * t + rng.uniform(0, 6.28)))
        pieces.append(torch.zeros(int(sr * rng.uniform(*gap))))
    wave = torch.cat(pieces)
    g = torch.Generator().manual_seed(rng.randint(0, 2**31))
    return wave + noise * torch.randn(wave.shape, generator=g)


def make_tone_corpus(folder: str | Path, n: int, seed: int, min_len: int = 3, max_len: int = 6,
                     gap: tuple[float, float] = (0.03, 0.06)) -> Path:
    """Write `n` random tone utterances as WAV files plus `manifest.jsonl`; return the manifest path."""
    folder = Path(folder)
    rng = random.Random(seed)
    folder.mkdir(parents=True, exist_ok=True)
    entries = []
    for i in range(n):
        text = "".join(rng.choice(ALPHABET) for _ in range(rng.randint(min_len, max_len)))
        wave = tone_utterance(text, rng, gap=gap)
        path = folder / f"utt{i:04d}.wav"
        save_audio(path, wave, SAMPLE_RATE)
        entries.append(manifest_entry(path, text, lang="tone", duration=wave.shape[0] / SAMPLE_RATE))
    write_manifest(folder / "manifest.jsonl", entries)
    return folder / "manifest.jsonl"


def tone_training_config(run_dir: str | Path, train_manifest: str | Path, val_manifest: str | Path,
                         decoder: str = "ctc", max_steps: int = 300, durations=None, **overrides) -> dict:
    """A `sfs.train` config for a tiny model on the tone alphabet, CPU only.

    `decoder` is `ctc`, `rnnt` or `tdt`. Extra keyword arguments are dotted
    config overrides, e.g. `**{"optim.lr": 0.001}`.
    """
    from .train import load_config
    items = {
        "run_dir": run_dir, "data.train_manifest": train_manifest, "data.val_manifest": val_manifest,
        "data.num_workers": 0, "data.batch_size": 16, "data.batch_seconds": None, "device": "cpu", "seed": 0,
        "features.n_mels": 40, "model.decoder": decoder, "model.d_model": 64, "model.n_layers": 2,
        "model.n_heads": 4, "model.conv_kernel": 15, "model.dropout": 0.0, "model.subsampling": 8,
        "augment.spec_augment": None, "optim.lr": 0.003, "optim.warmup_steps": 20, "optim.max_steps": max_steps,
        "log_every": 50, "eval_every": max_steps, "save_every": max_steps,
    }
    if decoder != "ctc":
        items.update({"model.pred_dim": 128, "model.joint_dim": 128})
    if durations is not None:
        items["model.durations"] = list(durations)
    items.update(overrides)
    cfg = load_config()
    for key, value in items.items():
        node = cfg
        *parents, leaf = key.split(".")
        for p in parents:
            node = node[p]
        node[leaf] = str(value) if isinstance(value, Path) else value
    return cfg
