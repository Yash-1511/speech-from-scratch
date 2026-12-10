"""RNN-Transducer and Token-and-Duration Transducer (TDT), by hand.

CTC predicts every frame on its own. A transducer adds a small *prediction
network* that reads the tokens written so far, so each decision knows the
text it is continuing. A *joint network* combines one encoder frame `t` with
the prediction state after `u` tokens and scores what to do next:

    write a token   ->  move up the grid    (t, u) -> (t, u+1)
    write blank     ->  move right          (t, u) -> (t+1, u)

Training sums the probability of every path through the T x U grid that
writes the target, with the forward variable `alpha` (in log space):

    alpha[t, u] = logaddexp(alpha[t-1, u] + blank(t-1, u),        came from the left
                            alpha[t, u-1] + emit(t, u-1, y_u))     came from below
    log P(y | x) = alpha[T-1, U] + blank(T-1, U)                   the last move is a blank

TDT (Xu et al. 2023, arXiv 2304.06795) gives the joint network a second
head that predicts a *duration*: how many frames the move covers. A blank
with duration 3 jumps three frames at once, so greedy decoding visits far
fewer grid points. Training sums over tokens *and* durations:

    alpha[t, u] = logsumexp over durations d of
                    alpha[t-d, u]   + blank(t-d, u)      + dur(t-d, u, d)     (d >= 1)
                    alpha[t-d, u-1] + emit(t-d, u-1, y_u) + dur(t-d, u-1, d)  (d >= 0)
    log P(y | x) = alpha[T, U]                           (the walk ends exactly at frame T)

Durations. `docs/research/models.md` does not state which duration set
Parakeet-TDT uses, so we don't claim one. `DEFAULT_DURATIONS = (0, 1, 2, 3, 4)`
is the set this course's task brief suggested; any set containing 1 works.
The paper's extra training tricks (logit under-normalisation, a mix of the
TDT and RNN-T losses) are left out to keep the recursion readable.

These losses loop over the grid in Python so you can read them. Production
code (NeMo, warp-rnnt) uses fused CUDA kernels for the same recursion.

Used by lessons:
    m04-l04 transducer   PredictionNetwork, JointNetwork, rnnt_alpha, rnnt_log_likelihood, rnnt_loss,
                         Transducer.greedy_decode
    m04-l05 tdt          tdt_alpha, tdt_loss, Transducer(durations=...).greedy_decode, Hypothesis.steps
    m09-l03 finetune-parakeet  (background for NeMo's TDT models)
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Sequence

import torch
from torch import nn

from .ctc import _logsumexp
from .models.ctc_model import build_encoder

NEG_INF = float("-inf")
DEFAULT_DURATIONS = (0, 1, 2, 3, 4)


# ---------------------------------------------------------------------------
# Networks
# ---------------------------------------------------------------------------

class PredictionNetwork(nn.Module):
    """Embedding + LSTM over the tokens written so far.

    The blank id doubles as the start-of-sequence token, so the output has
    one more step than the input: position `u` summarises tokens `y_1..y_u`.
    """

    def __init__(self, vocab_size: int, dim: int = 256, layers: int = 1, blank: int = 0):
        super().__init__()
        self.blank = blank
        self.embed = nn.Embedding(vocab_size, dim)
        self.lstm = nn.LSTM(dim, dim, layers, batch_first=True)
        self.dim = dim

    def forward(self, tokens: torch.Tensor) -> torch.Tensor:
        """`tokens [B, U]` to states `[B, U+1, dim]`."""
        start = tokens.new_full((tokens.shape[0], 1), self.blank)
        out, _ = self.lstm(self.embed(torch.cat([start, tokens], dim=1)))
        return out

    def step(self, token: int, state=None):
        """Feed one token while decoding; returns `(output [dim], new_state)`."""
        x = self.embed(torch.tensor([[token]], device=self.embed.weight.device))
        out, state = self.lstm(x, state)
        return out[0, 0], state


class JointNetwork(nn.Module):
    """Project the encoder frame and the prediction state into one space, add, tanh, score.

    Output size is `vocab_size` for RNN-T, `vocab_size + len(durations)` for
    TDT (token scores first, then duration scores).
    """

    def __init__(self, enc_dim: int, pred_dim: int, joint_dim: int, vocab_size: int, num_durations: int = 0):
        super().__init__()
        self.enc = nn.Linear(enc_dim, joint_dim)
        self.pred = nn.Linear(pred_dim, joint_dim)
        self.out = nn.Linear(joint_dim, vocab_size + num_durations)

    def forward(self, f: torch.Tensor, g: torch.Tensor) -> torch.Tensor:
        """`f [..., enc_dim]` and `g [..., pred_dim]` broadcast against each other.

        Pass `f [B, T, 1, E]` and `g [B, 1, U+1, P]` to score the whole grid.
        """
        return self.out(torch.tanh(self.enc(f) + self.pred(g)))


# ---------------------------------------------------------------------------
# RNN-T loss
# ---------------------------------------------------------------------------

def _grid_scores(log_probs: torch.Tensor, targets: torch.Tensor, blank: int) -> tuple[torch.Tensor, torch.Tensor]:
    """From `log_probs [B, T, U+1, V]`, the blank score at every point `[B, T, U+1]`
    and the score of the *correct next token* at every point below the top row `[B, T, U]`."""
    blank_lp = log_probs[..., blank]
    index = targets[:, None, :, None].expand(-1, log_probs.shape[1], -1, -1)
    emit_lp = log_probs[:, :, :-1, :].gather(-1, index).squeeze(-1)
    return blank_lp, emit_lp


def rnnt_alpha(log_probs: torch.Tensor, targets: torch.Tensor, blank: int = 0) -> torch.Tensor:
    """Forward variables `alpha [B, T, U+1]` (log space) for a batch.

    `log_probs` is `[B, T, U+1, V]` (log-softmax over tokens); `targets`
    `[B, U]`. Each cell is a `[B]` tensor so the recursion is easy to follow.
    """
    blank_lp, emit_lp = _grid_scores(log_probs, targets, blank)
    B, T, U1 = blank_lp.shape
    alpha = [[None] * U1 for _ in range(T)]
    for t in range(T):
        for u in range(U1):
            if t == 0 and u == 0:
                alpha[t][u] = blank_lp.new_zeros(B)
            elif t == 0:
                alpha[t][u] = alpha[t][u - 1] + emit_lp[:, t, u - 1]
            elif u == 0:
                alpha[t][u] = alpha[t - 1][u] + blank_lp[:, t - 1, u]
            else:
                alpha[t][u] = torch.logaddexp(alpha[t - 1][u] + blank_lp[:, t - 1, u],
                                              alpha[t][u - 1] + emit_lp[:, t, u - 1])
    return torch.stack([torch.stack(row, dim=-1) for row in alpha], dim=1)


def rnnt_log_likelihood(log_probs: torch.Tensor, targets: torch.Tensor, input_lengths: torch.Tensor,
                        target_lengths: torch.Tensor, blank: int = 0) -> torch.Tensor:
    """log P(target | audio) per utterance, `[B]`: reach `(T-1, U)`, then take the final blank."""
    alpha = rnnt_alpha(log_probs, targets, blank)
    b = torch.arange(log_probs.shape[0], device=log_probs.device)
    t_last, u_last = input_lengths - 1, target_lengths
    return alpha[b, t_last, u_last] + log_probs[b, t_last, u_last, blank]


def rnnt_loss(log_probs: torch.Tensor, targets: torch.Tensor, input_lengths: torch.Tensor,
              target_lengths: torch.Tensor, blank: int = 0, reduction: str = "mean") -> torch.Tensor:
    """Negative log-likelihood. `reduction="mean"` averages over the batch (torchaudio's convention)."""
    nll = -rnnt_log_likelihood(log_probs, targets, input_lengths, target_lengths, blank)
    return {"none": nll, "sum": nll.sum(), "mean": nll.mean()}[reduction]


# ---------------------------------------------------------------------------
# TDT loss
# ---------------------------------------------------------------------------

def tdt_alpha(token_log_probs: torch.Tensor, duration_log_probs: torch.Tensor, targets: torch.Tensor,
              input_lengths: torch.Tensor, durations: Sequence[int] = DEFAULT_DURATIONS,
              blank: int = 0) -> torch.Tensor:
    """TDT forward variables `alpha [B, T+1, U+1]`; row `T` is "walked off the last frame".

    `token_log_probs [B, T, U+1, V]`, `duration_log_probs [B, T, U+1, K]`
    with `K = len(durations)`. A move may only start on a real frame
    (`t < input_lengths[b]`), which is how padded frames are kept out.
    """
    blank_lp, emit_lp = _grid_scores(token_log_probs, targets, blank)
    B, T, U1 = blank_lp.shape
    frame = torch.arange(T, device=blank_lp.device)
    starts_ok = frame[None, :] < input_lengths[:, None]                     # [B, T]
    neg_inf = blank_lp.new_full((B,), NEG_INF)

    alpha = [[None] * U1 for _ in range(T + 1)]
    for t in range(T + 1):
        for u in range(U1):
            if t == 0 and u == 0:
                alpha[t][u] = blank_lp.new_zeros(B)
                continue
            moves = []
            for k, d in enumerate(durations):
                s = t - d                                                   # the frame the move starts on
                if s < 0 or s >= T:
                    continue
                if d >= 1:                                                  # blank: right by d, needs d >= 1
                    moves.append(torch.where(starts_ok[:, s],
                                             alpha[s][u] + blank_lp[:, s, u] + duration_log_probs[:, s, u, k], neg_inf))
                if u >= 1:                                                  # token y_u: up one, right by d
                    moves.append(torch.where(starts_ok[:, s],
                                             alpha[s][u - 1] + emit_lp[:, s, u - 1] + duration_log_probs[:, s, u - 1, k],
                                             neg_inf))
            alpha[t][u] = _logsumexp(torch.stack(moves)) if moves else neg_inf
    return torch.stack([torch.stack(row, dim=-1) for row in alpha], dim=1)


def tdt_log_likelihood(token_log_probs, duration_log_probs, targets, input_lengths, target_lengths,
                       durations: Sequence[int] = DEFAULT_DURATIONS, blank: int = 0) -> torch.Tensor:
    """log P(target | audio) per utterance, `[B]`: the walk must land exactly on `(T, U)`."""
    alpha = tdt_alpha(token_log_probs, duration_log_probs, targets, input_lengths, durations, blank)
    b = torch.arange(alpha.shape[0], device=alpha.device)
    return alpha[b, input_lengths, target_lengths]


def tdt_loss(token_log_probs, duration_log_probs, targets, input_lengths, target_lengths,
             durations: Sequence[int] = DEFAULT_DURATIONS, blank: int = 0, reduction: str = "mean") -> torch.Tensor:
    nll = -tdt_log_likelihood(token_log_probs, duration_log_probs, targets, input_lengths, target_lengths,
                              durations, blank)
    return {"none": nll, "sum": nll.sum(), "mean": nll.mean()}[reduction]


# ---------------------------------------------------------------------------
# The model and greedy decoding
# ---------------------------------------------------------------------------

@dataclass
class Hypothesis:
    """A greedy decode. `steps` counts joint-network calls (decoder steps); `path`
    lists the grid points `(t, u)` visited, for drawing."""
    tokens: list[int] = field(default_factory=list)
    steps: int = 0
    path: list[tuple[int, int]] = field(default_factory=lambda: [(0, 0)])
    durations: list[int] = field(default_factory=list)


class Transducer(nn.Module):
    """Encoder + prediction network + joint network. Pass `durations` to make it a TDT."""

    def __init__(self, encoder: nn.Module, vocab_size: int, pred_dim: int = 256, pred_layers: int = 1,
                 joint_dim: int = 256, durations: Sequence[int] | None = None, blank: int = 0):
        super().__init__()
        if durations is not None and 1 not in durations:
            raise ValueError("durations must include 1 so a blank can always move one frame")
        self.encoder = encoder
        self.vocab_size, self.blank = vocab_size, blank
        self.durations = list(durations) if durations is not None else None
        self.prediction = PredictionNetwork(vocab_size, pred_dim, pred_layers, blank)
        self.joint = JointNetwork(encoder.d_model, pred_dim, joint_dim, vocab_size,
                                  len(self.durations) if self.durations else 0)

    @property
    def is_tdt(self) -> bool:
        return self.durations is not None

    def grid_logits(self, feats, lengths, tokens):
        """Joint output for every `(t, u)`: `[B, T, U+1, V (+K)]`, plus encoder lengths."""
        f, enc_lengths = self.encoder(feats, lengths)
        g = self.prediction(tokens)
        return self.joint(f[:, :, None, :], g[:, None, :, :]), enc_lengths

    def forward(self, feats, lengths, tokens, token_lengths, reduction: str = "mean") -> torch.Tensor:
        """Training loss. (A forward that returns the loss keeps DistributedDataParallel happy.)"""
        logits, enc_lengths = self.grid_logits(feats, lengths, tokens)
        logits = logits.float()
        token_lp = logits[..., : self.vocab_size].log_softmax(-1)
        if self.is_tdt:
            duration_lp = logits[..., self.vocab_size:].log_softmax(-1)
            return tdt_loss(token_lp, duration_lp, tokens, enc_lengths, token_lengths, self.durations, self.blank,
                            reduction)
        return rnnt_loss(token_lp, tokens, enc_lengths, token_lengths, self.blank, reduction)

    @torch.no_grad()
    def greedy_decode(self, feats, lengths, max_symbols_per_frame: int = 5) -> list[Hypothesis]:
        """Walk the grid taking the best move each time.

        RNN-T: a blank moves one frame right; a token moves up and stays on
        the frame. TDT: every move also jumps by its predicted duration, and
        a blank with duration 0 is bumped to 1 so the walk always advances.
        """
        enc, enc_lengths = self.encoder(feats, lengths)
        hyps = []
        for b in range(enc.shape[0]):
            f = enc[b, : enc_lengths[b]]
            hyp = Hypothesis()
            g, state = self.prediction.step(self.blank)
            t, emitted_here = 0, 0
            while t < f.shape[0]:
                out = self.joint(f[t], g)
                hyp.steps += 1
                token = int(out[: self.vocab_size].argmax())
                d = self.durations[int(out[self.vocab_size:].argmax())] if self.is_tdt else None
                if token != self.blank and emitted_here < max_symbols_per_frame:
                    hyp.tokens.append(token)
                    g, state = self.prediction.step(token, state)
                    emitted_here += 1
                    step = d if self.is_tdt else 0
                else:
                    step = max(d, 1) if self.is_tdt else 1
                if step:
                    emitted_here = 0
                t += step
                hyp.path.append((t, len(hyp.tokens)))
                if self.is_tdt:
                    hyp.durations.append(step)
            hyps.append(hyp)
        return hyps


def build_transducer(vocab_size: int, n_mels: int = 80, encoder: str = "conformer", size: str = "tiny",
                     durations: Sequence[int] | None = None, pred_dim: int | None = None,
                     joint_dim: int | None = None, pred_layers: int = 1, **overrides) -> Transducer:
    """A transducer on a named encoder size. Prediction and joint widths default to `d_model`."""
    enc = build_encoder(n_mels, encoder, size, **overrides)
    return Transducer(enc, vocab_size, pred_dim or enc.d_model, pred_layers, joint_dim or enc.d_model, durations)
