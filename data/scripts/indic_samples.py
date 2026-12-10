"""Fetch a small sample of Indian-language speech and write sfs/NeMo manifests.

    uv sync --extra data
    uv run python data/scripts/indic_samples.py --source fleurs --lang hi                 # 50 FLEURS Hindi test clips
    uv run python data/scripts/indic_samples.py --source kathbath --lang ta --max-utterances 20
    uv run python data/scripts/indic_samples.py --source indicvoices --lang hi --split valid

Every source is streamed, so only the clips you ask for are downloaded
(a 10 s clip is about 320 kB as 16 kHz WAV). Used by m08-l03 indic and its notebook.

Licences and access (docs/research/datasets.md, checked 2026-12-10):

    fleurs       google/fleurs. CC BY 4.0, commercial use allowed. Open, no login.
                 FLEURS covers 102 languages; Indian configs include hi_in, bn_in,
                 ta_in, te_in, mr_in, gu_in, kn_in, ml_in, pa_in, or_in, as_in, ur_pk.
    kathbath     ai4bharat/Kathbath. 12 languages, 1,684 h of read speech.
                 Licence conflict: the HF tag says CC BY 4.0, the card text says CC0.
                 Commercial use is allowed under either. Gated: accept the terms on
                 the dataset page, then run `hf auth login` before this script.
    indicvoices  ai4bharat/IndicVoices. 22 languages, 11.2K h transcribed.
                 HF tag CC BY 4.0, but access goes through a gated form whose terms
                 you must read yourself. Accept them on the dataset page and run
                 `hf auth login` first.

FLEURS is read from the Parquet copy on `refs/convert/parquet` (see fleurs.py).
Kathbath and IndicVoices store Parquet files under `<language name>/`. Audio is
written as 16 kHz WAV under data/raw/indic/<source>/<lang>/<split>/ and text is
passed through sfs.text.normalize_text, which keeps matras and viramas.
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

NAMES = {"as": "assamese", "bn": "bengali", "gu": "gujarati", "hi": "hindi", "kn": "kannada", "ml": "malayalam",
         "mr": "marathi", "or": "odia", "pa": "punjabi", "ta": "tamil", "te": "telugu", "ur": "urdu"}
FLEURS = {"ur": "ur_pk"}


def rows(source: str, lang: str, split: str):
    """Yield `(id, audio bytes, transcript)` for one source, language and split."""
    from datasets import Audio, load_dataset

    if source == "fleurs":
        config = FLEURS.get(lang, f"{lang}_in")
        ds = load_dataset("google/fleurs", revision="refs/convert/parquet",
                          data_files={split: f"{config}/{split}/*.parquet"}, split=split, streaming=True)
        ds = ds.cast_column("audio", Audio(decode=False))
        for r in ds:
            yield f"{r['id']}_{Path(r['path'] or str(r['id'])).stem}", r["audio"]["bytes"], r["raw_transcription"]
        return

    repo = {"kathbath": "ai4bharat/Kathbath", "indicvoices": "ai4bharat/IndicVoices"}[source]
    ds = load_dataset(repo, data_files={split: f"{NAMES[lang]}/{split}-*.parquet"}, split=split, streaming=True)
    ds = ds.cast_column("audio_filepath", Audio(decode=False))
    for i, r in enumerate(ds):
        yield r.get("fname") or f"{i:06d}", r["audio_filepath"]["bytes"], r["text"]


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--source", choices=["fleurs", "kathbath", "indicvoices"], default="fleurs")
    p.add_argument("--lang", choices=sorted(NAMES), default="hi")
    p.add_argument("--split", default=None, help="default: test for FLEURS, valid for the AI4Bharat sets")
    p.add_argument("--max-utterances", type=int, default=50)
    p.add_argument("--root", type=Path, default=Path("data/raw/indic"))
    p.add_argument("--manifest-dir", type=Path, default=Path("data/processed/indic"))
    args = p.parse_args()

    split = args.split or ("test" if args.source == "fleurs" else "valid")
    out_dir = args.root / args.source / args.lang / split
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest = args.manifest_dir / f"{args.source}_{args.lang}_{split}.jsonl"
    entries = []
    for uid, audio, text in rows(args.source, args.lang, split):
        data, sr = sf.read(io.BytesIO(audio), dtype="float32", always_2d=True)
        wave = resample(torch.from_numpy(data.mean(axis=1)), sr, 16000)
        wav_path = out_dir / f"{Path(uid).stem}.wav"
        save_audio(wav_path, wave, 16000)
        e = manifest_entry(wav_path, normalize_text(text), lang=args.lang, duration=wave.shape[-1] / 16000)
        e["audio_filepath"] = os.path.relpath(wav_path, args.manifest_dir)
        entries.append(e)
        if len(entries) >= args.max_utterances:
            break
    n = write_manifest(manifest, entries)
    print(f"wrote {manifest} ({n} utterances, {sum(e['duration'] for e in entries) / 60:.1f} min)")


if __name__ == "__main__":
    main()
