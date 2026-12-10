"""Word and character error rates, built on an edit distance you can watch.

WER = (substitutions + deletions + insertions) / words in the reference.
CER is the same with characters. Both are computed over a whole corpus by
summing errors and reference lengths, not by averaging per-utterance rates,
which is how jiwer and published results do it.

Used by lessons:
    m02-l03 wer          edit_distance, align, error_counts, wer, cer
    m03-l03 overfitting  wer (validation curves)
    m09-l04 evaluate     wer, cer, error_counts
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence


def edit_distance_table(ref: Sequence, hyp: Sequence) -> list[list[int]]:
    """The full dynamic-programming table `D`, `(len(ref)+1) x (len(hyp)+1)`.

    `D[i][j]` is the fewest edits turning `ref[:i]` into `hyp[:j]`:
    the minimum of a deletion `D[i-1][j] + 1`, an insertion `D[i][j-1] + 1`,
    and a match or substitution `D[i-1][j-1] + (ref[i-1] != hyp[j-1])`.
    """
    D = [[0] * (len(hyp) + 1) for _ in range(len(ref) + 1)]
    for i in range(len(ref) + 1):
        D[i][0] = i
    for j in range(len(hyp) + 1):
        D[0][j] = j
    for i in range(1, len(ref) + 1):
        for j in range(1, len(hyp) + 1):
            D[i][j] = min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (ref[i - 1] != hyp[j - 1]))
    return D


def edit_distance(ref: Sequence, hyp: Sequence) -> int:
    """Levenshtein distance between two sequences (strings, word lists, token ids)."""
    return edit_distance_table(ref, hyp)[len(ref)][len(hyp)]


@dataclass
class EditOp:
    """One step of an alignment. `op` is `"ok"`, `"sub"`, `"del"` or `"ins"`;
    `ref`/`hyp` hold the aligned items (`None` on the side that has nothing)."""
    op: str
    ref: object
    hyp: object


def align(ref: Sequence, hyp: Sequence) -> list[EditOp]:
    """Walk the edit-distance table back from the corner to recover which
    words were matched, substituted, deleted or inserted.

    When several alignments have the same cost, prefer a match, then a
    deletion, then a substitution, then an insertion. That is the order jiwer
    uses, so our hit/substitution/deletion/insertion counts equal its counts.
    """
    D = edit_distance_table(ref, hyp)
    i, j, ops = len(ref), len(hyp), []
    while i > 0 or j > 0:
        if i > 0 and j > 0 and ref[i - 1] == hyp[j - 1] and D[i][j] == D[i - 1][j - 1]:
            ops.append(EditOp("ok", ref[i - 1], hyp[j - 1]))
            i, j = i - 1, j - 1
        elif i > 0 and D[i][j] == D[i - 1][j] + 1:
            ops.append(EditOp("del", ref[i - 1], None))
            i -= 1
        elif i > 0 and j > 0 and D[i][j] == D[i - 1][j - 1] + 1:
            ops.append(EditOp("sub", ref[i - 1], hyp[j - 1]))
            i, j = i - 1, j - 1
        else:
            ops.append(EditOp("ins", None, hyp[j - 1]))
            j -= 1
    return ops[::-1]


@dataclass
class ErrorCounts:
    hits: int = 0
    substitutions: int = 0
    deletions: int = 0
    insertions: int = 0

    @property
    def ref_length(self) -> int:
        return self.hits + self.substitutions + self.deletions

    @property
    def errors(self) -> int:
        return self.substitutions + self.deletions + self.insertions

    @property
    def rate(self) -> float:
        return self.errors / max(self.ref_length, 1)

    def __add__(self, other: "ErrorCounts") -> "ErrorCounts":
        return ErrorCounts(self.hits + other.hits, self.substitutions + other.substitutions,
                           self.deletions + other.deletions, self.insertions + other.insertions)


def error_counts(ref: Sequence, hyp: Sequence) -> ErrorCounts:
    """Count hits, substitutions, deletions and insertions between two sequences."""
    c = ErrorCounts()
    for e in align(ref, hyp):
        if e.op == "ok":
            c.hits += 1
        elif e.op == "sub":
            c.substitutions += 1
        elif e.op == "del":
            c.deletions += 1
        else:
            c.insertions += 1
    return c


def _as_list(x: str | Sequence[str]) -> list[str]:
    return [x] if isinstance(x, str) else list(x)


def corpus_counts(refs: str | Sequence[str], hyps: str | Sequence[str], unit: str = "word") -> ErrorCounts:
    """Sum `error_counts` over pairs of strings, split into words or characters."""
    refs, hyps = _as_list(refs), _as_list(hyps)
    if len(refs) != len(hyps):
        raise ValueError(f"{len(refs)} references but {len(hyps)} hypotheses")
    split = str.split if unit == "word" else list
    total = ErrorCounts()
    for r, h in zip(refs, hyps):
        total = total + error_counts(split(r), split(h))
    return total


def wer(refs: str | Sequence[str], hyps: str | Sequence[str]) -> float:
    """Word error rate over a corpus. Normalise both sides first (`sfs.text.normalize_text`)."""
    return corpus_counts(refs, hyps, "word").rate


def cer(refs: str | Sequence[str], hyps: str | Sequence[str]) -> float:
    """Character error rate over a corpus. Spaces count as characters, as in jiwer."""
    return corpus_counts(refs, hyps, "char").rate
