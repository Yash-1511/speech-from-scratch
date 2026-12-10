"""Fetch one FLEURS language from Hugging Face and write sfs/NeMo manifests.

    uv sync --extra data
    uv run python data/scripts/fleurs.py --config hi_in                              # Hindi, all splits
    uv run python data/scripts/fleurs.py --config hi_in --splits test --max-utterances 50

FLEURS configs are `<lang>_<region>` codes (hi_in, ta_in, bn_in, en_us, ...).
The `google/fleurs` repo still ships a loading script, which `datasets` 4.x
no longer runs, so we read the Parquet copy that Hugging Face publishes on
the `refs/convert/parquet` branch. Audio is decoded with soundfile (not
torchcodec) and written as 16 kHz WAV under data/raw/fleurs/<config>/<split>/.
Text is `raw_transcription` passed through sfs.text.normalize_text.
"""

from __future__ import annotations

import argparse
import io
import os
from pathlib import Path

import soundfile as sf
import torch

from sfs.audio import resample, save_audio
from sfs.data import manifest_entry, write_manifest
from sfs.text import normalize_text


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--config", required=True, help="FLEURS config, e.g. hi_in")
    p.add_argument("--splits", nargs="+", default=["train", "validation", "test"])
    p.add_argument("--root", type=Path, default=Path("data/raw/fleurs"))
    p.add_argument("--manifest-dir", type=Path, default=Path("data/processed/fleurs"))
    p.add_argument("--max-utterances", type=int, default=None, help="stream and stop after this many per split")
    args = p.parse_args()

    from datasets import Audio, load_dataset

    lang = args.config.split("_")[0]
    for split in args.splits:
        ds = load_dataset("google/fleurs", revision="refs/convert/parquet",
                          data_files={split: f"{args.config}/{split}/*.parquet"}, split=split,
                          streaming=args.max_utterances is not None)
        ds = ds.cast_column("audio", Audio(decode=False))
        out_dir = args.root / args.config / split
        out_dir.mkdir(parents=True, exist_ok=True)
        manifest = args.manifest_dir / f"{args.config}_{split}.jsonl"
        entries = []
        for row in ds:
            data, sr = sf.read(io.BytesIO(row["audio"]["bytes"]), dtype="float32", always_2d=True)
            wave = resample(torch.from_numpy(data.mean(axis=1)), sr, 16000)
            wav_path = out_dir / f"{row['id']}_{Path(row['path'] or str(row['id'])).stem}.wav"
            save_audio(wav_path, wave, 16000)
            e = manifest_entry(wav_path, normalize_text(row["raw_transcription"]), lang=lang,
                               duration=wave.shape[-1] / 16000)
            e["audio_filepath"] = os.path.relpath(wav_path, args.manifest_dir)
            entries.append(e)
            if args.max_utterances and len(entries) >= args.max_utterances:
                break
        n = write_manifest(manifest, entries)
        print(f"wrote {manifest} ({n} utterances, {sum(e['duration'] for e in entries) / 3600:.2f} h)")


if __name__ == "__main__":
    main()
