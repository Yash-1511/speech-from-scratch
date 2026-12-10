import itertools
import math

import pytest
import torch
import torch.nn.functional as F

from sfs.ctc import (
    NGramLM, alignment_segments, collapse, ctc_alpha, ctc_log_likelihood, ctc_loss_reference, extend_with_blanks,
    greedy_decode, prefix_beam_search, viterbi_alignment,
)


def random_log_probs(T, B, C, seed=0):
    g = torch.Generator().manual_seed(seed)
    return torch.randn(T, B, C, generator=g).log_softmax(-1)


def test_collapse_and_extend():
    assert collapse([3, 3, 0, 1, 1, 0, 0, 2]) == [3, 1, 2]
    assert collapse([1, 0, 1]) == [1, 1]
    assert collapse([1, 1]) == [1]
    assert extend_with_blanks([5, 6]) == [0, 5, 0, 6, 0]


def test_forward_equals_brute_force_sum_over_paths():
    lp = random_log_probs(5, 1, 3)[:, 0]
    target = [1, 1]
    total = -math.inf
    for path in itertools.product(range(3), repeat=5):
        if collapse(path) == target:
            total = torch.logaddexp(torch.tensor(total), sum(lp[t, s] for t, s in enumerate(path))).item()
    assert ctc_log_likelihood(lp, target).item() == pytest.approx(total, abs=1e-5)
    assert ctc_alpha(lp, target).shape == (5, 5)


@pytest.mark.parametrize("reduction", ["none", "sum", "mean"])
def test_reference_loss_equals_torch(reduction):
    T, B, C = 30, 4, 7
    logits = torch.randn(T, B, C, generator=torch.Generator().manual_seed(0), requires_grad=True)
    lp = logits.log_softmax(-1)
    targets = torch.tensor([[1, 2, 2, 3, 4, 5], [6, 6, 6, 0, 0, 0], [1, 2, 3, 4, 5, 6], [3, 0, 0, 0, 0, 0]])
    target_lengths = torch.tensor([6, 3, 6, 1])
    input_lengths = torch.tensor([30, 25, 12, 8])
    ours = ctc_loss_reference(lp, targets, input_lengths, target_lengths, reduction=reduction)
    ref = F.ctc_loss(lp, targets, input_lengths, target_lengths, reduction=reduction)
    assert torch.allclose(ours, ref, atol=1e-4)

    # torch's CTC backward assumes its input came from log_softmax, so compare gradients on the logits.
    g_ours, = torch.autograd.grad(ours.sum(), logits, retain_graph=True)
    g_ref, = torch.autograd.grad(F.ctc_loss(lp, targets, input_lengths, target_lengths, reduction=reduction).sum(),
                                 logits)
    assert torch.allclose(g_ours, g_ref, atol=1e-4)


def test_reference_loss_empty_target_and_impossible_target():
    lp = random_log_probs(4, 1, 3)[:, 0]
    assert ctc_log_likelihood(lp, []).item() == pytest.approx(lp[:, 0].sum().item(), abs=1e-5)
    assert ctc_log_likelihood(lp[:2], [1, 1]).item() == -math.inf          # "1 1" needs 3 frames


def peaky(path, C, sharp=8.0):
    logits = torch.full((len(path), C), 0.0)
    for t, s in enumerate(path):
        logits[t, s] = sharp
    return logits.log_softmax(-1)


def test_greedy_decode():
    lp = torch.stack([peaky([1, 1, 0, 2, 2, 0, 2], 4), peaky([3, 0, 3, 3, 0, 0, 0], 4)])
    assert greedy_decode(lp) == [[1, 2, 2], [3, 3]]
    assert greedy_decode(lp, torch.tensor([3, 7])) == [[1], [3, 3]]


def test_beam_search_agrees_with_greedy_on_peaky_input():
    lp = peaky([1, 1, 0, 2, 2, 0, 2, 3], 5)
    best, score = prefix_beam_search(lp, beam_size=4)[0]
    assert best == [1, 2, 2, 3]
    assert score == pytest.approx(ctc_log_likelihood(lp, best).item(), abs=1e-3)   # pruned paths are tiny


def test_beam_search_finds_prefix_greedy_misses():
    # Greedy picks blank at both frames, but "1" has more total probability spread over its paths.
    p = torch.tensor([[0.4, 0.35, 0.25], [0.4, 0.35, 0.25]]).log()
    assert greedy_decode(p[None]) == [[]]
    hyps = prefix_beam_search(p, beam_size=4, prune_top_k=None)
    scores = {tuple(h): s for h, s in hyps}
    for prefix, s in scores.items():
        assert s == pytest.approx(ctc_log_likelihood(p, list(prefix)).item(), abs=1e-5)
    assert hyps[0][0] == [1]


def test_beam_search_lm_hook_changes_the_winner():
    p = torch.tensor([[0.1, 0.46, 0.44], [0.9, 0.05, 0.05]]).log()
    assert prefix_beam_search(p)[0][0] == [1]
    lm = NGramLM(order=2, vocab_size=3).fit([[2], [2], [2, 2]])
    assert lm((), 2) > lm((), 1)
    assert prefix_beam_search(p, lm=lm, lm_weight=1.0)[0][0] == [2]


def test_viterbi_alignment_is_the_best_valid_path():
    lp = random_log_probs(6, 1, 4, seed=3)[:, 0]
    target = [1, 2, 2]
    path, score = viterbi_alignment(lp, target)
    assert len(path) == 6 and collapse(path) == target
    best = max((sum(lp[t, s].item() for t, s in enumerate(p)), p)
               for p in itertools.product(range(4), repeat=6) if collapse(p) == target)
    assert score == pytest.approx(best[0], abs=1e-5)
    with pytest.raises(ValueError):
        viterbi_alignment(lp[:3], target)


def test_alignment_segments():
    assert alignment_segments([0, 1, 1, 0, 2, 0, 2, 2]) == [(1, 1, 3), (2, 4, 5), (2, 6, 8)]
    assert alignment_segments([0, 0]) == []
