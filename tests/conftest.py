"""Synthetic speech for tests: each letter of a 5-symbol alphabet is a tone.

"abcde" are sine tones at five frequencies, separated by short silences, so
a model has to learn the same thing it learns from speech: which frequency
pattern is which symbol, and where one symbol ends and the next begins.
"""

import random

import pytest
import torch

from sfs.audio import save_audio
from sfs.data import manifest_entry, write_manifest

ALPHABET = "abcde"
FREQS = [400.0, 700.0, 1100.0, 1700.0, 2600.0]
SR = 16000


def tone_utterance(text: str, rng: random.Random) -> torch.Tensor:
    pieces = [torch.zeros(int(SR * rng.uniform(0.03, 0.08)))]
    for ch in text:
        n = int(SR * rng.uniform(0.09, 0.14))
        t = torch.arange(n) / SR
        envelope = torch.hann_window(n, periodic=False) ** 0.3
        pieces.append(0.4 * envelope * torch.sin(2 * torch.pi * FREQS[ALPHABET.index(ch)] * t + rng.uniform(0, 6.28)))
        pieces.append(torch.zeros(int(SR * rng.uniform(0.03, 0.06))))
    wave = torch.cat(pieces)
    g = torch.Generator().manual_seed(rng.randint(0, 2**31))
    return wave + 0.005 * torch.randn(wave.shape, generator=g)


def make_tone_corpus(folder, n: int, seed: int, min_len: int = 3, max_len: int = 6):
    """Write `n` tone utterances as WAV files plus `manifest.jsonl`; return the manifest path."""
    rng = random.Random(seed)
    folder.mkdir(parents=True, exist_ok=True)
    entries = []
    for i in range(n):
        text = "".join(rng.choice(ALPHABET) for _ in range(rng.randint(min_len, max_len)))
        wave = tone_utterance(text, rng)
        path = folder / f"utt{i:04d}.wav"
        save_audio(path, wave, SR)
        entries.append(manifest_entry(path, text, lang="tone", duration=wave.shape[0] / SR))
    write_manifest(folder / "manifest.jsonl", entries)
    return folder / "manifest.jsonl"


@pytest.fixture
def tone_corpus(tmp_path):
    return make_tone_corpus(tmp_path / "tones", 24, seed=1)
