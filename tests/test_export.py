import pytest
import torch

pytest.importorskip("onnxruntime")

from sfs.export import (
    OnnxCTC, compare_variants, export_onnx, measure_variants, quantize_int8, quantize_onnx, quantize_weights,
    state_dict_bytes,
)
from sfs.models import build_ctc_model
from sfs.synthetic import make_tone_corpus, tone_training_config
from sfs.train import train
from sfs.transcribe import load_model


def small_model():
    torch.manual_seed(0)
    return build_ctc_model(7, n_mels=40, d_model=32, n_layers=2, n_heads=4, conv_kernel=7, dropout=0.0,
                           subsampling=8).eval()


def test_quantize_weights_error_shrinks_with_bits():
    w = torch.randn(64, 64)
    errors = []
    for bits in (2, 4, 8):
        q, scale = quantize_weights(w, bits)
        assert q.abs().max() <= 2 ** (bits - 1)
        assert (q * scale - w).abs().max() <= scale / 2 + 1e-6
        errors.append((q * scale - w).abs().mean().item())
    assert errors[0] > errors[1] > errors[2]


def test_int8_model_is_smaller_and_close():
    model = small_model()
    int8 = quantize_int8(model)
    assert state_dict_bytes(int8) < 0.7 * state_dict_bytes(model)
    feats, lengths = torch.randn(1, 120, 40), torch.tensor([120])
    with torch.no_grad():
        a, b = model(feats, lengths)[0], int8(feats, lengths)[0]
    assert (a.exp() - b.exp()).abs().max() < 0.05


def test_dynamic_onnx_matches_pytorch_at_any_length(tmp_path):
    model = small_model()
    run = OnnxCTC(export_onnx(model, tmp_path / "m.onnx", n_mels=40, frames=160))
    assert run.frames is None
    for t in (97, 333):
        feats = torch.randn(1, t, 40)
        with torch.no_grad():
            expected, expected_lengths = model(feats, torch.tensor([t]))
        got, got_lengths = run(feats, torch.tensor([t]))
        assert got.shape == expected.shape
        assert torch.equal(got_lengths, expected_lengths)
        assert torch.allclose(got, expected, atol=1e-4)
    feats, lengths = torch.randn(3, 250, 40), torch.tensor([250, 180, 90])
    with torch.no_grad():
        expected, expected_lengths = model(feats, lengths)
    got, got_lengths = run(feats, lengths)
    assert torch.equal(got_lengths, expected_lengths)
    for i, n in enumerate(expected_lengths.tolist()):
        assert torch.allclose(got[i, :n], expected[i, :n], atol=1e-4)


def test_fixed_window_onnx_matches_pytorch(tmp_path):
    model = small_model()
    run = OnnxCTC(export_onnx(model, tmp_path / "m.onnx", n_mels=40, frames=160, dynamic=False))
    assert run.frames == 160
    for t in (160, 97):
        feats = torch.randn(1, t, 40)
        padded = torch.cat([feats, torch.zeros(1, 160 - t, 40)], dim=1)
        with torch.no_grad():
            expected, expected_lengths = model(padded, torch.tensor([t]))
        got, got_lengths = run(feats, torch.tensor([t]))
        assert torch.equal(got_lengths, expected_lengths)
        n = int(expected_lengths[0])
        assert torch.allclose(got[:, :n], expected[:, :n], atol=1e-4)
    with pytest.raises(ValueError):
        run(torch.randn(1, 161, 40), torch.tensor([161]))


def test_onnx_int8_runs_and_is_smaller(tmp_path):
    fp32 = export_onnx(small_model(), tmp_path / "m.onnx", n_mels=40, frames=160)
    int8 = quantize_onnx(fp32, tmp_path / "m.int8.onnx")
    assert int8.stat().st_size < fp32.stat().st_size
    feats = torch.randn(1, 160, 40)
    a, _ = OnnxCTC(fp32)(feats, torch.tensor([160]))
    b, _ = OnnxCTC(int8)(feats, torch.tensor([160]))
    assert (a.exp() - b.exp()).abs().max() < 0.1


def test_measure_variants(tmp_path):
    rows = measure_variants(small_model(), 40, tmp_path, frames=160, repeats=2)
    assert [r["name"] for r in rows] == ["pytorch float32", "pytorch int8", "onnx float32", "onnx int8"]
    assert all(r["bytes"] > 0 and r["ms_per_window"] > 0 for r in rows)


def test_compare_variants_on_tone_alphabet(tmp_path):
    train_manifest = make_tone_corpus(tmp_path / "train", 240, seed=10)
    test_manifest = make_tone_corpus(tmp_path / "test", 20, seed=20)
    train(tone_training_config(tmp_path / "run", train_manifest, test_manifest, max_steps=200))
    loaded = load_model(tmp_path / "run" / "checkpoints" / "last.pt", device="cpu")
    rows = {r["name"]: r for r in compare_variants(loaded, test_manifest, tmp_path / "onnx", frames=200)}
    for name, r in rows.items():
        print(f"{name:16s} {r['bytes'] / 1e6:5.2f} MB {r['ms_per_utterance']:6.2f} ms  WER {r['wer']:.1%}")
    base = rows["pytorch float32"]
    assert base["wer"] < 0.05
    assert rows["pytorch int8"]["bytes"] < 0.7 * base["bytes"]
    assert rows["onnx int8"]["bytes"] < 0.7 * rows["onnx float32"]["bytes"]
    for r in rows.values():
        assert r["wer"] - base["wer"] <= 0.05
