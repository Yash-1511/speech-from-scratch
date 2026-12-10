"""From a manifest file to padded batches the model can eat.

A manifest is JSON Lines: one utterance per line. We use NeMo's field names
so the same file works with NeMo recipes later:

    {"audio_filepath": "data/raw/.../84-121123-0000.flac", "duration": 1.58, "text": "go do you hear", "lang": "en"}

`offset` (seconds into the file) is optional and also NeMo-compatible.

Used by lessons:
    m06-l02 manifests     read_manifest, write_manifest, manifest_entry, ASRDataset
    m07-l01 augmentation  spec_augment, speed_perturb, add_noise
    m07-l02 bucketing     LengthBucketSampler, collate_batch, padding_fraction
    m07-l04 multi-gpu     LengthBucketSampler(num_replicas=..., rank=...)
"""

from __future__ import annotations

import json
import math
import random
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Iterable, Iterator

import soundfile as sf
import torch
from torch.utils.data import Dataset, Sampler

from .audio import FeatureConfig, load_audio, resample, wave_to_features


# ---------------------------------------------------------------------------
# Manifests
# ---------------------------------------------------------------------------

def manifest_entry(audio_filepath: str | Path, text: str, lang: str = "en", duration: float | None = None,
                   **extra) -> dict:
    """One manifest line. Reads the file header for `duration` if not given."""
    if duration is None:
        duration = sf.info(str(audio_filepath)).duration
    return {"audio_filepath": str(audio_filepath), "duration": round(float(duration), 3), "text": text,
            "lang": lang, **extra}


