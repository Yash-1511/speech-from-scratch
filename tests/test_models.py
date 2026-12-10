import math

import pytest
import torch

from sfs.models import (
    MODEL_SIZES, ConformerBlock, ConformerEncoder, Conv2dSubsampling, CTCModel, MultiHeadSelfAttention,
    RelPositionMultiHeadAttention, TransformerEncoder, build_ctc_model, count_parameters, model_config,
)
from sfs.models.attention import padding_mask, relative_position_encoding, sinusoidal_encoding
from sfs.models.conformer import ConvModule, FeedForward
from sfs.models.subsampling import subsampled_lengths
from sfs.models.transformer import TransformerBlock


@pytest.mark.parametrize("factor", [4, 8])
def test_subsampling_shapes_and_lengths(factor):
    sub = Conv2dSubsampling(80, 64, factor)
    x = torch.randn(2, 203, 80)
    y, lens = sub(x, torch.tensor([203, 150]))
    assert y.shape == (2, lens[0].item(), 64)
    assert lens[0].item() == math.ceil(203 / factor) and lens[1].item() == math.ceil(150 / factor)
    assert torch.equal(subsampled_lengths(torch.tensor([100]), factor), torch.tensor([math.ceil(100 / factor)]))


def test_sinusoidal_and_relative_encodings():
    enc = sinusoidal_encoding(torch.arange(10), 16)
    assert enc.shape == (10, 16) and torch.allclose(enc[0, 1::2], torch.ones(8))
    rel = relative_position_encoding(5, 16)
    assert rel.shape == (9, 16)
    assert torch.allclose(rel[4], sinusoidal_encoding(torch.tensor([0]), 16)[0])     # middle row is distance 0
    assert padding_mask(torch.tensor([2, 3]), 3).tolist() == [[True, True, False], [True, True, True]]


def test_attention_ignores_padded_keys():
    torch.manual_seed(0)
    for attn in (MultiHeadSelfAttention(32, 4), RelPositionMultiHeadAttention(32, 4)):
        attn.eval()
        x = torch.randn(1, 6, 32)
        padded = torch.cat([x, torch.randn(1, 3, 32) * 100], dim=1)
        full = attn(x, torch.ones(1, 6, dtype=torch.bool))
        masked = attn(padded, padding_mask(torch.tensor([6]), 9))
        assert torch.allclose(full, masked[:, :6], atol=1e-5)
        assert attn.last_weights[0, :, :, 6:].abs().max() == 0


def test_relative_position_term_depends_on_distance():
    """Check the gather against a direct loop: position score (i, j) uses the encoding of i - j."""
    torch.manual_seed(0)
    attn = RelPositionMultiHeadAttention(16, 2)
    t = 5
    q = torch.randn(1, 2, t, 8)
    k = torch.zeros(1, 2, t, 8)                                # zero keys leave only the position term
    scores = attn.scores(q, k)
    r = relative_position_encoding(t, 16)
    p = attn.pos(r).view(2 * t - 1, 2, 8)
    for i in range(t):
        for j in range(t):
            row = (t - 1) - (i - j)                             # row of distance i - j
            expected = ((q[0, :, i] + attn.pos_bias_v) * p[row]).sum(-1)
            assert torch.allclose(scores[0, :, i, j], expected, atol=1e-5)


def test_conformer_pieces():
    x = torch.randn(2, 7, 32)
    assert FeedForward(32)(x).shape == x.shape
    assert ConvModule(32, 5)(x).shape == x.shape
    assert ConformerBlock(32, 4, conv_kernel=5)(x).shape == x.shape
    assert TransformerBlock(32, 4)(x).shape == x.shape


@pytest.mark.parametrize("cls", [ConformerEncoder, TransformerEncoder])
def test_encoders_are_padding_invariant(cls):
    torch.manual_seed(0)
    kwargs = dict(n_mels=40, d_model=32, n_layers=2, n_heads=4, dropout=0.0)
    if cls is ConformerEncoder:
        kwargs["conv_kernel"] = 5
    enc = cls(**kwargs).eval()
    a = torch.randn(1, 80, 40)
    batch = torch.cat([torch.cat([a, torch.zeros(1, 40, 40)], 1), torch.randn(1, 120, 40)])
    out_a, len_a = enc(a, torch.tensor([80]))
    out_b, len_b = enc(batch, torch.tensor([80, 120]))
    assert len_a.item() == len_b[0].item() == 20
    assert torch.allclose(out_a[0], out_b[0, :20], atol=1e-4)


def test_ctc_model_outputs_log_probs():
    model = build_ctc_model(30, n_mels=40, size="tiny", d_model=32, n_layers=1, n_heads=4)
    log_probs, lens = model(torch.randn(2, 100, 40), torch.tensor([100, 60]))
    assert isinstance(model, CTCModel)
    assert log_probs.shape == (2, 25, 30) and lens.tolist() == [25, 15]
    assert torch.allclose(log_probs.exp().sum(-1), torch.ones(2, 25), atol=1e-5)
    tr = build_ctc_model(30, n_mels=40, encoder="transformer", d_model=32, n_layers=1, n_heads=4)
    assert tr(torch.randn(1, 40, 40), torch.tensor([40]))[0].shape == (1, 10, 30)
    with pytest.raises(ValueError):
        build_ctc_model(30, encoder="lstm")


@pytest.mark.parametrize("size,low,high", [("tiny", 4e6, 6e6), ("small", 25e6, 35e6), ("base", 85e6, 115e6)])
def test_named_sizes_have_the_advertised_parameter_counts(size, low, high):
    n = count_parameters(build_ctc_model(30, n_mels=80, size=size))
    assert low <= n <= high, f"{size}: {n:,}"


def test_model_config_overrides():
    assert model_config("tiny", subsampling=8)["subsampling"] == 8
    assert set(MODEL_SIZES) == {"tiny", "small", "base"}
    with pytest.raises(ValueError):
        model_config("huge")
