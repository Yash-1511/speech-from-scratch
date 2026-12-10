import json

import pytest
import torch

from sfs.audio import save_audio
from sfs.data import (
    ASRDataset, LengthBucketSampler, SpecAugmentConfig, add_noise, collate_batch, manifest_entry, padding_fraction,
    read_manifest, spec_augment, speed_perturb, write_manifest,
)
from sfs.text import CharTokenizer


def test_manifest_roundtrip_and_filters(tmp_path):
    wav = tmp_path / "a.wav"
    save_audio(wav, torch.zeros(8000), 16000)
    e = manifest_entry(wav, "नमस्ते", lang="hi")
    assert e["duration"] == 0.5 and set(e) >= {"audio_filepath", "duration", "text", "lang"}
    long = {**e, "duration": 30.0}
    rel = {**e, "audio_filepath": "a.wav"}
    assert write_manifest(tmp_path / "m.jsonl", [e, long, rel]) == 3
    assert "नमस्ते" in (tmp_path / "m.jsonl").read_text(encoding="utf-8")
    entries = read_manifest(tmp_path / "m.jsonl", max_duration=20)
    assert len(entries) == 2 and entries[1]["audio_filepath"] == str(wav.resolve())
    assert len(read_manifest(tmp_path / "m.jsonl", min_duration=1.0)) == 1


def test_dataset_and_collate(tone_corpus):
    entries = read_manifest(tone_corpus)
    tok = CharTokenizer.from_texts(e["text"] for e in entries)
    ds = ASRDataset(entries, tok)
    item = ds[0]
    assert item["features"].shape[1] == 80 and tok.decode(item["tokens"].tolist()) == entries[0]["text"]
    batch = collate_batch([ds[0], ds[1], ds[2]])
    B, T, F = batch["features"].shape
    assert (B, F) == (3, 80) and T == batch["feature_lengths"].max()
    assert batch["feature_mask"].sum(1).tolist() == batch["feature_lengths"].tolist()
    assert batch["tokens"].shape == (3, batch["token_lengths"].max())
    assert batch["texts"] == [e["text"] for e in entries[:3]]


def test_dataset_offset_and_augmentation(tmp_path):
    wav = tmp_path / "long.wav"
    save_audio(wav, torch.randn(32000) * 0.1, 16000)
    tok = CharTokenizer("ab")
    entry = {"audio_filepath": str(wav), "duration": 0.5, "offset": 1.0, "text": "ab"}
    assert ASRDataset([entry], tok)[0]["features"].shape[0] == 51
    aug = ASRDataset([{**entry, "offset": 0.0, "duration": 2.0}], tok, speed_factors=[1.25], noise_snr_db=(10, 10),
                     noise_prob=1.0)
    assert aug[0]["features"].shape[0] == 161          # 2 s / 1.25 = 1.6 s


def test_bucket_sampler_respects_budget_and_covers_everything():
    durations = [1.0, 9.0, 2.0, 8.5, 3.0, 1.5, 7.0, 4.0, 2.5, 6.0]
    sampler = LengthBucketSampler(durations, batch_seconds=12.0, seed=1)
    batches = list(sampler)
    assert sorted(i for b in batches for i in b) == list(range(10))
    for b in batches:
        assert len(b) == 1 or sum(durations[i] for i in b) <= 12.0
    sampler.set_epoch(1)
    assert len(sampler) == len(list(sampler))
    by_size = list(LengthBucketSampler(durations, batch_seconds=None, batch_size=3, shuffle=False))
    assert [len(b) for b in by_size] == [3, 3, 3, 1]
    random_batches = [list(range(i, 10, 4)) for i in range(4)]
    assert padding_fraction(by_size, durations) < padding_fraction(random_batches, durations)


def test_bucket_sampler_splits_across_replicas():
    durations = [float(i % 7 + 1) for i in range(40)]
    shards = [list(LengthBucketSampler(durations, batch_size=4, seed=3, num_replicas=2, rank=r)) for r in (0, 1)]
    assert len(shards[0]) == len(shards[1])
    seen = [i for shard in shards for b in shard for i in b]
    assert len(seen) == len(set(seen))
    with pytest.raises(ValueError):
        LengthBucketSampler(durations, batch_seconds=None)


def test_spec_augment_masks_only_inside_length():
    feats = torch.ones(2, 100, 80)
    feats[1, 60:] = 5.0                                 # padding region marker
    cfg = SpecAugmentConfig(freq_masks=2, freq_width=10, time_masks=3, time_width=0.1)
    out = spec_augment(feats, torch.tensor([100, 60]), cfg, generator=torch.Generator().manual_seed(0))
    assert (out == 0).any() and torch.equal(out[1, 60:], feats[1, 60:])
    assert feats.min() == 1.0                           # input untouched
    assert json.dumps(cfg.to_dict())


def test_speed_perturb_and_noise():
    wave = torch.randn(16000)
    assert abs(speed_perturb(wave, 1.1).shape[0] - 16000 / 1.1) < 20
    assert speed_perturb(wave, 1.0) is wave
    clean = torch.sin(torch.arange(16000) / 10.0)
    noisy = add_noise(clean, snr_db=10.0, generator=torch.Generator().manual_seed(0))
    snr = 10 * torch.log10(clean.pow(2).mean() / (noisy - clean).pow(2).mean())
    assert snr.item() == pytest.approx(10.0, abs=0.01)
    short_noise = torch.randn(100)
    assert add_noise(clean, 20.0, short_noise).shape == clean.shape
