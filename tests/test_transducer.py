import math

import pytest
import torch

from sfs.models import ConformerEncoder
from sfs.transducer import (
    DEFAULT_DURATIONS, Hypothesis, JointNetwork, PredictionNetwork, Transducer, build_transducer, rnnt_alpha,
    rnnt_log_likelihood, rnnt_loss, tdt_alpha, tdt_log_likelihood, tdt_loss,
)


def random_grid(B, T, U, V, seed=0):
    g = torch.Generator().manual_seed(seed)
    return torch.randn(B, T, U + 1, V, generator=g).log_softmax(-1)


def brute_force_rnnt(lp, y, blank=0):
    """Sum over every path by explicit recursion: from (t, u), write y[u] (up) or blank (right)."""
    T, U = lp.shape[0], len(y)

    def walk(t, u):
        total = []
        if u < U:
            total.append(lp[t, u, y[u]].item() + walk(t, u + 1))
        if t == T - 1:
            if u == U:
                total.append(lp[t, u, blank].item())             # the final blank ends the walk
        else:
            total.append(lp[t, u, blank].item() + walk(t + 1, u))
        return math.log(sum(math.exp(x) for x in total)) if total else -math.inf

    return walk(0, 0)


def brute_force_tdt(tok, dur, y, durations, blank=0):
    T, U = tok.shape[0], len(y)

    def walk(t, u):
        if t == T:
            return 0.0 if u == U else -math.inf
        total = []
        for k, d in enumerate(durations):
            if t + d > T:
                continue
            if d >= 1:
                total.append(tok[t, u, blank].item() + dur[t, u, k].item() + walk(t + d, u))
            if u < U:
                total.append(tok[t, u, y[u]].item() + dur[t, u, k].item() + walk(t + d, u + 1))
        finite = [x for x in total if x > -math.inf]
        return math.log(sum(math.exp(x) for x in finite)) if finite else -math.inf

    return walk(0, 0)


def test_rnnt_loss_equals_brute_force_sum_over_paths():
    lp = random_grid(2, 5, 3, 4)
    targets = torch.tensor([[1, 2, 2], [3, 1, 0]])
    in_lens, tgt_lens = torch.tensor([5, 4]), torch.tensor([3, 2])
    ll = rnnt_log_likelihood(lp, targets, in_lens, tgt_lens)
    for b in range(2):
        expected = brute_force_rnnt(lp[b, : in_lens[b], : tgt_lens[b] + 1], targets[b, : tgt_lens[b]].tolist())
        assert ll[b].item() == pytest.approx(expected, abs=1e-5)
    assert rnnt_loss(lp, targets, in_lens, tgt_lens).item() == pytest.approx(-ll.mean().item())
    assert rnnt_loss(lp, targets, in_lens, tgt_lens, reduction="none").shape == (2,)
    assert rnnt_alpha(lp, targets).shape == (2, 5, 4)


def test_rnnt_loss_has_finite_gradients():
    logits = torch.randn(2, 6, 4, 5, requires_grad=True)
    loss = rnnt_loss(logits.log_softmax(-1), torch.tensor([[1, 2, 3], [4, 4, 0]]), torch.tensor([6, 3]),
                     torch.tensor([3, 2]))
    loss.backward()
    assert torch.isfinite(logits.grad).all() and logits.grad.abs().sum() > 0


@pytest.mark.parametrize("durations", [DEFAULT_DURATIONS, (1, 2), (0, 1, 3)])
def test_tdt_loss_equals_brute_force_sum_over_paths(durations):
    g = torch.Generator().manual_seed(1)
    tok = torch.randn(2, 5, 3, 4, generator=g).log_softmax(-1)
    dur = torch.randn(2, 5, 3, len(durations), generator=g).log_softmax(-1)
    targets = torch.tensor([[1, 2], [3, 0]])
    in_lens, tgt_lens = torch.tensor([5, 3]), torch.tensor([2, 1])
    ll = tdt_log_likelihood(tok, dur, targets, in_lens, tgt_lens, durations)
    for b in range(2):
        T, U = in_lens[b], tgt_lens[b]
        expected = brute_force_tdt(tok[b, :T, : U + 1], dur[b, :T, : U + 1], targets[b, :U].tolist(), durations)
        assert ll[b].item() == pytest.approx(expected, abs=1e-5)
    assert tdt_alpha(tok, dur, targets, in_lens, durations).shape == (2, 6, 3)
    loss = tdt_loss(tok.requires_grad_(), dur, targets, in_lens, tgt_lens, durations)
    loss.backward()
    assert torch.isfinite(tok.grad).all()


