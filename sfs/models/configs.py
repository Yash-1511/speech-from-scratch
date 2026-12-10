"""Named model sizes, so a recipe can say `size: tiny` instead of eight numbers.

| name  | d_model | layers | heads | params (80 mels, 30 chars) | where it trains |
|-------|---------|--------|-------|----------------------------|-----------------|
| tiny  | 144     | 8      | 4     | 4.66M                      | a laptop        |
| small | 256     | 16     | 4     | 27.3M                      | one GPU         |
| base  | 512     | 16     | 8     | 108.8M                     | one or more GPUs|

Parameter counts are checked in `tests/test_models.py`; `count_parameters`
gives the exact number for any configuration.

Used by lessons:
    m05-l03 conformer     MODEL_SIZES, count_parameters
    m09-l01 build-tiny    model_config("tiny")
    m09-l05 flagship      (scaling from tiny to base)
"""

from __future__ import annotations

from torch import nn

MODEL_SIZES: dict[str, dict] = {
    "tiny": dict(d_model=144, n_layers=8, n_heads=4, ff_mult=4, conv_kernel=31, subsampling=4, dropout=0.1),
    "small": dict(d_model=256, n_layers=16, n_heads=4, ff_mult=4, conv_kernel=31, subsampling=4, dropout=0.1),
    "base": dict(d_model=512, n_layers=16, n_heads=8, ff_mult=4, conv_kernel=31, subsampling=4, dropout=0.1),
}


def model_config(size: str, **overrides) -> dict:
    """The settings for a named size, with any field overridden (e.g. `subsampling=8`)."""
    if size not in MODEL_SIZES:
        raise ValueError(f"unknown size {size!r}; choose from {sorted(MODEL_SIZES)}")
    return {**MODEL_SIZES[size], **overrides}


def count_parameters(model: nn.Module, trainable_only: bool = True) -> int:
    return sum(p.numel() for p in model.parameters() if p.requires_grad or not trainable_only)
