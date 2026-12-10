"""Connectionist Temporal Classification, by hand.

The model outputs, for every frame, a log-probability for each token and
for a special blank. A *path* picks one symbol per frame; collapsing a path
(merge repeats, then drop blanks) gives a transcript. CTC loss is minus the
log of the total probability of every path that collapses to the target.

Counting every path is exponential, so we use the forward ("alpha")
recursion over the target with a blank between every pair of letters:

    target "cat"  ->  extended  _ c _ a _ t _      (S = 2 * 3 + 1 states)

    alpha[t, s] = logsumexp(alpha[t-1, s],          stay on the same symbol
                            alpha[t-1, s-1],        step from the previous one
                            alpha[t-1, s-2])        skip a blank, allowed only
                  + log_probs[t, ext[s]]            between two different letters

Everything here works in log space so long utterances don't underflow.
`torch.nn.functional.ctc_loss` does the same thing fast; the tests check
that `ctc_loss_reference` agrees with it.

Used by lessons:
    m04-l01 alignment-problem   collapse, viterbi_alignment, alignment_segments
    m04-l02 ctc                 extend_with_blanks, ctc_alpha, ctc_log_likelihood, ctc_loss_reference
    m04-l03 ctc-decoding        greedy_decode, prefix_beam_search, NGramLM
"""

from __future__ import annotations

import math
from collections import defaultdict
from typing import Callable, Iterable, Sequence

import torch

NEG_INF = float("-inf")


# ---------------------------------------------------------------------------
# Paths and the forward algorithm
# ---------------------------------------------------------------------------

def collapse(path: Iterable[int], blank: int = 0) -> list[int]:
    """Merge repeated symbols, then remove blanks: `[c c _ a a _ _ t] -> [c a t]`."""
    out, prev = [], None
    for s in path:
        if s != prev and s != blank:
            out.append(int(s))
        prev = s
    return out


def extend_with_blanks(target: Sequence[int], blank: int = 0) -> list[int]:
    """`[c, a, t] -> [_, c, _, a, _, t, _]`."""
    ext = [blank]
    for y in target:
        ext += [int(y), blank]
    return ext


def ctc_alpha(log_probs: torch.Tensor, target: Sequence[int], blank: int = 0) -> torch.Tensor:
    """The full forward lattice `alpha [T, 2L+1]` for one utterance.

    `log_probs` is `[T, vocab]` (log-softmax output). `alpha[t, s]` is the
    log-probability of all partial paths through frame `t` that end in
    extended-target state `s`. The lessons plot this grid.
    """
    T = log_probs.shape[0]
    ext = torch.tensor(extend_with_blanks(target, blank), device=log_probs.device)
    S = len(ext)
    emit = log_probs[:, ext]                                            # [T, S]: log p of each state's symbol

    # A skip from s-2 to s is allowed when s is a letter that differs from the letter at s-2.
    can_skip = torch.zeros(S, dtype=torch.bool, device=log_probs.device)
    can_skip[2:] = (ext[2:] != blank) & (ext[2:] != ext[:-2])

    alpha = torch.full((T, S), NEG_INF, dtype=log_probs.dtype, device=log_probs.device)
    alpha[0, 0] = emit[0, 0]
    if S > 1:
        alpha[0, 1] = emit[0, 1]
    for t in range(1, T):
        prev = alpha[t - 1]
        from_prev = torch.cat([prev.new_full((1,), NEG_INF), prev])[:S]
        from_skip = torch.cat([prev.new_full((2,), NEG_INF), prev])[:S]
        from_skip = torch.where(can_skip, from_skip, torch.full_like(from_skip, NEG_INF))
        alpha[t] = _logsumexp(torch.stack([prev, from_prev, from_skip])) + emit[t]
    return alpha


def _logsumexp(x: torch.Tensor) -> torch.Tensor:
    """logsumexp over dim 0 that stays -inf, with a zero gradient, where every input is -inf.

    `torch.logsumexp` returns the right value there but a NaN gradient, and
    unreachable lattice cells (too early to have reached state s) are common.
    """
    m = x.max(dim=0).values
    m = torch.where(torch.isinf(m), torch.zeros_like(m), m)
    total = torch.exp(x - m).sum(dim=0)
    safe = torch.where(total > 0, total, torch.ones_like(total))
    return torch.where(total > 0, m + torch.log(safe), torch.full_like(m, NEG_INF))