def write_manifest(path: str | Path, entries: Iterable[dict]) -> int:
    """Write entries as JSON Lines (UTF-8, non-ASCII kept readable). Returns the count."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    n = 0
    with path.open("w", encoding="utf-8") as f:
        for e in entries:
            f.write(json.dumps(e, ensure_ascii=False) + "\n")
            n += 1
    return n


def read_manifest(path: str | Path, max_duration: float | None = None, min_duration: float | None = None) -> list[dict]:
    """Read a manifest, optionally dropping utterances outside a duration range.

    Relative `audio_filepath`s are resolved against the manifest's folder.
    """
    path = Path(path)
    out = []
    with path.open(encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            e = json.loads(line)
            if max_duration is not None and e["duration"] > max_duration:
                continue
            if min_duration is not None and e["duration"] < min_duration:
                continue
            if not Path(e["audio_filepath"]).is_absolute():
                e["audio_filepath"] = str((path.parent / e["audio_filepath"]).resolve())
            out.append(e)
    return out


# ---------------------------------------------------------------------------
# Waveform augmentation
# ---------------------------------------------------------------------------

def speed_perturb(wave: torch.Tensor, factor: float, sample_rate: int = 16000) -> torch.Tensor:
    """Play the clip `factor` times faster (pitch shifts too, like a tape).

    Implemented as pretending the clip was recorded at `sample_rate * factor`
    and resampling it to `sample_rate`: fewer samples, same content.
    """
    if factor == 1.0:
        return wave
    return resample(wave, int(round(sample_rate * factor)), sample_rate)


def add_noise(wave: torch.Tensor, snr_db: float, noise: torch.Tensor | None = None,
              generator: torch.Generator | None = None) -> torch.Tensor:
    """Mix in noise at a signal-to-noise ratio in dB (white noise if none is given)."""
    if noise is None:
        noise = torch.randn(wave.shape, generator=generator)
    elif noise.shape[-1] < wave.shape[-1]:
        noise = noise.repeat(math.ceil(wave.shape[-1] / noise.shape[-1]))[: wave.shape[-1]]
    else:
        noise = noise[: wave.shape[-1]]
    signal_power = wave.pow(2).mean().clamp(min=1e-10)
    noise_power = noise.pow(2).mean().clamp(min=1e-10)
    scale = torch.sqrt(signal_power / (noise_power * 10 ** (snr_db / 10)))
    return wave + scale * noise


# ---------------------------------------------------------------------------
# SpecAugment
# ---------------------------------------------------------------------------

@dataclass
class SpecAugmentConfig:
    freq_masks: int = 2
    freq_width: int = 27
    time_masks: int = 10
    time_width: float = 0.05          # max mask width as a fraction of the utterance length

    def to_dict(self) -> dict:
        return asdict(self)


def spec_augment(feats: torch.Tensor, lengths: torch.Tensor, cfg: SpecAugmentConfig,
                 generator: torch.Generator | None = None) -> torch.Tensor:
    """Zero out random bands of mel bins and random spans of frames.

    `feats` is `[batch, time, n_mels]` (already normalised, so zero is the
    mean). Each utterance gets its own masks, placed within its true length.
    Returns a new tensor.
    """
    feats = feats.clone()
    b, _, n_mels = feats.shape

    def randint(high: int) -> int:
        return int(torch.randint(0, max(high, 1), (1,), generator=generator))

    for i in range(b):
        length = int(lengths[i])
        for _ in range(cfg.freq_masks):
            w = randint(cfg.freq_width + 1)
            f0 = randint(n_mels - w + 1)
            feats[i, :length, f0: f0 + w] = 0.0
        max_w = int(cfg.time_width * length)
        for _ in range(cfg.time_masks):
            w = randint(max_w + 1)
            t0 = randint(length - w + 1)
            feats[i, t0: t0 + w, :] = 0.0
    return feats


# ---------------------------------------------------------------------------
# Dataset, sampler, collate
# ---------------------------------------------------------------------------

class ASRDataset(Dataset):
    """Manifest entries to `{"features", "tokens", "text", ...}` items.

    Text is normalised by the caller when the manifest is built; here it is
    only tokenized. Speed and noise augmentation happen on the waveform, so
    they run here, before features are computed.
    """

    def __init__(self, entries: list[dict], tokenizer, features: FeatureConfig | None = None,
                 speed_factors: Iterable[float] | None = None, noise_snr_db: tuple[float, float] | None = None,
                 noise_prob: float = 0.0):
        self.entries = entries
        self.tokenizer = tokenizer
        self.features = features or FeatureConfig()
        self.speed_factors = list(speed_factors) if speed_factors else None
        self.noise_snr_db = noise_snr_db
        self.noise_prob = noise_prob

    def __len__(self) -> int:
        return len(self.entries)

    def durations(self) -> list[float]:
        return [e["duration"] for e in self.entries]

    def load_wave(self, e: dict) -> torch.Tensor:
        sr = self.features.sample_rate
        if "offset" in e:
            info = sf.info(e["audio_filepath"])
            start = int(e["offset"] * info.samplerate)
            data, file_sr = sf.read(e["audio_filepath"], start=start, frames=int(e["duration"] * info.samplerate),
                                    dtype="float32", always_2d=True)
            wave = torch.from_numpy(data.mean(axis=1))
            return resample(wave, file_sr, sr)
        return load_audio(e["audio_filepath"], sample_rate=sr)[0]

    def __getitem__(self, idx: int) -> dict:
        e = self.entries[idx]
        wave = self.load_wave(e)
        if self.speed_factors:
            wave = speed_perturb(wave, random.choice(self.speed_factors), self.features.sample_rate)
        if self.noise_snr_db and random.random() < self.noise_prob:
            wave = add_noise(wave, random.uniform(*self.noise_snr_db))
        return {
            "features": wave_to_features(wave, self.features),
            "tokens": torch.tensor(self.tokenizer.encode(e["text"]), dtype=torch.long),
            "text": e["text"],
            "audio_filepath": e["audio_filepath"],
        }


class LengthBucketSampler(Sampler[list[int]]):
    """Batches of similar-length utterances, capped by total seconds of audio.

    Sort by duration, cut into batches whose summed duration stays under
    `batch_seconds` (or `batch_size` items if given), then shuffle the batch
    order each epoch so the model doesn't see short-to-long every time.
    For multi-GPU training, each of `num_replicas` processes takes every
    `num_replicas`-th batch starting at `rank`.
    """

    def __init__(self, durations: list[float], batch_seconds: float | None = 120.0, batch_size: int | None = None,
                 shuffle: bool = True, seed: int = 0, num_replicas: int = 1, rank: int = 0, noise: float = 0.1):
        if batch_seconds is None and batch_size is None:
            raise ValueError("give batch_seconds or batch_size")
        self.durations = durations
        self.batch_seconds, self.batch_size = batch_seconds, batch_size
        self.shuffle, self.seed, self.epoch = shuffle, seed, 0
        self.num_replicas, self.rank, self.noise = num_replicas, rank, noise

    def set_epoch(self, epoch: int) -> None:
        self.epoch = epoch

    def _batches(self) -> list[list[int]]:
        rng = random.Random(self.seed + self.epoch)
        # A little noise in the sort key means bucket boundaries move between epochs.
        key = [d * (1 + rng.uniform(-self.noise, self.noise)) if self.shuffle else d for d in self.durations]
        order = sorted(range(len(self.durations)), key=key.__getitem__)
        batches, current, seconds = [], [], 0.0
        for i in order:
            full_by_size = self.batch_size is not None and len(current) >= self.batch_size
            full_by_time = self.batch_seconds is not None and current and seconds + self.durations[i] > self.batch_seconds
            if full_by_size or full_by_time:
                batches.append(current)
                current, seconds = [], 0.0
            current.append(i)
            seconds += self.durations[i]
        if current:
            batches.append(current)
        if self.shuffle:
            rng.shuffle(batches)
        usable = len(batches) - len(batches) % self.num_replicas if self.num_replicas > 1 else len(batches)
        return batches[self.rank: usable: self.num_replicas]

    def __iter__(self) -> Iterator[list[int]]:
        return iter(self._batches())

    def __len__(self) -> int:
        return len(self._batches())


def collate_batch(items: list[dict]) -> dict:
    """Pad a list of dataset items into tensors.

    Returns `features [B, T, n_mels]`, `feature_lengths [B]`,
    `feature_mask [B, T]` (True on real frames), `tokens [B, L]` padded with
    0, `token_lengths [B]`, and the raw `texts`.
    """
    feat_lens = torch.tensor([it["features"].shape[0] for it in items])
    tok_lens = torch.tensor([len(it["tokens"]) for it in items])
    n_mels = items[0]["features"].shape[1]
    feats = torch.zeros(len(items), int(feat_lens.max()), n_mels)
    tokens = torch.zeros(len(items), max(int(tok_lens.max()), 1), dtype=torch.long)
    for i, it in enumerate(items):
        feats[i, : feat_lens[i]] = it["features"]
        tokens[i, : tok_lens[i]] = it["tokens"]
    mask = torch.arange(feats.shape[1])[None, :] < feat_lens[:, None]
    return {"features": feats, "feature_lengths": feat_lens, "feature_mask": mask, "tokens": tokens,
            "token_lengths": tok_lens, "texts": [it["text"] for it in items]}


def padding_fraction(batches: Iterable[list[int]], durations: list[float]) -> float:
    """Share of a batch's frames that are padding, averaged over all frames. Lesson m07-l02 compares samplers with it."""
    padded = real = 0.0
    for b in batches:
        longest = max(durations[i] for i in b)
        padded += longest * len(b)
        real += sum(durations[i] for i in b)
    return 1 - real / padded if padded else 0.0