def test_networks_shapes():
    pred = PredictionNetwork(6, dim=16)
    assert pred(torch.tensor([[1, 2, 3]])).shape == (1, 4, 16)
    out, state = pred.step(0)
    assert out.shape == (16,) and len(state) == 2
    joint = JointNetwork(8, 16, 12, 6, num_durations=5)
    assert joint(torch.randn(2, 7, 1, 8), torch.randn(2, 1, 4, 16)).shape == (2, 7, 4, 11)


def test_transducer_forward_and_decode_shapes():
    torch.manual_seed(0)
    for durations in (None, DEFAULT_DURATIONS):
        model = build_transducer(6, n_mels=40, durations=durations, d_model=32, n_layers=1, n_heads=2,
                                 conv_kernel=5).eval()
        loss = model(torch.randn(2, 80, 40), torch.tensor([80, 60]), torch.tensor([[1, 2, 3], [4, 0, 0]]),
                     torch.tensor([3, 1]))
        assert loss.dim() == 0 and torch.isfinite(loss)
        hyps = model.greedy_decode(torch.randn(2, 80, 40), torch.tensor([80, 60]))
        assert len(hyps) == 2 and isinstance(hyps[0], Hypothesis) and hyps[0].path[0] == (0, 0)
        assert hyps[0].path[-1][0] >= 20 and hyps[0].steps == len(hyps[0].path) - 1
    with pytest.raises(ValueError):
        Transducer(ConformerEncoder(40, 32, 1, 2, conv_kernel=5), 6, durations=(0, 2))


class FrameNumbers(torch.nn.Module):
    """Encoder stand-in: frame t encodes to the number t."""
    d_model = 1

    def forward(self, feats, lengths):
        return torch.arange(float(feats.shape[1]))[None, :, None], lengths


class LastToken(PredictionNetwork):
    """Prediction stand-in: the state is the last token written."""

    def step(self, token, state=None):
        return torch.tensor([float(token)]), state


class ScriptedJoint(torch.nn.Module):
    """Joint stand-in: tokens 1, 2, 3 are heard on frames 4, 12 and 20; every other frame is silence.
    For TDT, the duration head picks the longest allowed jump that doesn't pass the next token."""

    def __init__(self, durations=None, frames=24):
        super().__init__()
        self.durations, self.frames, self.heard = durations, frames, {4: 1, 12: 2, 20: 3}

    def forward(self, f, g):
        t, last = int(f.item()), int(g.item())
        scores = torch.full((4 + (len(self.durations) if self.durations else 0),), -10.0)
        token = self.heard.get(t, 0)
        scores[token if token != last else 0] = 10.0
        if self.durations:
            gap = min([x for x in self.heard if x > t] + [self.frames]) - t
            scores[4 + self.durations.index(max(d for d in self.durations if d <= gap))] = 10.0
        return scores


def scripted(durations=None):
    model = Transducer(FrameNumbers(), vocab_size=4, pred_dim=8, joint_dim=8, durations=durations)
    model.prediction = LastToken(4, 8)
    model.joint = ScriptedJoint(list(durations) if durations else None)
    return model


def test_tdt_greedy_takes_fewer_steps_than_rnnt_greedy():
    feats, lens = torch.zeros(1, 24, 40), torch.tensor([24])
    rnnt = scripted().greedy_decode(feats, lens)[0]
    tdt = scripted(DEFAULT_DURATIONS).greedy_decode(feats, lens)[0]
    assert rnnt.tokens == tdt.tokens == [1, 2, 3]
    assert rnnt.steps == 24 + 3                       # one step per frame plus one per token
    assert tdt.steps < rnnt.steps / 2, (tdt.steps, rnnt.steps)
    assert tdt.path[-1] == (24, 3) and sum(tdt.durations) == 24
