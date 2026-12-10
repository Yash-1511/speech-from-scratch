import random

import pytest

from sfs.data import read_manifest
from sfs.models import CTCModel, build_encoder
from sfs.models.transformer import TransformerEncoder
from sfs.synthetic import ALPHABET, FREQS, make_tone_corpus, tone_training_config, tone_utterance
from sfs.train import build_model
from sfs.transducer import Transducer


def test_tone_corpus_and_utterance(tmp_path):
    assert len(ALPHABET) == len(FREQS) == 5
    wave = tone_utterance("ab", random.Random(0), gap=(0.5, 0.5))
    assert wave.shape[0] > 16000                       # two tones plus two half-second gaps
    entries = read_manifest(make_tone_corpus(tmp_path, 5, seed=0, min_len=2, max_len=2))
    assert len(entries) == 5 and all(len(e["text"]) == 2 and set(e["text"]) <= set(ALPHABET) for e in entries)


def test_tone_training_config(tmp_path):
    cfg = tone_training_config(tmp_path / "run", tmp_path / "t.jsonl", tmp_path / "v.jsonl", "tdt",
                               max_steps=7, durations=[0, 1, 2], **{"optim.lr": 0.01})
    assert cfg["model"]["decoder"] == "tdt" and cfg["model"]["durations"] == [0, 1, 2]
    assert cfg["optim"]["max_steps"] == cfg["eval_every"] == 7 and cfg["optim"]["lr"] == 0.01
    assert cfg["run_dir"] == str(tmp_path / "run") and "pred_dim" in cfg["model"]
    assert "pred_dim" not in tone_training_config(tmp_path, "t", "v")["model"]


def test_build_model_picks_the_family():
    small = {"size": "tiny", "d_model": 32, "n_layers": 1, "n_heads": 2, "conv_kernel": 5}
    assert isinstance(build_model({**small, "decoder": "ctc"}, 10, 40), CTCModel)
    rnnt = build_model({**small, "decoder": "rnnt"}, 10, 40)
    tdt = build_model({**small, "decoder": "tdt"}, 10, 40)
    assert isinstance(rnnt, Transducer) and not rnnt.is_tdt and tdt.durations == [0, 1, 2, 3, 4]
    with pytest.raises(ValueError):
        build_model({"decoder": "las"}, 10, 40)
    assert isinstance(build_encoder(40, "transformer", d_model=32, n_layers=1, n_heads=2), TransformerEncoder)
