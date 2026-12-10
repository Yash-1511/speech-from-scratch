"""Cut a long recording into training segments with CTC forced alignment.

    uv run python data/scripts/align_segments.py \\
        --audio long.wav --text long.txt --checkpoint sfs-tiny.pt \\
        --max-seconds 20 --out data/processed/long.jsonl

A trained sfs CTC checkpoint scores every frame of the recording. The best
path that spells the known transcript (sfs.ctc.viterbi_alignment) gives each
token a start and end frame, so each word gets a time. Segments are then grown
word by word up to --max-seconds and cut in the middle of the silence between
two words. Each manifest line points into the original file with `offset` and
`duration`, which sfs.data.ASRDataset reads directly. Used by m06-l03
forced-alignment and its notebook.

`score` on each line is the mean log-probability per frame of the path inside
that segment. A low score means the audio and the text disagree there (a
missing or extra word); --min-score drops those segments.

Licence and access: this script downloads nothing. The licence of the output
is the licence of the recording and transcript you give it.

The aligner is the plain-Python reference in sfs.ctc. It keeps a frames ×
(2 × tokens + 1) table, so it suits recordings of a few minutes. Split hour-long
audio at long silences first and align each part.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path

import torch

from sfs.audio import load_audio, wave_to_features
from sfs.ctc import alignment_segments, viterbi_alignment
from sfs.data import manifest_entry, write_manifest
from sfs.text import normalize_text
from sfs.transcribe import load_model


def word_times(tokenizer, target: list[int], runs: list[tuple[int, int, int]]) -> list[tuple[str, int, int]]:
    """Group token runs into `(word, start_frame, end_frame)`.

    The k-th run is the k-th target token: the aligner puts a blank between
    repeated tokens, so runs never merge. A word starts at a space token
    (character tokenizer) or at a piece beginning with "▁" (BPE).
    """
    words: list[tuple[str, int, int]] = []
    for tok_id, (_, start, end) in zip(target, runs):
        piece = tokenizer.id_to_token(tok_id).replace("▁", " ")
        if piece.strip() == "":
            words.append(("", start, start))
            continue
        if piece.startswith(" ") or not words or words[-1][0] == "":
            words.append((piece.strip(), start, end))
        else:
            w, s, _ = words[-1]
            words[-1] = (w + piece, s, end)
    return [w for w in words if w[0]]


def cut_segments(words: list[tuple[str, float, float]], max_seconds: float, min_seconds: float, total: float):
    """Greedy cut: grow a segment word by word, cut mid-gap before it passes `max_seconds`."""
    segments, current, start = [], [], 0.0
    for w, s, e in words:
        if current and e - start > max_seconds:
            cut = (current[-1][2] + s) / 2
            segments.append((start, cut, current))
            current, start = [], cut
        current.append((w, s, e))
    if current:
        segments.append((start, total, current))
    if len(segments) > 1 and segments[-1][1] - segments[-1][0] < min_seconds:
        last = segments.pop()
        prev = segments.pop()
        segments.append((prev[0], last[1], prev[2] + last[2]))
    return segments


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--audio", type=Path, required=True)
    p.add_argument("--text", type=Path, required=True, help="UTF-8 transcript of the whole recording")
    p.add_argument("--checkpoint", type=Path, required=True, help="sfs CTC checkpoint whose tokenizer covers the text")
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--max-seconds", type=float, default=20.0)
    p.add_argument("--min-seconds", type=float, default=2.0, help="merge a shorter final piece into the one before")
    p.add_argument("--min-score", type=float, default=None, help="drop segments whose mean log-prob is lower")
    p.add_argument("--lang", default="en")
    args = p.parse_args()

    loaded = load_model(args.checkpoint, device="cpu")
    sr = loaded.features.sample_rate
    wave, _ = load_audio(args.audio, sample_rate=sr)
    total = wave.shape[-1] / sr
    text = normalize_text(args.text.read_text(encoding="utf-8"))
    target = loaded.tokenizer.encode(text)

    with torch.no_grad():
        feats = wave_to_features(wave, loaded.features)[None]
        log_probs, out_lens = loaded.model(feats, torch.tensor([feats.shape[1]]))
    lp = log_probs[0, : out_lens[0]]
    frame_s = total / lp.shape[0]

    symbols, logp = viterbi_alignment(lp, target, blank=loaded.tokenizer.blank_id)
    frame_lp = lp[torch.arange(len(symbols)), torch.tensor(symbols)]
    runs = alignment_segments(symbols, blank=loaded.tokenizer.blank_id)
    words = [(w, s * frame_s, e * frame_s) for w, s, e in word_times(loaded.tokenizer, target, runs)]
    print(f"{total:.1f} s, {lp.shape[0]} frames of {frame_s * 1000:.0f} ms, {len(words)} words, "
          f"path log-prob {logp:.1f}")

    entries, dropped = [], 0
    for start, end, ws in cut_segments(words, args.max_seconds, args.min_seconds, total):
        a, b = int(start / frame_s), max(int(end / frame_s), int(start / frame_s) + 1)
        score = frame_lp[a:b].mean().item()
        if args.min_score is not None and score < args.min_score:
            dropped += 1
            continue
        e = manifest_entry(args.audio, " ".join(w for w, _, _ in ws), lang=args.lang, duration=end - start,
                           offset=round(start, 3), score=round(score, 3))
        e["audio_filepath"] = os.path.relpath(args.audio.resolve(), args.out.parent.resolve())
        entries.append(e)
    n = write_manifest(args.out, entries)
    print(f"wrote {args.out} ({n} segments, {sum(e['duration'] for e in entries):.1f} s kept, {dropped} dropped)")


if __name__ == "__main__":
    main()
