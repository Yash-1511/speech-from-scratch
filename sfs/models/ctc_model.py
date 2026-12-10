"""Encoder + one linear layer = a CTC speech recogniser.

The head maps each encoder frame to a score for every token plus the blank;
`log_softmax` turns scores into log-probabilities, which is what CTC loss
and the decoders in `sfs.ctc` read.

Used by lessons:
    m04-l02 ctc          CTCModel
    m09-l01 build-tiny   build_ctc_model
"""

from __future__ import annotations

import torch
from torch import nn

from .configs import model_config
from .conformer import ConformerEncoder
from .transformer import TransformerEncoder


class CTCModel(nn.Module):
    def __init__(self, encoder: nn.Module, vocab_size: int):
        super().__init__()
        self.encoder = encoder
        self.head = nn.Linear(encoder.d_model, vocab_size)

    def forward(self, feats: torch.Tensor, lengths: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        """`feats [B, T, n_mels]` to `(log_probs [B, T', vocab], out_lengths [B])`."""
        x, lengths = self.encoder(feats, lengths)
        return self.head(x).float().log_softmax(dim=-1), lengths


def build_encoder(n_mels: int = 80, encoder: str = "conformer", size: str = "tiny", **overrides) -> nn.Module:
    """A Conformer or Transformer encoder at a named size (shared by CTC, transducer and seq2seq models).

    The transformer has no conv module and no `conv_kernel` setting; it is
    dropped if present so the same size table serves both.
    """
    cfg = model_config(size, **overrides)
    if encoder == "conformer":
        return ConformerEncoder(n_mels=n_mels, **cfg)
    if encoder == "transformer":
        cfg.pop("conv_kernel", None)
        return TransformerEncoder(n_mels=n_mels, **cfg)
    raise ValueError(f"unknown encoder {encoder!r}")


def build_ctc_model(vocab_size: int, n_mels: int = 80, encoder: str = "conformer", size: str = "tiny",
                    **overrides) -> CTCModel:
    """Build a CTC model from a named size. `encoder` is `"conformer"` or `"transformer"`."""
    return CTCModel(build_encoder(n_mels, encoder, size, **overrides), vocab_size)
