"""Turn one Common Voice language into sfs/NeMo manifests.

Since October 2025 Mozilla distributes Common Voice through Mozilla Data
Collective (https://datacollective.mozillafoundation.org), not as a free
Hugging Face download. So the default path reads a release you downloaded
and extracted yourself:

    # after extracting cv-corpus-<version>-<lang>.tar.gz into data/raw/common_voice/
    uv run python data/scripts/common_voice.py --lang hi --release-dir data/raw/common_voice/cv-corpus-23.0-2025-09-05

If you have access to a Common Voice copy on the Hugging Face Hub (for
example an older gated `mozilla-foundation/common_voice_*` repo that still
serves Parquet), pass it instead:

    uv sync --extra data
    uv run python data/scripts/common_voice.py --lang hi --hf-dataset <repo-id> --max-utterances 50

Clips are MP3; soundfile (libsndfile >= 1.1) decodes them. Audio is written
as 16 kHz WAV under data/raw/common_voice/<lang>/wav/, text goes through
sfs.text.normalize_text, manifests land in data/processed/common_voice/.
"""

from __future__ import annotations

import argparse
import csv
import io
import os
from pathlib import Path

import soundfile as sf
import torch

from sfs.audio import resample, save_audio
from sfs.data import manifest_entry, write_manifest
from sfs.text import normalize_text

SPLITS = {"train": "train.tsv", "dev": "dev.tsv", "test": "test.tsv"}


def convert(audio_bytes_or_path, wav_path: Path) -> float:
    src = io.BytesIO(audio_bytes_or_path) if isinstance(audio_bytes_or_path, bytes) else str(audio_bytes_or_path)
    data, sr = sf.read(src, dtype="float32", always_2d=True)
    wave = resample(torch.from_numpy(data.mean(axis=1)), sr, 16000)
    save_audio(wav_path, wave, 16000)
    return wave.shape[-1] / 16000


def from_release(release_dir: Path, lang: str, split: str, wav_dir: Path, manifest_dir: Path, limit: int | None):
    lang_dir = release_dir / lang
    with (lang_dir / SPLITS[split]).open(encoding="utf-8") as f:
        for row in csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            wav = wav_dir / (Path(row["path"]).stem + ".wav")
            duration = convert(lang_dir / "clips" / row["path"], wav)
            e = manifest_entry(wav, normalize_text(row["sentence"]), lang=lang, duration=duration)
            e["audio_filepath"] = os.path.relpath(wav, manifest_dir)
            yield e
            limit = limit - 1 if limit else limit
            if limit == 0:
                return


def from_hub(repo: str, lang: str, split: str, wav_dir: Path, manifest_dir: Path, limit: int | None):
    from datasets import Audio, load_dataset
    hf_split = "validation" if split == "dev" else split
    ds = load_dataset(repo, lang, split=hf_split, streaming=True).cast_column("audio", Audio(decode=False))
    for i, row in enumerate(ds):
        wav = wav_dir / (Path(row["path"]).stem + ".wav")
        duration = convert(row["audio"]["bytes"], wav)
        e = manifest_entry(wav, normalize_text(row["sentence"]), lang=lang, duration=duration)
        e["audio_filepath"] = os.path.relpath(wav, manifest_dir)
        yield e
        if limit and i + 1 >= limit:
            return


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--lang", required=True, help="Common Voice language code, e.g. hi, ta, en")
    src = p.add_mutually_exclusive_group(required=True)
    src.add_argument("--release-dir", type=Path, help="extracted cv-corpus-* folder")
    src.add_argument("--hf-dataset", help="Hugging Face repo id with Common Voice Parquet data")
    p.add_argument("--splits", nargs="+", default=list(SPLITS), choices=list(SPLITS))
    p.add_argument("--root", type=Path, default=Path("data/raw/common_voice"))
    p.add_argument("--manifest-dir", type=Path, default=Path("data/processed/common_voice"))
    p.add_argument("--max-utterances", type=int, default=None)
    args = p.parse_args()

    wav_dir = args.root / args.lang / "wav"
    wav_dir.mkdir(parents=True, exist_ok=True)
    for split in args.splits:
        if args.release_dir:
            rows = from_release(args.release_dir, args.lang, split, wav_dir, args.manifest_dir, args.max_utterances)
        else:
            rows = from_hub(args.hf_dataset, args.lang, split, wav_dir, args.manifest_dir, args.max_utterances)
        manifest = args.manifest_dir / f"{args.lang}_{split}.jsonl"
        entries = list(rows)
        write_manifest(manifest, entries)
        print(f"wrote {manifest} ({len(entries)} utterances, {sum(e['duration'] for e in entries) / 3600:.2f} h)")


if __name__ == "__main__":
    main()
