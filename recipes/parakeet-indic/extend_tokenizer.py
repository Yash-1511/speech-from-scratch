"""Extend Parakeet v3's tokenizer with Indian-language pieces.

    uv run --project recipes/parakeet-indic python recipes/parakeet-indic/extend_tokenizer.py \
        --manifests data/processed/indic/manifests/*/*_train.jsonl --indic-vocab 4096 --out runs/sfs-indic/tokenizer

Three steps:

1. Pull Parakeet v3's SentencePiece model (8,192 pieces) out of the checkpoint.
2. Train a new SentencePiece BPE model on the Indian-language training text
   only, with the same normaliser as Parakeet's, so both see the same text.
3. Append every new piece the base model lacks to the end of the base model.
   Pieces 0..8191 keep their ids and their merge order, so European text
   tokenises exactly as before, and the decoder rows that Parakeet learned
   for them can be copied across unchanged (finetune.py does that).

The output directory holds tokenizer.model, tokenizer.vocab and vocab.txt,
which is what NeMo's `change_vocabulary(new_tokenizer_dir=..., new_tokenizer_type="bpe")`
reads. A report of the merge (sizes, and how Hindi text tokenises before and
after) goes to report.json.
"""

from __future__ import annotations

import argparse
import json
import tempfile
from pathlib import Path

import sentencepiece as spm
from sentencepiece import sentencepiece_model_pb2 as sp_pb2


def load_base_proto(base: str) -> sp_pb2.ModelProto:
    """Read the SentencePiece model inside a .nemo file or a pretrained model name."""
    import nemo.collections.asr as nemo_asr

    if base.endswith(".nemo"):
        model = nemo_asr.models.ASRModel.restore_from(base, map_location="cpu")
    else:
        model = nemo_asr.models.ASRModel.from_pretrained(base, map_location="cpu")
    proto = sp_pb2.ModelProto()
    proto.ParseFromString(model.tokenizer.tokenizer.serialized_model_proto())
    return proto


def read_texts(manifests: list[Path]) -> list[str]:
    texts = []
    for m in manifests:
        with m.open(encoding="utf-8") as f:
            texts += [json.loads(line)["text"] for line in f if line.strip()]
    return texts


def train_indic(texts: list[str], vocab_size: int, normalization_rule: str, workdir: Path) -> sp_pb2.ModelProto:
    corpus = workdir / "indic.txt"
    corpus.write_text("\n".join(texts), encoding="utf-8")
    spm.SentencePieceTrainer.train(
        input=str(corpus),
        model_prefix=str(workdir / "indic"),
        model_type="bpe",
        vocab_size=vocab_size,
        character_coverage=1.0,              # keep every character of every script
        normalization_rule_name=normalization_rule,
        input_sentence_size=2_000_000,
        shuffle_input_sentence=True,
        hard_vocab_limit=False,              # small smoke corpora may not support the full size
        unk_id=0, bos_id=-1, eos_id=-1, pad_id=-1,
    )
    proto = sp_pb2.ModelProto()
    proto.ParseFromString((workdir / "indic.model").read_bytes())
    return proto


def merge(base: sp_pb2.ModelProto, extra: sp_pb2.ModelProto) -> tuple[sp_pb2.ModelProto, int]:
    """Append extra's normal pieces that base lacks, below every base score, keeping extra's order."""
    merged = sp_pb2.ModelProto()
    merged.CopyFrom(base)
    have = {p.piece for p in base.pieces}
    floor = min(p.score for p in base.pieces if p.type == sp_pb2.ModelProto.SentencePiece.NORMAL)
    added = 0
    for p in extra.pieces:
        if p.type != sp_pb2.ModelProto.SentencePiece.NORMAL or p.piece in have:
            continue
        new = merged.pieces.add()
        new.piece = p.piece
        new.type = sp_pb2.ModelProto.SentencePiece.NORMAL
        # BPE applies higher-scoring merges first; extra's scores are 0, -1, -2...,
        # so shifting them under the base floor keeps their relative order.
        new.score = floor - 1.0 + p.score
        have.add(p.piece)
        added += 1
    return merged, added


def write_tokenizer_dir(proto: sp_pb2.ModelProto, out: Path) -> spm.SentencePieceProcessor:
    out.mkdir(parents=True, exist_ok=True)
    (out / "tokenizer.model").write_bytes(proto.SerializeToString())
    sp = spm.SentencePieceProcessor(model_file=str(out / "tokenizer.model"))
    with (out / "tokenizer.vocab").open("w", encoding="utf-8") as f:
        for p in proto.pieces:
            f.write(f"{p.piece}\t{p.score}\n")
    with (out / "vocab.txt").open("w", encoding="utf-8") as f:
        for i in range(sp.get_piece_size()):
            f.write(sp.id_to_piece(i) + "\n")
    return sp


def describe(sp: spm.SentencePieceProcessor, text: str) -> dict:
    pieces = sp.encode(text, out_type=str)
    ids = sp.encode(text)
    return {"pieces": len(pieces), "unk": sum(i == sp.unk_id() for i in ids),
            "pieces_per_word": round(len(pieces) / max(1, len(text.split())), 2),
            "first_pieces": pieces[:12]}


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--base", default="nvidia/parakeet-tdt-0.6b-v3", help="pretrained name or .nemo path")
    p.add_argument("--manifests", nargs="+", type=Path, required=True, help="Indian-language TRAIN manifests only")
    p.add_argument("--indic-vocab", type=int, default=4096, help="size of the new SentencePiece model before merging")
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--check-text", nargs="*", default=[
        "the quick brown fox jumps over the lazy dog",
        "कुछ अणुओं में अस्थिर केंद्रक होता है"])
    args = p.parse_args()

    base = load_base_proto(args.base)
    rule = base.normalizer_spec.name or "nmt_nfkc"
    texts = read_texts(args.manifests)
    print(f"base: {len(base.pieces)} pieces, model_type={base.trainer_spec.model_type}, normaliser={rule}")
    print(f"training an Indic BPE model on {len(texts)} transcripts from {len(args.manifests)} manifests")

    with tempfile.TemporaryDirectory() as tmp:
        base_dir = Path(tmp) / "base"
        base_sp = write_tokenizer_dir(base, base_dir)
        indic = train_indic(texts, args.indic_vocab, rule, Path(tmp))
    merged, added = merge(base, indic)
    sp = write_tokenizer_dir(merged, args.out)

    base_ids_unchanged = all(sp.id_to_piece(i) == base_sp.id_to_piece(i) for i in range(base_sp.get_piece_size()))
    report = {
        "base": args.base,
        "base_pieces": len(base.pieces),
        "indic_model_pieces": len(indic.pieces),
        "added_pieces": added,
        "merged_pieces": sp.get_piece_size(),
        "normalizer": rule,
        "base_ids_unchanged": base_ids_unchanged,
        "base_devanagari_pieces": sum(any("ऀ" <= ch <= "ॿ" for ch in base_sp.id_to_piece(i))
                                      for i in range(base_sp.get_piece_size())),
        "checks": {t: {"base": describe(base_sp, t), "merged": describe(sp, t),
                       "same_ids_as_base": sp.encode(t) == base_sp.encode(t)} for t in args.check_text},
    }
    (args.out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
