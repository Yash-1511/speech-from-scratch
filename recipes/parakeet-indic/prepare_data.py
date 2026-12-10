"""Build NeMo manifests for sfs-indic from IndicVoices, Shrutilipi, Kathbath and FLEURS.

    # one-time: accept each dataset's terms on Hugging Face, then log in
    uv run --project recipes/parakeet-indic hf auth login

    # everything the full recipe trains and evaluates on (several TB; run on a pod, see README)
    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py

    # a laptop-sized slice: 20 Hindi clips per split from each source
    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py \
        --langs hi --max-utterances 20

    # the European replay set (FLEURS train for Parakeet v3's 25 languages)
    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py \
        --datasets fleurs --langs eu --splits train --max-utterances 400

Rows are streamed from Hugging Face, so the raw Parquet files are never stored:
only the 16 kHz FLAC copy lands on disk. Each clip is decoded, downmixed,
resampled to 16 kHz and written as FLAC under
<out>/audio/<dataset>/<lang>/<split>/. Each (dataset, language, split) gets one
manifest at <out>/manifests/<dataset>/<lang>_<split>.jsonl with one JSON line
per clip: audio_filepath (absolute), duration, text, lang. That is the format
NeMo's dataloaders read, and the one sfs.data writes. After each run the
per-language train manifests are concatenated into the train_all files that
finetune.yaml reads.

Text handling. Indian-language text goes through sfs.text.normalize_text
(NFC, lowercase, punctuation and the danda removed), after stripping bracketed
annotations such as [noise]. FLEURS European text keeps its original
punctuation and capitals, because Parakeet v3 writes punctuated text and the
replay set is there to keep that behaviour. Evaluation normalises both sides
the same way, so this choice does not change WER.

Which splits exist (Hugging Face releases, checked 2026-12-10):
  IndicVoices  train, valid      (no public test split; `valid` is our held-out set)
  Shrutilipi   train
  Kathbath     train, valid
  FLEURS       train, validation, test
"""

from __future__ import annotations

import argparse
import io
import json
import re
from pathlib import Path

import soundfile as sf
import torch

from sfs.audio import resample
from sfs.data import manifest_entry
from sfs.text import normalize_text

# ISO code -> (AI4Bharat config name, FLEURS config)
INDIC = {
    "hi": ("hindi", "hi_in"),
    "bn": ("bengali", "bn_in"),
    "gu": ("gujarati", "gu_in"),
    "kn": ("kannada", "kn_in"),
    "ml": ("malayalam", "ml_in"),
    "mr": ("marathi", "mr_in"),
    "or": ("odia", "or_in"),
    "pa": ("punjabi", "pa_in"),
    "ta": ("tamil", "ta_in"),
    "te": ("telugu", "te_in"),
    "ur": ("urdu", "ur_pk"),
}
# Parakeet v3's 25 languages (docs/research/models.md) -> FLEURS config
EUROPEAN = {
    "bg": "bg_bg", "hr": "hr_hr", "cs": "cs_cz", "da": "da_dk", "nl": "nl_nl", "en": "en_us",
    "et": "et_ee", "fi": "fi_fi", "fr": "fr_fr", "de": "de_de", "el": "el_gr", "hu": "hu_hu",
    "it": "it_it", "lv": "lv_lv", "lt": "lt_lt", "mt": "mt_mt", "pl": "pl_pl", "pt": "pt_br",
    "ro": "ro_ro", "sk": "sk_sk", "sl": "sl_si", "es": "es_419", "sv": "sv_se", "ru": "ru_ru",
    "uk": "uk_ua",
}
REPOS = {
    "indicvoices": "ai4bharat/IndicVoices",
    "shrutilipi": "ai4bharat/Shrutilipi",
    "kathbath": "ai4bharat/Kathbath",
    "fleurs": "google/fleurs",
}
SPLITS = {
    "indicvoices": ["train", "valid"],
    "shrutilipi": ["train"],
    "kathbath": ["train", "valid"],
    "fleurs": ["train", "validation", "test"],
}
ANNOTATION = re.compile(r"\[[^\]]*\]|<[^>]*>")


def clean_indic(text: str) -> str:
    return normalize_text(ANNOTATION.sub(" ", text))


