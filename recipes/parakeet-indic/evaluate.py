"""WER per language for sfs-indic and the open models it must be compared with.

    # the full comparison: FLEURS test + IndicVoices valid, 11 Indian languages, 4 models
    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/evaluate.py \
        --models sfs-indic=runs/sfs-indic/sfs-indic.nemo parakeet-v3 nemotron indicconformer \
        --suite indic --out runs/sfs-indic/eval

    # did fine-tuning hurt the European languages? FLEURS test for Parakeet v3's 25
    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/evaluate.py \
        --models sfs-indic=runs/sfs-indic/sfs-indic.nemo parakeet-v3 --suite european --out runs/sfs-indic/eval-eu

    # any manifests, a few clips each
    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/evaluate.py \
        --models parakeet-v3 --manifests data/processed/indic/manifests/fleurs/hi_test.jsonl --max-utterances 3

Models:
  parakeet-v3      nvidia/parakeet-tdt-0.6b-v3 (NeMo). Covers no Indian language.
  nemotron         nvidia/nemotron-3.5-asr-streaming-0.6b via transformers>=5.13, with the
                   language given as a locale (hi-IN). Hindi is its only Indian language.
  indicconformer   ai4bharat/indic-conformer-600m-multilingual via transformers remote code,
                   RNN-T decoding. Gated: accept its terms on Hugging Face and log in first.
  NAME=PATH        any NeMo .nemo file or pretrained name, e.g. sfs-indic=runs/sfs-indic/sfs-indic.nemo
  NAME=FILE.jsonl  transcripts you made elsewhere: JSON lines with audio_filepath and pred_text

Every model is scored the same way: corpus-level WER and CER (sfs.metrics, equal
to jiwer) after sfs.text.normalize_text on both sides (NFC, lower-case, punctuation
and the danda removed, numbers left as written). A model is only scored on the
languages it claims to support; the others show "-".

The published numbers printed at the end come from docs/research/leaderboard.md.
They use other test sets and other normalisers, so they are context, not rows
of the same table.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import soundfile as sf
import torch

from sfs.metrics import cer, wer
from sfs.text import normalize_text

INDIC = ["hi", "bn", "gu", "kn", "ml", "mr", "or", "pa", "ta", "te", "ur"]
EUROPEAN = ["bg", "hr", "cs", "da", "nl", "en", "et", "fi", "fr", "de", "el", "hu", "it",
            "lv", "lt", "mt", "pl", "pt", "ro", "sk", "sl", "es", "sv", "ru", "uk"]
# nemotron-3.5-asr-streaming-0.6b "transcription-ready" locales that overlap ours (its model card)
NEMOTRON_LOCALES = {"hi": "hi-IN", "en": "en-US", "es": "es-ES", "fr": "fr-FR", "it": "it-IT",
                    "pt": "pt-PT", "nl": "nl-NL", "de": "de-DE", "ru": "ru-RU", "uk": "uk-UA"}
MANIFESTS = Path("data/processed/indic/manifests")

PUBLISHED = """Published numbers for context (docs/research/leaderboard.md, checked 2026-12-10).
Different test sets and normalisers: do not compare them with the table above.

  Open ASR Leaderboard v1.18.2, Hindi (Voice Arena Monsoon + Private, WER):
    ai4bharat/indic-conformer-600m-multilingual   8.78   (best open model on the Hindi tab)
    nvidia/nemotron-3.5-asr-streaming-0.6b       14.18
    openai/whisper-large-v3                      29.86
    nvidia/parakeet-tdt-0.6b-v3                  not evaluated (no Hindi)
  nvidia/nemotron-3.5-asr-streaming-0.6b model card, FLEURS Hindi WER:
    language given: 8.13 (80 ms chunks) to 6.81 (1.12 s chunks); auto-detected: 11.47 to 8.23
  ai4bharat/indic-conformer-600m-multilingual model card: Vaani Hindi WER 13.2
  nvidia/parakeet-tdt-0.6b-v3 model card: FLEURS average WER over its 25 languages 11.97
  Per-language IndicVoices WER for these open models: not collected (leaderboard.md, Could not verify)
