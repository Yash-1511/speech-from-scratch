"""An attention encoder-decoder, Whisper-style, small enough to read in one sitting.

The encoder listens to the whole clip once. The decoder is a language model
that writes one token at a time; every layer also *cross-attends* to the
encoder frames, which is how it decides what it is hearing right now.

The decoder starts from a prompt of special tokens that say what to do:

    <|startoftranscript|> <|en|> <|transcribe|> <|notimestamps|>   then the text, then <|endoftext|>

The roles of these tokens (language, task, timestamps, and a "no speech"
target for silent clips) are described in `docs/research/models.md`; the
spellings here follow Whisper's tokenizer but are only names.

Training is *teacher forcing*: feed the true text shifted right and ask for
the next token at every position, all at once, with a causal mask so a
position can't peek ahead. Decoding is greedy: feed back the model's own
best token until it writes `<|endoftext|>`.

Used by lessons:
    m04-l06 encoder-decoder   Seq2SeqTokenizer, EncoderDecoder, make_teacher_forcing_batch,
                              EncoderDecoder.greedy_decode (cross-attention maps, per-step choices)
    m08-l01 whisper           (the same prompt format)
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Sequence

import torch
import torch.nn.functional as F
from torch import nn

from .models.attention import padding_mask, sinusoidal_encoding
from .models.configs import model_config
from .models.ctc_model import build_encoder

SPECIAL_TOKENS = ["<|endoftext|>", "<|startoftranscript|>", "<|transcribe|>", "<|translate|>", "<|notimestamps|>",
                  "<|nospeech|>"]
IGNORE = -100          # label value that cross_entropy skips


class Seq2SeqTokenizer:
    """Wraps a `CharTokenizer` or `BPETokenizer` and appends special tokens after its vocabulary.

    The base tokenizer's id 0 (the CTC blank) is reused as padding; the
    model never has to predict it.
    """

    def __init__(self, base, languages: Sequence[str] = ("en",)):
        self.base = base
        self.specials = SPECIAL_TOKENS + [f"<|{lang}|>" for lang in languages]
        self.special_ids = {tok: base.vocab_size + i for i, tok in enumerate(self.specials)}
        self.pad_id = base.blank_id

    @property
    def vocab_size(self) -> int:
        return self.base.vocab_size + len(self.specials)

    @property
    def eot(self) -> int:
        return self.special_ids["<|endoftext|>"]

    @property
    def no_speech(self) -> int:
        return self.special_ids["<|nospeech|>"]

    @property
    def prompt_only_ids(self) -> list[int]:
        """Tokens that belong in the prompt, never in the output: padding, start, languages, tasks,
        no-timestamps. Pass them as `suppress=` when decoding."""
        keep = {"<|endoftext|>", "<|nospeech|>"}
        return [self.pad_id] + [i for t, i in self.special_ids.items() if t not in keep]

    def language(self, lang: str) -> int:
        return self.special_ids[f"<|{lang}|>"]

    def prompt(self, lang: str = "en", task: str = "transcribe", timestamps: bool = False) -> list[int]:
        """`<|startoftranscript|> <|lang|> <|task|>` and, unless asked for timestamps, `<|notimestamps|>`."""
        ids = [self.special_ids["<|startoftranscript|>"], self.language(lang), self.special_ids[f"<|{task}|>"]]
        return ids if timestamps else ids + [self.special_ids["<|notimestamps|>"]]

    def encode(self, text: str) -> list[int]:
        return self.base.encode(text)

    def decode(self, ids: Sequence[int], keep_special: bool = False) -> str:
        """Text for `ids`; special tokens are dropped unless `keep_special`."""
        out, run = [], []
        for i in ids:
            if i >= self.base.vocab_size:
                out.append(self.base.decode(run))
                run = []
                if keep_special:
                    out.append(self.specials[i - self.base.vocab_size])
            else:
                run.append(i)
        out.append(self.base.decode(run))
        return "".join(out)

    def id_to_token(self, i: int) -> str:
        return self.specials[i - self.base.vocab_size] if i >= self.base.vocab_size else self.base.id_to_token(i)


# ---------------------------------------------------------------------------
# The decoder
# ---------------------------------------------------------------------------

class Attention(nn.Module):
    """Multi-head attention where queries come from `x` and keys/values from `memory`
    (`memory=None` means self-attention)."""

    def __init__(self, d_model: int, n_heads: int, dropout: float = 0.0):
        super().__init__()
        self.n_heads, self.d_head = n_heads, d_model // n_heads
        self.q, self.k, self.v = nn.Linear(d_model, d_model), nn.Linear(d_model, d_model), nn.Linear(d_model, d_model)
        self.out = nn.Linear(d_model, d_model)
        self.dropout = nn.Dropout(dropout)
        self.last_weights: torch.Tensor | None = None

    def forward(self, x, memory=None, key_mask=None, causal: bool = False):
        memory = x if memory is None else memory
        b, lq, _ = x.shape
        lk = memory.shape[1]
        q = self.q(x).view(b, lq, self.n_heads, self.d_head).transpose(1, 2)
        k = self.k(memory).view(b, lk, self.n_heads, self.d_head).transpose(1, 2)
        v = self.v(memory).view(b, lk, self.n_heads, self.d_head).transpose(1, 2)
        scores = q @ k.transpose(-1, -2) / math.sqrt(self.d_head)            # [B, H, Lq, Lk]
        if key_mask is not None:
            scores = scores.masked_fill(~key_mask[:, None, None, :], torch.finfo(scores.dtype).min)
        if causal:
            future = torch.ones(lq, lk, dtype=torch.bool, device=x.device).triu(1)
            scores = scores.masked_fill(future, torch.finfo(scores.dtype).min)
        weights = scores.softmax(-1)
        self.last_weights = weights.detach()
        out = (self.dropout(weights) @ v).transpose(1, 2).reshape(b, lq, -1)
        return self.out(out)


class DecoderBlock(nn.Module):
    """Causal self-attention over the text, cross-attention to the audio, feed-forward. Pre-norm."""

    def __init__(self, d_model: int, n_heads: int, ff_mult: int = 4, dropout: float = 0.1):
        super().__init__()
        self.self_norm, self.self_attn = nn.LayerNorm(d_model), Attention(d_model, n_heads, dropout)
        self.cross_norm, self.cross_attn = nn.LayerNorm(d_model), Attention(d_model, n_heads, dropout)
        self.ff_norm = nn.LayerNorm(d_model)
        self.ff = nn.Sequential(nn.Linear(d_model, d_model * ff_mult), nn.GELU(), nn.Dropout(dropout),
                                nn.Linear(d_model * ff_mult, d_model))
        self.dropout = nn.Dropout(dropout)

    def forward(self, x, memory, memory_mask):
        x = x + self.dropout(self.self_attn(self.self_norm(x), causal=True))
        x = x + self.dropout(self.cross_attn(self.cross_norm(x), memory, memory_mask))
        return x + self.dropout(self.ff(self.ff_norm(x)))


@dataclass
class Seq2SeqResult:
    """A greedy decode: generated ids (prompt not included, `<|endoftext|>` included if written),
    the last layer's cross-attention per step `[steps, frames]` (heads averaged), and the top
    choices with their probabilities at each step."""
    tokens: list[int] = field(default_factory=list)
    cross_attention: torch.Tensor | None = None
    choices: list[list[tuple[int, float]]] = field(default_factory=list)


class EncoderDecoder(nn.Module):
    def __init__(self, encoder: nn.Module, vocab_size: int, n_layers: int = 2, n_heads: int = 4,
                 max_len: int = 256, dropout: float = 0.1, pad_id: int = 0):
        super().__init__()
        d = encoder.d_model
        self.encoder, self.pad_id, self.max_len = encoder, pad_id, max_len
        self.embed = nn.Embedding(vocab_size, d)
        self.positions = nn.Parameter(torch.randn(max_len, d) * 0.02)       # learned, as in Whisper's decoder
        # Start tokens and positions at the same small scale; with nn.Embedding's default (std 1)
        # the position signal is drowned out and the decoder loses track of where it is.
        nn.init.normal_(self.embed.weight, std=0.02)
        self.blocks = nn.ModuleList(DecoderBlock(d, n_heads, dropout=dropout) for _ in range(n_layers))
        self.norm = nn.LayerNorm(d)

    def encode(self, feats, lengths):
        """Run the encoder once; returns `(memory, memory_mask)`.

        Absolute sinusoidal positions are added to the encoder output, as
        Whisper's encoder does. A Conformer only knows *relative* positions,
        and without an absolute signal the decoder struggles to find "the
        next part of the clip" and falls back to guessing like a pure
        language model.
        """
        memory, mem_lengths = self.encoder(feats, lengths)
        memory = memory + sinusoidal_encoding(torch.arange(memory.shape[1]), memory.shape[2]).to(memory)
        return memory, padding_mask(mem_lengths, memory.shape[1])

    def decode_logits(self, tokens, memory, memory_mask):
        """Next-token scores at every position of `tokens [B, L]`: `[B, L, vocab]`."""
        x = self.embed(tokens) + self.positions[: tokens.shape[1]]
        for block in self.blocks:
            x = block(x, memory, memory_mask)
        return self.norm(x) @ self.embed.weight.T                             # output layer shares the embedding

    def forward(self, feats, lengths, tokens):
        memory, memory_mask = self.encode(feats, lengths)
        return self.decode_logits(tokens, memory, memory_mask)

    def loss(self, feats, lengths, inputs, labels):
        """Teacher-forced cross-entropy; positions labelled `IGNORE` don't count."""
        logits = self(feats, lengths, inputs).float()
        return F.cross_entropy(logits.transpose(1, 2), labels, ignore_index=IGNORE)

    @torch.no_grad()
    def greedy_decode(self, feats, lengths, prompt: Sequence[int], eot: int, max_tokens: int = 64,
                      suppress: Sequence[int] = (), top_k: int = 3) -> list[Seq2SeqResult]:
        """Write tokens one at a time after `prompt` until `eot` (or `max_tokens`).

        `suppress` lists token ids the decoder may not write, e.g. the
        no-speech token, to see what it would have written instead.
        """
        memory, memory_mask = self.encode(feats, lengths)
        results = []
        for b in range(feats.shape[0]):
            mem, mask = memory[b: b + 1, : int(memory_mask[b].sum())], None
            tokens, res, attn = list(prompt), Seq2SeqResult(), []
            while len(res.tokens) < max_tokens and len(tokens) < self.max_len:
                logits = self.decode_logits(torch.tensor([tokens], device=feats.device), mem, mask)[0, -1].float()
                if suppress:
                    logits[list(suppress)] = float("-inf")
                probs = logits.softmax(-1)
                top = probs.topk(top_k)
                res.choices.append([(int(i), float(p)) for p, i in zip(top.values, top.indices)])
                attn.append(self.blocks[-1].cross_attn.last_weights[0, :, -1].mean(0).cpu())
                nxt = int(top.indices[0])
                res.tokens.append(nxt)
                tokens.append(nxt)
                if nxt == eot:
                    break
            res.cross_attention = torch.stack(attn)
            results.append(res)
        return results