def rows(dataset: str, lang: str, split: str):
    from datasets import Audio, load_dataset

    if dataset == "fleurs":
        config = INDIC[lang][1] if lang in INDIC else EUROPEAN[lang]
        # google/fleurs ships a loading script that datasets 4.x no longer runs;
        # read the Parquet conversion branch instead (as data/scripts/fleurs.py does).
        ds = load_dataset(REPOS[dataset], revision="refs/convert/parquet",
                          data_files={split: f"{config}/{split}/*.parquet"}, split=split, streaming=True)
        audio_col, text_col = "audio", "raw_transcription"
    else:
        ds = load_dataset(REPOS[dataset], INDIC[lang][0], split=split, streaming=True)
        audio_col = "audio_filepath"
        # IndicVoices carries several text columns; `normalized` is the transcript with
        # numbers and symbols written out as words, which is what an ASR model hears.
        text_col = "normalized" if dataset == "indicvoices" else "text"
    ds = ds.cast_column(audio_col, Audio(decode=False))
    for i, row in enumerate(ds):
        text = row.get(text_col) or row.get("text") or ""
        yield i, row[audio_col]["bytes"], text


def build(dataset: str, lang: str, split: str, out: Path, max_utterances: int | None) -> Path | None:
    if split not in SPLITS[dataset]:
        return None
    audio_dir = out / "audio" / dataset / lang / split
    audio_dir.mkdir(parents=True, exist_ok=True)
    manifest = out / "manifests" / dataset / f"{lang}_{split}.jsonl"
    manifest.parent.mkdir(parents=True, exist_ok=True)
    european = lang in EUROPEAN
    n, seconds, skipped = 0, 0.0, 0
    with manifest.open("w", encoding="utf-8") as f:
        for i, audio_bytes, raw_text in rows(dataset, lang, split):
            text = raw_text.strip() if european else clean_indic(raw_text)
            if not text:
                skipped += 1
                continue
            data, sr = sf.read(io.BytesIO(audio_bytes), dtype="float32", always_2d=True)
            wave = torch.from_numpy(data.mean(axis=1))
            if sr != 16000:
                wave = resample(wave, sr, 16000)
            path = (audio_dir / f"{i:08d}.flac").resolve()
            sf.write(path, wave.numpy(), 16000, subtype="PCM_16")
            duration = wave.shape[-1] / 16000
            f.write(json.dumps(manifest_entry(str(path), text, lang=lang, duration=round(duration, 3)),
                               ensure_ascii=False) + "\n")
            n += 1
            seconds += duration
            if max_utterances and n >= max_utterances:
                break
    print(f"{manifest}: {n} clips, {seconds / 3600:.2f} h" + (f", {skipped} empty transcripts skipped" if skipped else ""))
    return manifest


def combine_train(out: Path) -> None:
    """Concatenate per-language train manifests into the files finetune.yaml reads.

    <dataset>/train_all.jsonl for each AI4Bharat corpus, and for FLEURS
    indic_train_all.jsonl and eu_train_all.jsonl, built from whatever per-language
    manifests are on disk, so a partial download still gives a valid config.
    """
    root = out / "manifests"
    groups = {f"{d}/train_all.jsonl": sorted((root / d).glob("*_train.jsonl"))
              for d in ("indicvoices", "shrutilipi", "kathbath")}
    groups["fleurs/indic_train_all.jsonl"] = [root / "fleurs" / f"{l}_train.jsonl" for l in INDIC]
    groups["fleurs/eu_train_all.jsonl"] = [root / "fleurs" / f"{l}_train.jsonl" for l in EUROPEAN]
    for name, parts in groups.items():
        parts = [m for m in parts if m.exists()]
        if not parts:
            continue
        target = root / name
        with target.open("w", encoding="utf-8") as f:
            for m in parts:
                f.write(m.read_text(encoding="utf-8"))
        print(f"{target}: {len(parts)} manifests combined")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--datasets", nargs="+", default=list(REPOS), choices=list(REPOS))
    p.add_argument("--langs", nargs="+", default=list(INDIC),
                   help="ISO codes; 'indic' = all 11 Indian languages, 'eu' = Parakeet v3's 25 (FLEURS only)")
    p.add_argument("--splits", nargs="+", default=None, help="default: every split the dataset has")
    p.add_argument("--out", type=Path, default=Path("data/processed/indic"))
    p.add_argument("--max-utterances", type=int, default=None, help="stop after this many clips per split")
    args = p.parse_args()

    langs: list[str] = []
    for code in args.langs:
        langs += list(INDIC) if code == "indic" else list(EUROPEAN) if code == "eu" else [code]

    for dataset in args.datasets:
        for lang in langs:
            if lang in EUROPEAN and dataset != "fleurs":
                continue
            if lang not in INDIC and lang not in EUROPEAN:
                raise SystemExit(f"unknown language code {lang!r}")
            if dataset == "shrutilipi" and lang == "ur":
                continue  # Shrutilipi has no Urdu
            for split in args.splits or SPLITS[dataset]:
                build(dataset, lang, split, args.out, args.max_utterances)
    combine_train(args.out)


if __name__ == "__main__":
    main()
