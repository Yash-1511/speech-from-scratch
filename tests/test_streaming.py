import random

import pytest
import torch

from sfs.audio import FeatureConfig, load_audio, wave_to_features
from sfs.ctc import greedy_decode
from sfs.data import read_manifest
from sfs.models import build_ctc_model
from sfs.streaming import StreamingConfig, StreamingRecognizer, expected_latency_ms, simulate_stream
from sfs.synthetic import make_tone_corpus, tone_training_config, tone_utterance
from sfs.text import CharTokenizer
from sfs.train import train
from sfs.transcribe import LoadedModel, load_model, transcribe
from sfs.transducer import build_transducer


def random_model(decoder="ctc", seed=0):
    torch.manual_seed(seed)
    tok = CharTokenizer("abcde")
    kw = dict(n_mels=40, d_model=32, n_layers=2, n_heads=4, conv_kernel=7, dropout=0.0, subsampling=8)
    if decoder == "ctc":
        model = build_ctc_model(tok.vocab_size, **kw)
    else:
        model = build_transducer(tok.vocab_size, durations=[0, 1, 2, 3] if decoder == "tdt" else None,
                                 pred_dim=32, joint_dim=32, **kw)
    return LoadedModel(model.eval(), tok, FeatureConfig(n_mels=40), torch.device("cpu"))


@pytest.fixture(scope="module")
def trained(tmp_path_factory):
    d = tmp_path_factory.mktemp("stream")
    train_manifest = make_tone_corpus(d / "train", 240, seed=10)
    test_manifest = make_tone_corpus(d / "test", 20, seed=20)
    train(tone_training_config(d / "run", train_manifest, test_manifest, max_steps=200))
    return load_model(d / "run" / "checkpoints" / "last.pt", device="cpu"), read_manifest(test_manifest)


@pytest.mark.parametrize("decoder", ["ctc", "rnnt", "tdt"])
def test_one_big_chunk_is_exactly_offline(decoder):
    loaded = random_model(decoder)
    wave = tone_utterance("abcdeab", random.Random(0))
    report = simulate_stream(loaded, wave, StreamingConfig(chunk_ms=60_000, left_ms=0, lookahead_ms=0))
    assert len(report.steps) == 1
    assert report.text == transcribe(loaded, wave)


def test_ctc_chunks_glue_without_doubling_letters():
    loaded = random_model("ctc")
    feats = wave_to_features(tone_utterance("aabbccdd", random.Random(1)), loaded.features)[None]
    with torch.no_grad():
        enc, _ = loaded.model.encoder(feats, torch.tensor([feats.shape[1]]))
        whole = greedy_decode(loaded.model.head(enc).log_softmax(-1))[0]
    for cut in range(1, enc.shape[1]):
        rec = StreamingRecognizer(loaded)
        with torch.no_grad():
            pieces = rec._decode(enc[0, :cut], 0) + rec._decode(enc[0, cut:], cut)
        assert pieces == whole


@pytest.mark.parametrize("decoder", ["rnnt", "tdt"])
def test_transducer_walk_resumes_across_chunks(decoder):
    loaded = random_model(decoder, seed=3)
    feats = wave_to_features(tone_utterance("abcabc", random.Random(2)), loaded.features)[None]
    lengths = torch.tensor([feats.shape[1]])
    whole = loaded.model.greedy_decode(feats, lengths)[0].tokens
    with torch.no_grad():
        enc, _ = loaded.model.encoder(feats, lengths)
    for cuts in ([3], [1, 2, 5], list(range(1, enc.shape[1]))):
        rec = StreamingRecognizer(loaded)
        tokens, bounds = [], [0, *cuts, enc.shape[1]]
        with torch.no_grad():
            for a, b in zip(bounds, bounds[1:]):
                tokens += rec._decode(enc[0, a:b], a)
        assert tokens == whole


def test_streaming_matches_offline_when_chunks_are_large_enough(trained):
    loaded, entries = trained
    waves = [load_audio(e["audio_filepath"], 16000)[0] for e in entries]
    offline = [transcribe(loaded, w) for w in waves]
    assert offline == [e["text"] for e in entries]

    def matches(cfg):
        return sum(simulate_stream(loaded, w, cfg).text == o for w, o in zip(waves, offline))

    assert matches(StreamingConfig(chunk_ms=960, left_ms=1280, lookahead_ms=320)) == len(waves)
    # 320 ms chunks with context: the lesson's default; the trained weights vary with thread count, so allow one clip.
    assert matches(StreamingConfig(chunk_ms=320, left_ms=1280, lookahead_ms=160)) >= len(waves) - 1
    # 80 ms chunks with no context at all: each chunk sees a sliver of one tone and guesses.
    assert matches(StreamingConfig(chunk_ms=80, left_ms=0, lookahead_ms=0)) < len(waves) // 2


def test_latency_per_chunk(trained):
    loaded, entries = trained
    wave = load_audio(entries[0]["audio_filepath"], 16000)[0]
    cfg = StreamingConfig(chunk_ms=160, left_ms=640, lookahead_ms=80)
    report = simulate_stream(loaded, wave, cfg, piece_ms=10)
    live = [s for s in report.steps if s.audio_seconds * 16000 < wave.shape[0]]
    assert len(live) >= 3
    for s in live:
        # Text up to `decoded_seconds` is out exactly one lookahead after its audio arrived.
        assert s.audio_seconds - s.decoded_seconds == pytest.approx(0.08, abs=0.011)
        assert s.compute_ms > 0
    assert report.mean_compute_ms < cfg.chunk_ms, "the tiny model must keep up with real time on CPU"
    print(f"mean compute per 160 ms chunk: {report.mean_compute_ms:.1f} ms")


def test_expected_latency_ms():
    lat = expected_latency_ms(StreamingConfig(chunk_ms=320, lookahead_ms=160), compute_ms=10)
    assert lat == {"average": 330, "worst": 490}


def test_window_sizes_round_to_encoder_frames():
    rec = StreamingRecognizer(random_model(), StreamingConfig(chunk_ms=100, left_ms=330, lookahead_ms=50))
    assert (rec.chunk, rec.left, rec.lookahead) == (8, 32, 0)
    with pytest.raises(ValueError):
        StreamingRecognizer(random_model(), StreamingConfig(chunk_ms=40))