def make_teacher_forcing_batch(prompt: Sequence[int], targets: Sequence[Sequence[int]], eot: int,
                               pad_id: int = 0) -> tuple[torch.Tensor, torch.Tensor]:
    """Build `(inputs, labels)` for teacher forcing.

    Each sequence is `prompt + target + [eot]`. Inputs drop the last token,
    labels drop the first, so position `i` is asked for token `i + 1`.
    Labels inside the prompt are `IGNORE`: the model is given the prompt,
    never asked to predict it. Padding is `pad_id` in inputs, `IGNORE` in labels.
    """
    seqs = [list(prompt) + list(t) + [eot] for t in targets]
    length = max(len(s) for s in seqs) - 1
    inputs = torch.full((len(seqs), length), pad_id, dtype=torch.long)
    labels = torch.full((len(seqs), length), IGNORE, dtype=torch.long)
    for i, s in enumerate(seqs):
        inputs[i, : len(s) - 1] = torch.tensor(s[:-1])
        labels[i, : len(s) - 1] = torch.tensor(s[1:])
        labels[i, : len(prompt) - 1] = IGNORE
    return inputs, labels


def build_encoder_decoder(vocab_size: int, n_mels: int = 80, encoder: str = "conformer", size: str = "tiny",
                          decoder_layers: int = 2, decoder_heads: int | None = None, max_len: int = 256,
                          pad_id: int = 0, **overrides) -> EncoderDecoder:
    """An encoder at a named size plus a text decoder of the same width."""
    enc = build_encoder(n_mels, encoder, size, **overrides)
    heads = decoder_heads or model_config(size, **overrides)["n_heads"]
    return EncoderDecoder(enc, vocab_size, decoder_layers, heads, max_len, overrides.get("dropout", 0.1), pad_id)

