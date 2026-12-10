"""A plain Transformer encoder, the baseline the Conformer improves on.

Same interface as `ConformerEncoder`: convolutional subsampling, then a
stack of pre-norm blocks of self-attention and a feed-forward network.
Positions are added once, as absolute sinusoidal encodings, at the input.

Used by lessons:
    m05-l02 transformer-encoder   TransformerBlock, TransformerEncoder
    m05-l03 conformer             (compared against ConformerEncoder)
"""

from __future__ import annotations

import torch
from torch import nn

from .attention import MultiHeadSelfAttention, padding_mask, sinusoidal_encoding
from .subsampling import Conv2dSubsampling


class TransformerBlock(nn.Module):
    def __init__(self, d_model: int, n_heads: int, ff_mult: int = 4, dropout: float = 0.1):
        super().__init__()
        self.attn_norm = nn.LayerNorm(d_model)
        self.attn = MultiHeadSelfAttention(d_model, n_heads, dropout)
        self.ff_norm = nn.LayerNorm(d_model)
        self.ff = nn.Sequential(
            nn.Linear(d_model, d_model * ff_mult), nn.ReLU(), nn.Dropout(dropout), nn.Linear(d_model * ff_mult, d_model)
        )
        self.dropout = nn.Dropout(dropout)

    def forward(self, x: torch.Tensor, mask: torch.Tensor | None = None) -> torch.Tensor:
        x = x + self.dropout(self.attn(self.attn_norm(x), mask))
        return x + self.dropout(self.ff(self.ff_norm(x)))


class TransformerEncoder(nn.Module):
    def __init__(self, n_mels: int = 80, d_model: int = 144, n_layers: int = 12, n_heads: int = 4,
                 ff_mult: int = 4, subsampling: int = 4, dropout: float = 0.1):
        super().__init__()
        self.d_model = d_model
        self.subsample = Conv2dSubsampling(n_mels, d_model, subsampling)
        self.dropout = nn.Dropout(dropout)
        self.layers = nn.ModuleList(TransformerBlock(d_model, n_heads, ff_mult, dropout) for _ in range(n_layers))
        self.out_norm = nn.LayerNorm(d_model)

    def forward(self, feats: torch.Tensor, lengths: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        x, lengths = self.subsample(feats, lengths)
        positions = sinusoidal_encoding(torch.arange(x.shape[1]), self.d_model).to(x)
        x = self.dropout(x + positions[None])
        mask = padding_mask(lengths, x.shape[1])
        for layer in self.layers:
            x = layer(x, mask)
        return self.out_norm(x), lengths
