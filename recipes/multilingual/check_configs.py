"""Check the flagship configs on a laptop: they build, they run forward, and how big they are.

    uv run --project recipes/parakeet-indic python recipes/multilingual/check_configs.py

Uses the NeMo environment of recipes/parakeet-indic. For each config it:
1. trains a throwaway SentencePiece tokenizer (the real 16,384-piece one needs
   the full transcripts, which come in milestone 0),
2. builds the EncDecRNNTBPEModel on CPU and runs one forward pass on 2 s of noise,
3. counts parameters, then adds what the decoder and joint grow by at 16,384 pieces.
It also checks that data_mix.csv adds up to the totals in README.md.
"""

from __future__ import annotations

import csv
import tempfile
from pathlib import Path

import sentencepiece as spm
import torch
from omegaconf import OmegaConf, open_dict

import nemo.collections.asr as nemo_asr
from nemo.collections.asr.modules import RNNTDecoder, RNNTJoint

HERE = Path(__file__).parent
REAL_VOCAB = 16384
TEXT = [
    "the quick brown fox jumps over the lazy dog", "der schnelle braune fuchs springt",
    "le renard brun rapide saute", "быстрая коричневая лиса прыгает",
    "कुछ अणुओं में अस्थिर केंद्रक होता है", "দ্রুত বাদামী শিয়াল লাফ দেয়",
    "விரைவான பழுப்பு நரி குதிக்கிறது", "تیز بھوری لومڑی چھلانگ لگاتی ہے",
]


def tiny_tokenizer(workdir: Path) -> Path:
    (workdir / "text.txt").write_text("\n".join(TEXT * 20), encoding="utf-8")
    spm.SentencePieceTrainer.train(input=str(workdir / "text.txt"), model_prefix=str(workdir / "tokenizer"),
                                   model_type="bpe", vocab_size=200, character_coverage=1.0,
                                   hard_vocab_limit=False, bos_id=-1, eos_id=-1)
    sp = spm.SentencePieceProcessor(model_file=str(workdir / "tokenizer.model"))
    (workdir / "vocab.txt").write_text("".join(sp.id_to_piece(i) + "\n" for i in range(sp.get_piece_size())),
                                       encoding="utf-8")
    return workdir


def count(module: torch.nn.Module) -> int:
    return sum(p.numel() for p in module.parameters())


def check(cfg_files: list[Path], tokenizer_dir: Path) -> None:
    cfg = OmegaConf.merge(*[OmegaConf.load(f) for f in cfg_files])
    model_cfg = cfg.model
    with open_dict(model_cfg):
        model_cfg.tokenizer.dir = str(tokenizer_dir)
        model_cfg.train_ds = None          # no data on a laptop; the trainer config is checked by reading it
        model_cfg.validation_ds = None
    model = nemo_asr.models.EncDecRNNTBPEModel(cfg=model_cfg)
    model.eval()
    with torch.no_grad():
        audio = torch.randn(1, 32000)
        enc, enc_len = model.forward(input_signal=audio, input_signal_length=torch.tensor([32000]))
    encoder = count(model.encoder)

    dec_cfg = OmegaConf.to_container(model_cfg.decoder)
    dec_cfg["vocab_size"] = REAL_VOCAB
    joint_cfg = OmegaConf.to_container(model_cfg.joint)
    joint_cfg.update(num_classes=REAL_VOCAB, vocabulary=None)
    decoder = count(RNNTDecoder(**{k: v for k, v in dec_cfg.items() if k != "_target_"}))
    joint = count(RNNTJoint(**{k: v for k, v in joint_cfg.items() if k != "_target_"}))
    other = count(model) - count(model.encoder) - count(model.decoder) - count(model.joint)
    print(f"{' + '.join(f.name for f in cfg_files)}")
    print(f"  builds and runs: 2 s of audio -> encoder output {tuple(enc.shape)} ({enc_len.item()} frames, 8x subsampling)")
    print(f"  parameters at {REAL_VOCAB:,} pieces: encoder {encoder:,} + decoder {decoder:,} + joint {joint:,}"
          f" + other {other:,} = {encoder + decoder + joint + other:,}")
    print(f"  trainer: {cfg.trainer.devices} GPUs x accumulate {cfg.trainer.accumulate_grad_batches}, "
          f"{cfg.trainer.max_steps:,} steps, {cfg.trainer.precision}")


def check_data_mix() -> None:
    rows = list(csv.DictReader((HERE / "data_mix.csv").open()))
    plan_b = sum(int(r["used_hours"]) for r in rows if r["plan"] == "B")
    plan_a = plan_b + sum(int(r["used_hours"]) for r in rows if r["plan"] == "A")
    print(f"data_mix.csv: plan B uses {plan_b:,} h; plan A uses {plan_a:,} h")
    assert plan_b == 97474, plan_b


def main() -> None:
    check_data_mix()
    with tempfile.TemporaryDirectory() as tmp:
        tok = tiny_tokenizer(Path(tmp))
        check([HERE / "fastconformer_tdt_600m.yaml"], tok)
        check([HERE / "fastconformer_tdt_600m.yaml", HERE / "fastconformer_tdt_rehearsal.yaml"], tok)


if __name__ == "__main__":
    main()
