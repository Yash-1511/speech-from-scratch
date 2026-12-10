"""Convolutional subsampling: shrink 100 frames a second down to 25 or 12.5.

Each stage is a 3x3 Conv2d with stride 2 over (time, frequency), so two
stages divide time by 4 and three stages by 8. A linear layer then flattens
(channels x remaining frequency bins) into the model width.

Used by lessons:
    m05-l01 subsampling    Conv2dSubsampling, subsampled_lengths
    m05-l04 fastconformer  Conv2dSubsampling(factor=8)
"""

from __future__ import annotations

import math

import torch
from torch import nn


def subsampled_lengths(lengths: torch.Tensor, factor: int) -> torch.Tensor:
    """Frame counts after `log2(factor)` convolutions with kernel 3, stride 2, padding 1."""
    for _ in range(int(math.log2(factor))):
        lengths = torch.div(lengths + 2 * 1 - 3, 2, rounding_mode="floor") + 1
    return lengths


class Conv2dSubsampling(nn.Module):
    """`[batch, time, n_mels]` features to `[batch, time / factor, d_model]`."""

    def __init__(self, n_mels: int, d_model: int, factor: int = 4, channels: int | None = None):
        super().__init__()
        if factor not in (2, 4, 8):
            raise ValueError("factor must be 2, 4 or 8")
        self.factor = factor
        channels = channels or d_model
        layers, in_ch, freq = [], 1, n_mels
        for _ in range(int(math.log2(factor))):
            layers += [nn.Conv2d(in_ch, channels, kernel_size=3, stride=2, padding=1), nn.ReLU()]
            in_ch, freq = channels, (freq - 1) // 2 + 1
        self.conv = nn.Sequential(*layers)
        self.out = nn.Linear(channels * freq, d_model)

    def forward(self, x: torch.Tensor, lengths: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        x = self.conv(x.unsqueeze(1))                     # [B, C, T', F']
        b, c, t, f = x.shape
        x = self.out(x.transpose(1, 2).reshape(b, t, c * f))
        return x, subsampled_lengths(lengths, self.factor)