"""


def read_manifest(path: Path, limit: int | None) -> list[dict]:
    with path.open(encoding="utf-8") as f:
        rows = [json.loads(line) for line in f if line.strip()]
    return rows[:limit] if limit else rows


def suite(name: str) -> list[Path]:
    if name == "indic":
        paths = [MANIFESTS / "fleurs" / f"{l}_test.jsonl" for l in INDIC]
        paths += [MANIFESTS / "indicvoices" / f"{l}_valid.jsonl" for l in INDIC]
    else:
        paths = [MANIFESTS / "fleurs" / f"{l}_test.jsonl" for l in EUROPEAN]
    missing = [p for p in paths if not p.exists()]
    if missing:
        print(f"skipping {len(missing)} manifests that are not on disk (run prepare_data.py): "
              + ", ".join(str(p) for p in missing[:4]) + (" ..." if len(missing) > 4 else ""))
    return [p for p in paths if p.exists()]


class NemoModel:
    def __init__(self, source: str, langs: set[str] | None = None):
        import nemo.collections.asr as nemo_asr

        load = nemo_asr.models.ASRModel.restore_from if source.endswith(".nemo") else nemo_asr.models.ASRModel.from_pretrained
        self.model = load(source, map_location="cuda" if torch.cuda.is_available() else "cpu")
        self.model.eval()
        self.langs = langs

    def supports(self, lang: str) -> bool:
        return self.langs is None or lang in self.langs

    def transcribe(self, rows: list[dict], lang: str, batch_size: int) -> list[str]:
        out = self.model.transcribe([r["audio_filepath"] for r in rows], batch_size=batch_size, verbose=False)
        return [h.text for h in out]


class NemotronModel:
    model_id = "nvidia/nemotron-3.5-asr-streaming-0.6b"

    def __init__(self):
        from transformers import AutoModelForRNNT, AutoProcessor

        self.processor = AutoProcessor.from_pretrained(self.model_id)
        self.model = AutoModelForRNNT.from_pretrained(self.model_id, device_map="auto")

    def supports(self, lang: str) -> bool:
        return lang in NEMOTRON_LOCALES

    def transcribe(self, rows: list[dict], lang: str, batch_size: int) -> list[str]:
        sr = self.processor.feature_extractor.sampling_rate
        texts = []
        for r in rows:
            audio, _ = sf.read(r["audio_filepath"], dtype="float32")
            inputs = self.processor(audio, sampling_rate=sr, language=NEMOTRON_LOCALES[lang])
            inputs.to(self.model.device, dtype=self.model.dtype)
            out = self.model.generate(**inputs, return_dict_in_generate=True)
            texts.append(self.processor.decode(out.sequences, skip_special_tokens=True)[0])
        return texts


class IndicConformerModel:
    model_id = "ai4bharat/indic-conformer-600m-multilingual"

    def __init__(self):
        from transformers import AutoModel

        self.model = AutoModel.from_pretrained(self.model_id, trust_remote_code=True)

    def supports(self, lang: str) -> bool:
        return lang in INDIC

    def transcribe(self, rows: list[dict], lang: str, batch_size: int) -> list[str]:
        texts = []
        for r in rows:
            audio, _ = sf.read(r["audio_filepath"], dtype="float32")
            texts.append(self.model(torch.from_numpy(audio).unsqueeze(0), lang, "rnnt"))
        return texts


class FileModel:
    def __init__(self, path: str):
        with open(path, encoding="utf-8") as f:
            self.preds = {(d := json.loads(line))["audio_filepath"]: d["pred_text"] for line in f if line.strip()}

    def supports(self, lang: str) -> bool:
        return True

    def transcribe(self, rows: list[dict], lang: str, batch_size: int) -> list[str]:
        return [self.preds[r["audio_filepath"]] for r in rows]


def build_model(spec: str):
    name, _, source = spec.partition("=")
    if not source:
        if name == "parakeet-v3":
            return name, NemoModel("nvidia/parakeet-tdt-0.6b-v3", set(EUROPEAN))
        if name == "nemotron":
            return name, NemotronModel()
        if name == "indicconformer":
            return name, IndicConformerModel()
        raise SystemExit(f"unknown model {name!r}; use NAME=PATH for your own")
    if source.endswith(".jsonl"):
        return name, FileModel(source)
    langs = set(EUROPEAN) if source.endswith("parakeet-tdt-0.6b-v3.nemo") else None
    return name, NemoModel(source, langs)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--models", nargs="+", required=True)
    group = p.add_mutually_exclusive_group(required=True)
    group.add_argument("--suite", choices=["indic", "european"])
    group.add_argument("--manifests", nargs="+", type=Path)
    p.add_argument("--max-utterances", type=int, default=None)
    p.add_argument("--batch-size", type=int, default=8)
    p.add_argument("--out", type=Path, default=None, help="write results.json, results.md and per-clip predictions here")
    args = p.parse_args()

    manifests = suite(args.suite) if args.suite else args.manifests
    results: dict[str, dict[str, dict]] = {}
    examples: list[dict] = []
    for spec in args.models:
        name, model = build_model(spec)
        results[name] = {}
        for m in manifests:
            rows = read_manifest(m, args.max_utterances)
            lang = rows[0]["lang"]
            test_set = f"{m.parent.name}/{m.stem}"
            if not model.supports(lang):
                continue
            hyps = model.transcribe(rows, lang, args.batch_size)
            refs_n = [normalize_text(r["text"]) for r in rows]
            hyps_n = [normalize_text(h) for h in hyps]
            results[name][test_set] = {"lang": lang, "n": len(rows), "wer": round(100 * wer(refs_n, hyps_n), 2),
                                       "cer": round(100 * cer(refs_n, hyps_n), 2)}
            examples += [{"model": name, "test_set": test_set, "audio_filepath": r["audio_filepath"],
                          "ref": r["text"], "pred_text": h} for r, h in zip(rows, hyps)]
            print(f"{name:<16} {test_set:<28} n={len(rows):<5} WER {results[name][test_set]['wer']:6.2f}  "
                  f"CER {results[name][test_set]['cer']:6.2f}")
        del model

    sets = sorted({s for r in results.values() for s in r}, key=lambda s: (s.split("/")[1], s))
    names = list(results)
    table = ["| Test set | n | " + " | ".join(f"{n} WER" for n in names) + " |",
             "|---|---:|" + "---:|" * len(names)]
    for s in sets:
        n = next(results[m][s]["n"] for m in names if s in results[m])
        table.append(f"| {s} | {n} | " + " | ".join(f"{results[m][s]['wer']:.2f}" if s in results[m] else "-"
                                                    for m in names) + " |")
    report = "\n".join(table)
    print("\n" + report + "\n\n" + PUBLISHED)
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
        (args.out / "results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
        (args.out / "results.md").write_text(report + "\n\n```\n" + PUBLISHED + "```\n", encoding="utf-8")
        with (args.out / "predictions.jsonl").open("w", encoding="utf-8") as f:
            for e in examples:
                f.write(json.dumps(e, ensure_ascii=False) + "\n")
        print(f"wrote {args.out}/results.json, results.md, predictions.jsonl")


if __name__ == "__main__":
    main()
