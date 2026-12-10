"""Download LibriSpeech subsets from OpenSLR and write sfs/NeMo manifests.

    uv run python data/scripts/librispeech.py                                # train-clean-100, dev-clean, test-clean
    uv run python data/scripts/librispeech.py --subsets dev-clean --max-utterances 40   # a quick slice

Audio lands in data/raw/librispeech/LibriSpeech/<subset>/..., manifests in
data/processed/librispeech/<subset>.jsonl with paths relative to the manifest.
Transcripts go through sfs.text.normalize_text (lowercase, apostrophes kept).

With --max-utterances the archive is streamed and the download stops as soon
as that many utterances (audio + transcript) are on disk, so a 40-utterance
slice of dev-clean costs a few MB instead of 337 MB. Full downloads resume
if interrupted.
"""

from __future__ import annotations

import argparse
import os
import sys
import tarfile
import urllib.request
from pathlib import Path

from sfs.data import manifest_entry, write_manifest
from sfs.text import normalize_text

MIRRORS = ["https://www.openslr.org/resources/12", "https://us.openslr.org/resources/12"]
SUBSETS = ["dev-clean", "dev-other", "test-clean", "test-other", "train-clean-100", "train-clean-360", "train-other-500"]


def open_url(name: str, start: int = 0):
    last_error = None
    for base in MIRRORS:
        req = urllib.request.Request(f"{base}/{name}", headers={"User-Agent": "sfs-data-script"})
        if start:
            req.add_header("Range", f"bytes={start}-")
        try:
            return urllib.request.urlopen(req, timeout=60)
        except OSError as e:
            last_error = e
            print(f"  {base} failed: {e}", file=sys.stderr)
    raise RuntimeError(f"all mirrors failed for {name}") from last_error


def download(name: str, dest: Path) -> Path:
    """Download with resume: a partial file continues from where it stopped."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_suffix(dest.suffix + ".part")
    if dest.exists():
        return dest
    start = part.stat().st_size if part.exists() else 0
    with open_url(name, start) as resp, part.open("ab" if start else "wb") as f:
        total = start + int(resp.headers.get("Content-Length", 0))
        done = start
        while chunk := resp.read(1 << 20):
            f.write(chunk)
            done += len(chunk)
            print(f"\r  {name}: {done / 1e6:.0f}/{total / 1e6:.0f} MB", end="", flush=True)
    print()
    part.rename(dest)
    return dest


def read_transcripts(subset_dir: Path) -> dict[str, str]:
    texts = {}
    for trans in subset_dir.rglob("*.trans.txt"):
        for line in trans.read_text().splitlines():
            utt_id, _, text = line.partition(" ")
            texts[utt_id] = text
    return texts


def stream_slice(subset: str, root: Path, max_utterances: int) -> None:
    """Extract members from the streamed archive until enough complete utterances exist."""
    flacs: set[str] = set()
    transcribed: set[str] = set()
    with open_url(f"{subset}.tar.gz") as resp, tarfile.open(fileobj=resp, mode="r|gz") as tar:
        for member in tar:
            if not member.isfile():
                continue
            if member.name.endswith(".flac") or member.name.endswith(".trans.txt"):
                tar.extract(member, root, filter="data")
                path = root / member.name
                if member.name.endswith(".flac"):
                    flacs.add(path.stem)
                else:
                    transcribed.update(line.split(" ", 1)[0] for line in path.read_text().splitlines())
                ready = len(flacs & transcribed)
                print(f"\r  {subset}: {ready}/{max_utterances} utterances", end="", flush=True)
                if ready >= max_utterances:
                    break
    print()


def write_subset_manifest(subset: str, root: Path, manifest_dir: Path, max_utterances: int | None) -> Path:
    subset_dir = root / "LibriSpeech" / subset
    texts = read_transcripts(subset_dir)
    manifest = manifest_dir / f"{subset}.jsonl"
    entries = []
    for flac in sorted(subset_dir.rglob("*.flac")):
        if flac.stem not in texts:
            continue
        e = manifest_entry(flac, normalize_text(texts[flac.stem]), lang="en")
        e["audio_filepath"] = os.path.relpath(flac, manifest_dir)
        entries.append(e)
        if max_utterances and len(entries) >= max_utterances:
            break
    n = write_manifest(manifest, entries)
    hours = sum(e["duration"] for e in entries) / 3600
    print(f"  wrote {manifest} ({n} utterances, {hours:.2f} h)")
    return manifest


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--subsets", nargs="+", default=["train-clean-100", "dev-clean", "test-clean"], choices=SUBSETS)
    p.add_argument("--root", type=Path, default=Path("data/raw/librispeech"))
    p.add_argument("--manifest-dir", type=Path, default=Path("data/processed/librispeech"))
    p.add_argument("--max-utterances", type=int, default=None, help="stream and stop after this many utterances")
    args = p.parse_args()

    for subset in args.subsets:
        print(f"{subset}:")
        if args.max_utterances:
            stream_slice(subset, args.root, args.max_utterances)
        elif not (args.root / "LibriSpeech" / subset).exists():
            archive = download(f"{subset}.tar.gz", args.root / f"{subset}.tar.gz")
            with tarfile.open(archive) as tar:
                tar.extractall(args.root, filter="data")
        write_subset_manifest(subset, args.root, args.manifest_dir, args.max_utterances)


if __name__ == "__main__":
    main()