def ctc_log_likelihood(log_probs: torch.Tensor, target: Sequence[int], blank: int = 0) -> torch.Tensor:
    """log P(target | audio): a valid path must end on the last letter or the final blank."""
    alpha = ctc_alpha(log_probs, target, blank)
    if len(target) == 0:
        return alpha[-1, -1]
    return _logsumexp(alpha[-1, -2:])


def ctc_loss_reference(log_probs: torch.Tensor, targets: torch.Tensor, input_lengths: torch.Tensor,
                       target_lengths: torch.Tensor, blank: int = 0, reduction: str = "mean") -> torch.Tensor:
    """Same arguments and result as `torch.nn.functional.ctc_loss`.

    `log_probs` is `[T, batch, vocab]`; `targets` is `[batch, max_target_len]`.
    `reduction="mean"` divides each loss by its target length, then averages.
    """
    losses = []
    for b in range(log_probs.shape[1]):
        lp = log_probs[: input_lengths[b], b]
        y = targets[b, : target_lengths[b]].tolist()
        losses.append(-ctc_log_likelihood(lp, y, blank))
    losses = torch.stack(losses)
    if reduction == "none":
        return losses
    if reduction == "sum":
        return losses.sum()
    return (losses / target_lengths.clamp(min=1).to(losses)).mean()


# ---------------------------------------------------------------------------
# Decoding
# ---------------------------------------------------------------------------

def greedy_decode(log_probs: torch.Tensor, lengths: torch.Tensor | None = None, blank: int = 0) -> list[list[int]]:
    """Best symbol per frame, then collapse. `log_probs` is `[batch, T, vocab]`."""
    best = log_probs.argmax(dim=-1).cpu()
    if lengths is None:
        lengths = torch.full((best.shape[0],), best.shape[1])
    return [collapse(best[b, : lengths[b]].tolist(), blank) for b in range(best.shape[0])]


def _logaddexp(*xs: float) -> float:
    m = max(xs)
    if m == NEG_INF:
        return NEG_INF
    return m + math.log(sum(math.exp(x - m) for x in xs))


LMHook = Callable[[tuple[int, ...], int], float]


def prefix_beam_search(log_probs: torch.Tensor, beam_size: int = 8, blank: int = 0, lm: LMHook | None = None,
                       lm_weight: float = 0.5, token_bonus: float = 0.0, prune_top_k: int | None = 16
                       ) -> list[tuple[list[int], float]]:
    """CTC prefix beam search over `log_probs [T, vocab]` for one utterance.

    Different paths that collapse to the same prefix are merged, so each beam
    entry keeps two numbers: the probability of the prefix with the path
    ending in a blank (`p_b`) and ending in its last letter (`p_nb`). The
    split matters for repeats: "l" + "l" only becomes "ll" if a blank sat
    between them.

    `lm(prefix, token)` is an optional hook returning log P(token | prefix)
    under a language model; each new token adds `lm_weight * lm + token_bonus`
    to that beam's score. Returns `(tokens, score)` pairs, best first.
    """
    lp = log_probs.detach().float().cpu()
    beams: dict[tuple[int, ...], tuple[float, float]] = {(): (0.0, NEG_INF)}
    lm_score: dict[tuple[int, ...], float] = {(): 0.0}

    for t in range(lp.shape[0]):
        frame = lp[t]
        candidates = range(frame.shape[0]) if prune_top_k is None else frame.topk(min(prune_top_k, frame.shape[0])).indices.tolist()
        nxt: dict[tuple[int, ...], list[float]] = defaultdict(lambda: [NEG_INF, NEG_INF])
        for prefix, (p_b, p_nb) in beams.items():
            for c in candidates:
                p = frame[c].item()
                if c == blank:
                    nb = nxt[prefix]
                    nb[0] = _logaddexp(nb[0], p_b + p, p_nb + p)
                    continue
                new = prefix + (c,)
                if new not in lm_score:
                    lm_score[new] = lm_score[prefix] + (lm_weight * lm(prefix, c) if lm else 0.0) + token_bonus
                if prefix and c == prefix[-1]:
                    nxt[new][1] = _logaddexp(nxt[new][1], p_b + p)          # needs a blank in between
                    nxt[prefix][1] = _logaddexp(nxt[prefix][1], p_nb + p)   # repeat merges into same prefix
                else:
                    nxt[new][1] = _logaddexp(nxt[new][1], p_b + p, p_nb + p)
        ranked = sorted(nxt.items(), key=lambda kv: _logaddexp(*kv[1]) + lm_score[kv[0]], reverse=True)
        beams = {k: (v[0], v[1]) for k, v in ranked[:beam_size]}

    final = [(list(k), _logaddexp(*v) + lm_score[k]) for k, v in beams.items()]
    return sorted(final, key=lambda x: x[1], reverse=True)


