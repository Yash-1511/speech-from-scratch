"""Text in, token ids out, and back again.

A normaliser that picks one written form for a transcript, a character
tokenizer, and a SentencePiece BPE wrapper. Both tokenizers reserve id 0 for
the CTC blank so the rest of the package never has to ask where it is.

Used by lessons:
    m02-l01 normalization    normalize_text
    m02-l02 tokenizers       CharTokenizer, BPETokenizer
    m04-l02 ctc              CharTokenizer (blank id 0)
    m09-l01 build-tiny       CharTokenizer
    m09-l03 finetune-parakeet BPETokenizer (multilingual vocabularies)

Normalisation rules (`normalize_text`):
    - Unicode NFC, so the same letter typed as different code-point sequences
      ("é" vs "e" + accent, "क़" precomposed vs क + nukta) compares equal.
    - Lowercase (a no-op for scripts without case, such as Devanagari).
    - Punctuation (Unicode category P*) becomes a space, including the
      Devanagari danda "।" and double danda "॥". An apostrophe between two
      letters is kept ("don't"), because it changes the word.
    - Combining marks (matras, viramas, nuktas; categories Mn/Mc) are kept:
      they are part of the letter in Indic scripts, not decoration.
    - Numbers are left alone. "5" and "five" stay different; spelling numbers
      out is language-specific, so do it before calling this if you need it.
    - Whitespace is collapsed to single spaces.
"""

from __future__ import annotations

import base64
import json
import tempfile
import unicodedata
from pathlib import Path
from typing import Iterable

APOSTROPHES = {"'", "’", "ʼ"}


def normalize_text(text: str, lowercase: bool = True, remove_punctuation: bool = True) -> str:
    """Bring a transcript to one canonical written form (see the module docstring for the rules)."""
    text = unicodedata.normalize("NFC", text)
    if lowercase:
        text = text.lower()
    if remove_punctuation:
        chars = []
        for i, ch in enumerate(text):
            if ch in APOSTROPHES:
                keep = 0 < i < len(text) - 1 and text[i - 1].isalnum() and text[i + 1].isalnum()
                chars.append("'" if keep else " ")
            elif unicodedata.category(ch).startswith("P"):
                chars.append(" ")
            else:
                chars.append(ch)
        text = "".join(chars)
    return " ".join(text.split())


class CharTokenizer:
    """One token per character. Id 0 is the CTC blank, id 1 stands for any unknown character.

    >>> tok = CharTokenizer.from_texts(["hello world"])
    >>> tok.decode(tok.encode("hello"))
    'hello'
    """

    BLANK = "<blank>"
    UNK = "<unk>"

    def __init__(self, chars: Iterable[str]):
        self.vocab = [self.BLANK, self.UNK] + [c for c in chars if c not in (self.BLANK, self.UNK)]
        self.index = {c: i for i, c in enumerate(self.vocab)}

    @classmethod
    def from_texts(cls, texts: Iterable[str]) -> "CharTokenizer":
        """Build the vocabulary from every character seen in `texts`, sorted."""
        chars = set()
        for t in texts:
            chars.update(t)
        return cls(sorted(chars))

    @property
    def blank_id(self) -> int:
        return 0

    @property
    def unk_id(self) -> int:
        return 1

    @property
    def vocab_size(self) -> int:
        return len(self.vocab)

    def encode(self, text: str) -> list[int]:
        return [self.index.get(c, self.unk_id) for c in text]

    def decode(self, ids: Iterable[int]) -> str:
        return "".join(self.vocab[i] for i in ids if i != self.blank_id)

    def id_to_token(self, i: int) -> str:
        return self.vocab[i]

    def to_dict(self) -> dict:
        return {"type": "char", "chars": self.vocab[2:]}

    def save(self, path: str | Path) -> None:
        Path(path).write_text(json.dumps(self.to_dict(), ensure_ascii=False, indent=1), encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> "CharTokenizer":
        return cls(json.loads(Path(path).read_text(encoding="utf-8"))["chars"])


class BPETokenizer:
    """SentencePiece BPE pieces, shifted up by one so id 0 is the CTC blank.

    SentencePiece's own id `i` becomes `i + 1` here. Train with `train`,
    reopen with `BPETokenizer(model_path)`.
    """

    def __init__(self, model_path: str | Path | None = None, model_proto: bytes | None = None):
        import sentencepiece as spm
        if model_proto is None:
            model_proto = Path(model_path).read_bytes()
        self.sp = spm.SentencePieceProcessor(model_proto=model_proto)

    @classmethod
    def train(cls, texts: Iterable[str], model_prefix: str | Path, vocab_size: int = 256,
              character_coverage: float = 1.0, **kwargs) -> "BPETokenizer":
        """Train a BPE model on `texts` and write `<model_prefix>.model` and `.vocab`.

        `character_coverage=1.0` keeps every character, which matters for
        scripts with large alphabets such as Devanagari; SentencePiece's
        0.9995 default can silently drop rare letters.
        """
        import sentencepiece as spm
        model_prefix = Path(model_prefix)
        model_prefix.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf-8") as f:
            for t in texts:
                f.write(t + "\n")
            corpus = f.name
        spm.SentencePieceTrainer.train(
            input=corpus, model_prefix=str(model_prefix), vocab_size=vocab_size, model_type="bpe",
            character_coverage=character_coverage, bos_id=-1, eos_id=-1, unk_id=0,
            hard_vocab_limit=False, minloglevel=2, **kwargs,
        )
        Path(corpus).unlink()
        return cls(f"{model_prefix}.model")

    @property
    def blank_id(self) -> int:
        return 0

    @property
    def vocab_size(self) -> int:
        return self.sp.get_piece_size() + 1

    def encode(self, text: str) -> list[int]:
        return [i + 1 for i in self.sp.encode(text)]

    def decode(self, ids: Iterable[int]) -> str:
        return self.sp.decode([i - 1 for i in ids if i != self.blank_id])

    def id_to_token(self, i: int) -> str:
        return "<blank>" if i == 0 else self.sp.id_to_piece(i - 1)

    def to_dict(self) -> dict:
        return {"type": "bpe", "model_proto": base64.b64encode(self.sp.serialized_model_proto()).decode()}


def tokenizer_from_dict(d: dict):
    """Rebuild a tokenizer from `to_dict()` output (used by checkpoints)."""
    if d["type"] == "char":
        return CharTokenizer(d["chars"])
    if d["type"] == "bpe":
        return BPETokenizer(model_proto=base64.b64decode(d["model_proto"]))
    raise ValueError(f"unknown tokenizer type {d['type']!r}")
