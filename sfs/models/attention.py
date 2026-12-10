"""Multi-head self-attention, written out step by step.

`MultiHeadSelfAttention` is the plain version: every frame makes a query, a
key and a value; a frame's output is the average of all values, weighted by
how well its query matches each key.

`RelPositionMultiHeadAttention` is what the Conformer uses (Transformer-XL
style). The score between frame i and frame j gets a second term that
depends only on the distance i - j, so the model learns "two frames back"
rather than "frame 37", and works on utterances longer than any it saw.

    score(i, j) = (q_i + u) . k_j          content: does j's content match?
                + (q_i + v) . W_p r_(i-j)   position: is j at a useful distance?

`u` and `v` are learned per-head biases; `r_d` is a sinusoidal encoding of
distance `d`.

Used by lessons:
    m03-l04 attention            MultiHeadSelfAttention
    m05-l02 transformer-encoder  MultiHeadSelfAttention, sinusoidal_encoding
    m05-l03 conformer            RelPositionMultiHeadAttention, relative_position_encoding
"""

from __future__ import annotations

import math

import torch
from torch import nn


def sinusoidal_encoding(positions: torch.Tensor, d_model: int) -> torch.Tensor:
    """Sine/cosine features of each position, `[len(positions), d_model]`.

    Dimension pair `2k, 2k+1` is `sin, cos(pos / 10000^(2k/d))`: fast waves
    for fine position, slow waves for coarse position.
    """
    freqs = torch.exp(-math.log(10000.0) * torch.arange(0, d_model, 2, dtype=torch.float32) / d_model)
    angles = positions.float()[:, None] * freqs[None, :]
    # Interleave without slice assignment so ONNX export keeps the length dynamic.
    return torch.stack([torch.sin(angles), torch.cos(angles)], dim=-1).flatten(1)


def relative_position_encoding(length: int, d_model: int, device=None) -> torch.Tensor:
    """Encodings for distances `length-1, ..., 0, ..., -(length-1)`, shape `[2*length-1, d_model]`."""
    distances = torch.arange(length - 1, -length, -1)
    return sinusoidal_encoding(distances, d_model).to(device)


def padding_mask(lengths: torch.Tensor, max_len: int) -> torch.Tensor:
    """`[batch, max_len]` boolean, True on real frames and False on padding."""
    return torch.arange(max_len, device=lengths.device)[None, :] < lengths[:, None]


class MultiHeadSelfAttention(nn.Module):
    def __init__(self, d_model: int, n_heads: int, dropout: float = 0.0):
        super().__init__()
        assert d_model % n_heads == 0, "d_model must divide evenly into heads"
        self.n_heads, self.d_head = n_heads, d_model // n_heads
        self.q = nn.Linear(d_model, d_model)
        self.k = nn.Linear(d_model, d_model)
        self.v = nn.Linear(d_model, d_model)
        self.out = nn.Linear(d_model, d_model)
        self.dropout = nn.Dropout(dropout)
        self.last_weights: torch.Tensor | None = None   # kept for the attention-map figures

    def split_heads(self, x: torch.Tensor) -> torch.Tensor:
        b, t, _ = x.shape
        return x.view(b, t, self.n_heads, self.d_head).transpose(1, 2)    # [B, H, T, d_head]

    def scores(self, q: torch.Tensor, k: torch.Tensor) -> torch.Tensor:
        return q @ k.transpose(-1, -2)                                    # [B, H, T, T]

    def forward(self, x: torch.Tensor, mask: torch.Tensor | None = None) -> torch.Tensor:
        """`x` is `[batch, time, d_model]`; `mask` is `[batch, time]`, True on real frames."""
        q, k, v = self.split_heads(self.q(x)), self.split_heads(self.k(x)), self.split_heads(self.v(x))
        scores = self.scores(q, k) / math.sqrt(self.d_head)
        if mask is not None:
            scores = scores.masked_fill(~mask[:, None, None, :], torch.finfo(scores.dtype).min)
        weights = scores.softmax(dim=-1)
        self.last_weights = weights.detach()
        context = self.dropout(weights) @ v                               # [B, H, T, d_head]
        b, _, t, _ = context.shape
        return self.out(context.transpose(1, 2).reshape(b, t, -1))


class RelPositionMultiHeadAttention(MultiHeadSelfAttention):
    def __init__(self, d_model: int, n_heads: int, dropout: float = 0.0):
        super().__init__(d_model, n_heads, dropout)
        self.pos = nn.Linear(d_model, d_model, bias=False)
        self.pos_bias_u = nn.Parameter(torch.zeros(n_heads, self.d_head))
        self.pos_bias_v = nn.Parameter(torch.zeros(n_heads, self.d_head))
        nn.init.xavier_uniform_(self.pos_bias_u)
        nn.init.xavier_uniform_(self.pos_bias_v)

    def scores(self, q: torch.Tensor, k: torch.Tensor) -> torch.Tensor:
        t = q.shape[2]
        u = self.pos_bias_u[None, :, None, :]
        v = self.pos_bias_v[None, :, None, :]
        content = (q + u) @ k.transpose(-1, -2)                                         # [B, H, T, T]

        r = relative_position_encoding(t, self.n_heads * self.d_head, q.device).to(q.dtype)
        p = self.pos(r).view(2 * t - 1, self.n_heads, self.d_head).transpose(0, 1)     # [H, 2T-1, d_head]
        by_distance = (q + v) @ p.transpose(-1, -2)                                     # [B, H, T, 2T-1]
        # Column c of `by_distance` is distance (T-1) - c. For query i and key j we
        # want distance i - j, which is column (T-1) - i + j.
        i = torch.arange(t, device=q.device)[:, None]
        j = torch.arange(t, device=q.device)[None, :]
        cols = ((t - 1) - i + j).expand(*by_distance.shape[:2], t, t)
        position = torch.gather(by_distance, -1, cols)                                  # [B, H, T, T]
        return content + position
