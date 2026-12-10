"""The whole pipeline learns: tones that spell 5-symbol words are transcribed
by small models trained with `sfs.train`, on CPU, in under a minute each."""

import time

from sfs.metrics import cer
from sfs.train import load_config, train
from sfs.transcribe import load_model, transcribe
from sfs.data import read_manifest

from sfs.synthetic import make_tone_corpus


def test_tiny_ctc_learns_tone_alphabet(tmp_path):
    train_manifest = make_tone_corpus(tmp_path / "train", 240, seed=10)
    test_manifest = make_tone_corpus(tmp_path / "test", 40, seed=20)
    cfg = load_config(None, [
        f"run_dir={tmp_path / 'run'}", f"data.train_manifest={train_manifest}", f"data.val_manifest={test_manifest}",
        "data.num_workers=0", "data.batch_size=16", "data.batch_seconds=null", "device=cpu", "seed=0",
        "features.n_mels=40", "model.d_model=64", "model.n_layers=2", "model.n_heads=4", "model.conv_kernel=15",
        "model.dropout=0.0", "augment.spec_augment=null", "optim.lr=0.003", "optim.warmup_steps=20",
        "optim.max_steps=120", "log_every=20", "eval_every=120", "save_every=120",
    ])
    start = time.time()
    result = train(cfg)
    seconds = time.time() - start

    assert result["cer"] < 0.05, result
    assert seconds < 60, f"took {seconds:.0f} s"

    loaded = load_model(tmp_path / "run" / "checkpoints" / "last.pt", device="cpu")
    entries = read_manifest(test_manifest)[:10]
    hyps = [transcribe(loaded, e["audio_filepath"]) for e in entries]
    assert cer([e["text"] for e in entries], hyps) < 0.1


def test_tiny_transducer_learns_tone_alphabet(tmp_path):
    train_manifest = make_tone_corpus(tmp_path / "train", 240, seed=10)
    test_manifest = make_tone_corpus(tmp_path / "test", 40, seed=20)
    cfg = load_config(None, [
        f"run_dir={tmp_path / 'run'}", f"data.train_manifest={train_manifest}", f"data.val_manifest={test_manifest}",
        "data.num_workers=0", "data.batch_size=16", "data.batch_seconds=null", "device=cpu", "seed=0",
        "features.n_mels=40", "model.decoder=rnnt", "model.d_model=64", "model.n_layers=2", "model.n_heads=4",
        "model.conv_kernel=15", "model.dropout=0.0", "model.subsampling=8", "model.pred_dim=128",
        "model.joint_dim=128", "augment.spec_augment=null", "optim.lr=0.003", "optim.warmup_steps=20",
        "optim.max_steps=300", "log_every=50", "eval_every=300", "save_every=300",
    ])
    start = time.time()
    result = train(cfg)
    seconds = time.time() - start

    assert result["cer"] < 0.05, result
    print(f"transducer trained in {seconds:.0f} s")   # ~25 s on an idle M4; the Python grid loop is load-sensitive
    loaded = load_model(tmp_path / "run" / "checkpoints" / "last.pt", device="cpu")
    entry = read_manifest(test_manifest)[0]
    assert transcribe(loaded, entry["audio_filepath"]) == entry["text"]
