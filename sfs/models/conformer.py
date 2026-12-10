"""The Conformer encoder (Gulati et al., 2020).

One block is a sandwich:

    x = x + 1/2 * FeedForward(x)       half-step feed-forward
    x = x + SelfAttention(x)           every frame looks at every frame
    x = x + Convolution(x)             every frame looks at its neighbours
    x = x + 1/2 * FeedForward(x)       the other half-step
    x = LayerNorm(x)

Attention captures the whole utterance; the depthwise convolution captures
local detail such as the shape of a single phoneme. Each sub-module
normalises its input first (pre-norm) and adds its output back (residual).

Used by lessons:
    m05-l03 conformer       ConformerBlock, ConvModule, FeedForward, ConformerEncoder
    m05-l04 fastconformer   ConformerEncoder(subsampling=8)
    m09-l01 build-tiny      ConformerEncoder via sfs.models.configs
"""

from __future__ import annotations

import torch
from torch import nn

from .attention import RelPositionMultiHeadAttention, padding_mask
from .subsampling import Conv2dSubsampling


class FeedForward(nn.Module):
    """LayerNorm, expand 4x, Swish, dropout, project back, dropout."""

    def __init__(self, d_model: int, mult: int = 4, dropout: float = 0.1):
        super().__init__()
        self.net = nn.Sequential(
            nn.LayerNorm(d_model),
            nn.Linear(d_model, d_model * mult),
            nn.SiLU(),
            nn.Dropout(dropout),
            nn.Linear(d_model * mult, d_model),
            nn.Dropout(dropout),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


class ConvModule(nn.Module):
    """LayerNorm, pointwise conv to 2x + GLU gate, depthwise conv over time,
    BatchNorm, Swish, pointwise conv back, dropout."""

    def __init__(self, d_model: int, kernel_size: int = 31, dropout: float = 0.1):
        super().__init__()
        assert kernel_size % 2 == 1, "kernel_size must be odd so the output stays centred"
        self.norm = nn.LayerNorm(d_model)
        self.pointwise_in = nn.Conv1d(d_model, 2 * d_model, kernel_size=1)
        self.glu = nn.GLU(dim=1)
        self.depthwise = nn.Conv1d(d_model, d_model, kernel_size, padding=kernel_size // 2, groups=d_model)
        self.batch_norm = nn.BatchNorm1d(d_model)
        self.act = nn.SiLU()
        self.pointwise_out = nn.Conv1d(d_model, d_model, kernel_size=1)
        self.dropout = nn.Dropout(dropout)

    def forward(self, x: torch.Tensor, mask: torch.Tensor | None = None) -> torch.Tensor:
        x = self.glu(self.pointwise_in(self.norm(x).transpose(1, 2)))   # [B, D, T]
        if mask is not None:
            x = x.masked_fill(~mask[:, None, :], 0.0)                     # padding must not leak into neighbours
        x = self.act(self.batch_norm(self.depthwise(x)))
        return self.dropout(self.pointwise_out(x).transpose(1, 2))


class ConformerBlock(nn.Module):
    def __init__(self, d_model: int, n_heads: int, ff_mult: int = 4, conv_kernel: int = 31, dropout: float = 0.1):
        super().__init__()
        self.ff1 = FeedForward(d_model, ff_mult, dropout)
        self.attn_norm = nn.LayerNorm(d_model)
        self.attn = RelPositionMultiHeadAttention(d_model, n_heads, dropout)
        self.attn_dropout = nn.Dropout(dropout)
        self.conv = ConvModule(d_model, conv_kernel, dropout)
        self.ff2 = FeedForward(d_model, ff_mult, dropout)
        self.out_norm = nn.LayerNorm(d_model)

    def forward(self, x: torch.Tensor, mask: torch.Tensor | None = None) -> torch.Tensor:
        x = x + 0.5 * self.ff1(x)
        x = x + self.attn_dropout(self.attn(self.attn_norm(x), mask))
        x = x + self.conv(x, mask)
        x = x + 0.5 * self.ff2(x)
        return self.out_norm(x)


class ConformerEncoder(nn.Module):
    """Features `[batch, time, n_mels]` to encodings `[batch, time / subsampling, d_model]`."""

    def __init__(self, n_mels: int = 80, d_model: int = 144, n_layers: int = 16, n_heads: int = 4,
                 ff_mult: int = 4, conv_kernel: int = 31, subsampling: int = 4, dropout: float = 0.1):
        super().__init__()
        self.d_model = d_model
        self.subsample = Conv2dSubsampling(n_mels, d_model, subsampling)
        self.dropout = nn.Dropout(dropout)
        self.layers = nn.ModuleList(
            ConformerBlock(d_model, n_heads, ff_mult, conv_kernel, dropout) for _ in range(n_layers)
        )

    def forward(self, feats: torch.Tensor, lengths: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        x, lengths = self.subsample(feats, lengths)
        mask = padding_mask(lengths, x.shape[1])
        x = self.dropout(x)
        for layer in self.layers:
            x = layer(x, mask)
        return x, lengths
