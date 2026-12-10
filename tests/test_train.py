import csv
import json

import pytest
import torch

from sfs.text import BPETokenizer, CharTokenizer
from sfs.train import (
    DEFAULTS, build_tokenizer, ctc_loss, load_config, lr_at, main as train_main, merge, pick_device, pick_precision,
)
from sfs.transcribe import evaluate_manifest, load_model, main as transcribe_main, transcribe


def test_lr_schedule_warms_up_then_decays():
    lrs = [lr_at(s, 1.0, warmup_steps=10, max_steps=110, min_lr_ratio=0.1) for s in range(120)]
    assert lrs[0] == pytest.approx(0.1) and lrs[9] == pytest.approx(1.0)
    assert lrs[10] == pytest.approx(1.0) and lrs[60] == pytest.approx(0.55)
    assert lrs[110] == pytest.approx(0.1) and lrs[119] == pytest.approx(0.1)
    assert all(a >= b for a, b in zip(lrs[10:], lrs[11:]))


def test_load_config_layers(tmp_path):
    path = tmp_path / "c.yaml"
    path.write_text("optim:\n  lr: 0.01\nmodel:\n  size: small\n")
    cfg = load_config(path, ["optim.max_steps=7", "data.train_manifest=x.jsonl", "model.d_model=64"])
    assert cfg["optim"]["lr"] == 0.01 and cfg["optim"]["max_steps"] == 7 and cfg["optim"]["warmup_steps"] == 1000
    assert cfg["model"] == {"encoder": "conformer", "size": "small", "decoder": "ctc", "d_model": 64}
    assert DEFAULTS["optim"]["max_steps"] == 50000 and DEFAULTS["data"]["train_manifest"] is None
    assert merge({"a": {"b": 1, "c": 2}}, {"a": {"b": 3}}) == {"a": {"b": 3, "c": 2}}


def test_device_and_precision_choice():
    assert pick_device("cpu").type == "cpu"
    assert pick_device().type in ("cpu", "mps", "cuda")
    assert pick_precision("fp32", torch.device("cpu")) is None
    assert pick_precision("auto", torch.device("cpu")) is None
    assert pick_precision("bf16", torch.device("cpu")) == torch.bfloat16


def test_build_tokenizer(tmp_path):
    entries = [{"text": "abc ab"}, {"text": "cab"}]
    cfg = load_config(None, [f"run_dir={tmp_path}"])
    assert isinstance(build_tokenizer(cfg, entries), CharTokenizer)
    cfg = load_config(None, [f"run_dir={tmp_path}", "tokenizer.type=bpe", "tokenizer.vocab_size=8"])
    assert isinstance(build_tokenizer(cfg, entries * 10), BPETokenizer)


def test_ctc_loss_helper_matches_torch():
    lp = torch.randn(2, 10, 5).log_softmax(-1)
    tokens, tl, ol = torch.tensor([[1, 2], [3, 0]]), torch.tensor([2, 1]), torch.tensor([10, 8])
    ref = torch.nn.functional.ctc_loss(lp.transpose(0, 1), tokens, ol, tl, zero_infinity=True)
    assert torch.allclose(ctc_loss(lp, ol, tokens, tl, 0), ref)


def tiny_overrides(tmp_path, manifest, steps):
    return [f"run_dir={tmp_path / 'run'}", f"data.train_manifest={manifest}", f"data.val_manifest={manifest}",
            "data.num_workers=0", "data.batch_size=8", "data.batch_seconds=null", "device=cpu",
            "model.d_model=32", "model.n_layers=1", "model.n_heads=2", "model.conv_kernel=5", "features.n_mels=40",
            f"optim.max_steps={steps}", "optim.warmup_steps=2", "log_every=1", "eval_every=3", "save_every=3"]


def test_train_logs_checkpoints_resumes_and_transcribes(tmp_path, tone_corpus, capsys):
    config = tmp_path / "c.yaml"
    config.write_text("augment:\n  spec_augment: null\n")
    train_main(["--config", str(config), *tiny_overrides(tmp_path, tone_corpus, 3)])
    run = tmp_path / "run"
    rows = list(csv.DictReader((run / "metrics.csv").open()))
    assert [r["split"] for r in rows].count("val") == 1 and rows[0]["step"] == "1"
    records = [json.loads(line) for line in (run / "metrics.jsonl").open()]
    assert "examples" in records[-1] and records[-1]["wer"] >= 0
    assert (run / "checkpoints" / "last.pt").exists() and (run / "checkpoints" / "best.pt").exists()
    assert (run / "tokenizer.json").exists() and (run / "config.yaml").exists()

    train_main(["--config", str(config), *tiny_overrides(tmp_path, tone_corpus, 5)])
    assert "resumed from" in capsys.readouterr().out
    state = torch.load(run / "checkpoints" / "last.pt", weights_only=False)
    assert state["step"] == 5

    loaded = load_model(run / "checkpoints" / "last.pt", device="cpu")
    wav = tone_corpus.parent / "utt0000.wav"
    assert isinstance(transcribe(loaded, wav), str)
    assert isinstance(transcribe(loaded, wav, beam_size=4), str)
    transcribe_main(["--checkpoint", str(run / "checkpoints" / "last.pt"), "--device", "cpu", str(wav), str(wav)])
    assert capsys.readouterr().out.count("utt0000.wav") == 2
    scored = evaluate_manifest(loaded, tone_corpus)
    assert scored["utterances"] == 24 and 0 <= scored["cer"] and len(scored["pairs"]) == 24
    transcribe_main(["--checkpoint", str(run / "checkpoints" / "last.pt"), "--device", "cpu",
                     "--manifest", str(tone_corpus)])
    assert "WER=" in capsys.readouterr().out
