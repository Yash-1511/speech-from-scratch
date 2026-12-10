"""Write the data the module 09 lessons draw from. Every number comes from a real run or file.

    uv run python site/src/lessons/build/_shared/make_data.py

Needs the local artifacts of two runs that recipes/*/README.md record:
- runs/tiny-ctc-overfit/ (recipes/tiny-ctc/overfit.yaml on an Apple M4) and its dev-clean audio
- runs/sfs-indic-cpu/tokenizer/ (extend_tokenizer.py in the CPU smoke run)
"""

from __future__ import annotations

import csv
import json
from pathlib import Path

import sentencepiece as spm
import torch
from sentencepiece import sentencepiece_model_pb2 as sp_pb2

from sfs.audio import load_audio, wave_to_features
from sfs.data import read_manifest
from sfs.models import build_ctc_model, count_parameters
from sfs.transcribe import load_model

ROOT = Path(__file__).resolve().parents[5]
HERE = Path(__file__).resolve().parent.parent


def overfit_run() -> dict:
    run = ROOT / "runs/tiny-ctc-overfit"
    rows = list(csv.DictReader((run / "metrics.csv").open()))
    train = [{"step": int(r["step"]), "loss": float(r["loss"]), "seconds": float(r["seconds"])}
             for r in rows if r["split"] == "train"]
    val = []
    for line in (run / "metrics.jsonl").open():
        r = json.loads(line)
        if r["split"] == "val":
            val.append({"step": r["step"], "loss": r["val_loss"], "wer": r["wer"], "cer": r["cer"],
                        "seconds": r["seconds"], "examples": r["examples"]})
    return {"train": train, "val": val}


def frames(loaded, model, entry: dict, start: int, count: int) -> list[str]:
    wave, _ = load_audio(ROOT / "data/processed/librispeech" / entry["audio_filepath"], sample_rate=16000)
    feats = wave_to_features(wave, loaded.features)[None]
    with torch.no_grad():
        log_probs, _ = model(feats, torch.tensor([feats.shape[1]]))
    best = log_probs[0].argmax(-1).tolist()
    tok = loaded.tokenizer
    return [tok.id_to_token(i) if i != tok.blank_id else "" for i in best][start:start + count]


def tiny_model() -> dict:
    loaded = load_model(ROOT / "runs/tiny-ctc-overfit/checkpoints/best.pt", device="cpu")
    model = loaded.model
    entry = read_manifest(ROOT / "data/processed/librispeech/dev-clean.jsonl")[0]
    trained = frames(loaded, model, entry, 0, 60)
    torch.manual_seed(0)
    untrained = build_ctc_model(loaded.tokenizer.vocab_size, loaded.features.n_mels, size="tiny").eval()
    fresh = frames(loaded, untrained, entry, 0, 60)
    enc = model.encoder
    parts = {
        "subsampling": count_parameters(enc.subsample),
        "blocks": count_parameters(enc.layers),
        "head": count_parameters(model.head),
    }
    parts["other"] = count_parameters(model) - sum(parts.values())
    return {"clip": entry["audio_filepath"].split("/")[-1], "text": entry["text"], "duration": entry["duration"],
            "vocab": loaded.tokenizer.vocab_size, "total": count_parameters(model), "parts": parts,
            "frames_trained": trained, "frames_untrained": fresh}


def tokenizer_pieces() -> list[dict]:
    merged = sp_pb2.ModelProto()
    merged.ParseFromString((ROOT / "runs/sfs-indic-cpu/tokenizer/tokenizer.model").read_bytes())
    base = sp_pb2.ModelProto()
    base.CopyFrom(merged)
    del base.pieces[8192:]
    sp_merged = spm.SentencePieceProcessor(model_proto=merged.SerializeToString())
    sp_base = spm.SentencePieceProcessor(model_proto=base.SerializeToString())
    texts = [
        ("English", "the quick brown fox jumps over the lazy dog"),
        ("German", "der schnelle braune fuchs springt"),
        ("Hindi", "कुछ अणुओं में अस्थिर केंद्रक होता है"),
        ("Hindi", "मेरा नाम क्या है"),
        ("Mixed", "मेरा laptop बहुत slow है"),
    ]
    out = []
    for lang, text in texts:
        row = {"lang": lang, "text": text}
        for name, sp in (("before", sp_base), ("after", sp_merged)):
            ids = sp.encode(text)
            pieces = sp.encode(text, out_type=str)
            row[name] = [{"piece": p, "id": i, "unk": i == sp.unk_id()} for p, i in zip(pieces, ids)]
        out.append(row)
    return out


RUN_TYPES = """export interface Example { ref: string; hyp: string }
export interface RunData {
  overfit: {
    train: { step: number; loss: number; seconds: number }[]
    val: { step: number; loss: number; wer: number; cer: number; seconds: number; examples: Example[] }[]
  }
  model: {
    clip: string
    text: string
    duration: number
    vocab: number
    total: number
    parts: { subsampling: number; blocks: number; head: number; other: number }
    frames_trained: string[]
    frames_untrained: string[]
  }
}
"""

PIECE_TYPES = """export interface Piece { piece: string; id: number; unk: boolean }
export interface PieceRow { lang: string; text: string; before: Piece[]; after: Piece[] }
"""


def write_ts(path: Path, types: str, name: str, type_name: str, value) -> None:
    body = json.dumps(value, ensure_ascii=False, indent=1)
    path.write_text(f"// Written by build/_shared/make_data.py from real run artifacts. Do not edit by hand.\n{types}\n"
                    f"export const {name}: {type_name} = {body}\n", encoding="utf-8")


def main() -> None:
    write_ts(HERE / "build-tiny/run.ts", RUN_TYPES, "RUN", "RunData", {"overfit": overfit_run(), "model": tiny_model()})
    write_ts(HERE / "finetune-parakeet/pieces.ts", PIECE_TYPES, "PIECES", "PieceRow[]", tokenizer_pieces())
    print("wrote build-tiny/run.ts and finetune-parakeet/pieces.ts")


if __name__ == "__main__":
    main()