class NGramLM:
    """A token-level n-gram language model with add-k smoothing, small enough to read.

    Train on token-id sequences, then pass the instance as `lm=` to
    `prefix_beam_search`. Real systems use a word-level KenLM model; the
    hook has the same shape.
    """

    def __init__(self, order: int = 3, vocab_size: int | None = None, k: float = 0.1):
        self.order, self.k, self.vocab_size = order, k, vocab_size
        self.counts: dict[tuple[int, ...], dict[int, int]] = defaultdict(lambda: defaultdict(int))
        self.BOS = -1

    def fit(self, sequences: Iterable[Sequence[int]]) -> "NGramLM":
        seen = set()
        for seq in sequences:
            padded = [self.BOS] * (self.order - 1) + list(seq)
            for i in range(self.order - 1, len(padded)):
                self.counts[tuple(padded[i - self.order + 1: i])][padded[i]] += 1
                seen.add(padded[i])
        if self.vocab_size is None:
            self.vocab_size = len(seen) + 1
        return self

    def log_prob(self, prefix: Sequence[int], token: int) -> float:
        context = tuple(([self.BOS] * (self.order - 1) + list(prefix))[-(self.order - 1):]) if self.order > 1 else ()
        row = self.counts.get(context, {})
        total = sum(row.values())
        return math.log((row.get(token, 0) + self.k) / (total + self.k * self.vocab_size))

    def __call__(self, prefix: tuple[int, ...], token: int) -> float:
        return self.log_prob(prefix, token)


# ---------------------------------------------------------------------------
# Alignment for visualisation
# ---------------------------------------------------------------------------

def viterbi_alignment(log_probs: torch.Tensor, target: Sequence[int], blank: int = 0) -> tuple[list[int], float]:
    """The single most likely path that collapses to `target` (forced alignment).

    Same lattice as `ctc_alpha` with `max` in place of `logsumexp`, plus
    back-pointers. Returns `(frame_symbols, log_prob)`: one symbol id per
    frame (blanks included) and the path's log-probability.
    """
    lp = log_probs.detach().float().cpu()
    T = lp.shape[0]
    ext = extend_with_blanks(target, blank)
    S = len(ext)
    if T < len(target) + sum(1 for a, b in zip(target, target[1:]) if a == b):
        raise ValueError("too few frames for this target")

    score = torch.full((T, S), NEG_INF)
    back = torch.zeros((T, S), dtype=torch.long)
    score[0, 0] = lp[0, ext[0]]
    if S > 1:
        score[0, 1] = lp[0, ext[1]]
    for t in range(1, T):
        for s in range(S):
            options = [(score[t - 1, s].item(), s)]
            if s >= 1:
                options.append((score[t - 1, s - 1].item(), s - 1))
            if s >= 2 and ext[s] != blank and ext[s] != ext[s - 2]:
                options.append((score[t - 1, s - 2].item(), s - 2))
            best, arg = max(options)
            score[t, s] = best + lp[t, ext[s]]
            back[t, s] = arg

    last = [S - 1] if S == 1 else [S - 1, S - 2]
    s = max(last, key=lambda i: score[T - 1, i].item())
    total = score[T - 1, s].item()
    states = [s]
    for t in range(T - 1, 0, -1):
        s = back[t, s].item()
        states.append(s)
    return [ext[s] for s in reversed(states)], total


def alignment_segments(frame_symbols: Sequence[int], blank: int = 0) -> list[tuple[int, int, int]]:
    """Group a per-frame path into `(token, start_frame, end_frame_exclusive)` runs, blanks dropped.

    Two separate runs of the same token (split by a blank) stay separate.
    """
    segs, start = [], 0
    for t in range(1, len(frame_symbols) + 1):
        if t == len(frame_symbols) or frame_symbols[t] != frame_symbols[start]:
            if frame_symbols[start] != blank:
                segs.append((int(frame_symbols[start]), start, t))
            start = t
    return segs
