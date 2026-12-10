"""Load a trained checkpoint and turn audio files into text.

    sfs-transcribe --checkpoint runs/tiny-ctc/checkpoints/best.pt clip.wav other.flac
    sfs-transcribe --checkpoint ... --beam 8 clip.wav
    sfs-transcribe --checkpoint ... --manifest data/processed/librispeech/test-clean.jsonl   # prints WER/CER

Used by lessons:
    m04-l03 ctc-decoding   transcribe(..., beam_size=8)
    m09-l01 build-tiny     sfs-transcribe
    m09-l04 evaluate       evaluate_manifest
    m10-l03 serving        load_model, transcribe
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from pathlib import Path

import torch

from .audio import FeatureConfig, load_audio, wave_to_features
from .ctc import greedy_decode, prefix_beam_search
from .data import read_manifest
from .metrics import corpus_counts
from .text import tokenizer_from_dict
from .train import build_model, pick_device
from .transducer import Transducer


@dataclass
class LoadedModel:
    model: torch.nn.Module          # CTCModel or Transducer
    tokenizer: object
    features: FeatureConfig
    device: torch.device


def load_model(checkpoint: str | Path, device: str = "auto") -> LoadedModel:
    """Rebuild the model, tokenizer and feature settings stored in a training checkpoint."""
    dev = pick_device(device)
    state = torch.load(checkpoint, map_location="cpu", weights_only=False)
    cfg = state["config"]
    tokenizer = tokenizer_from_dict(state["tokenizer"])
    features = FeatureConfig(**cfg["features"])
    model = build_model(cfg["model"], tokenizer.vocab_size, features.n_mels)
    model.load_state_dict(state["model"])
    return LoadedModel(model.to(dev).eval(), tokenizer, features, dev)


@torch.no_grad()
def transcribe(loaded: LoadedModel, audio: str | Path | torch.Tensor, beam_size: int = 1) -> str:
    """Transcribe one file (or a 16 kHz waveform tensor).

    `beam_size > 1` uses CTC prefix beam search; transducers decode greedily.
    """
    if isinstance(audio, (str, Path)):
        wave, _ = load_audio(audio, sample_rate=loaded.features.sample_rate)
    else:
        wave = audio
    feats = wave_to_features(wave, loaded.features)[None].to(loaded.device)
    lens = torch.tensor([feats.shape[1]], device=loaded.device)
    if isinstance(loaded.model, Transducer):
        if beam_size > 1:
            raise NotImplementedError("beam search is implemented for CTC models only")
        return loaded.tokenizer.decode(loaded.model.greedy_decode(feats, lens)[0].tokens)
    log_probs, out_lens = loaded.model(feats, lens)
    blank = loaded.tokenizer.blank_id
    if beam_size > 1:
        ids = prefix_beam_search(log_probs[0, : out_lens[0]], beam_size=beam_size, blank=blank)[0][0]
    else:
        ids = greedy_decode(log_probs, out_lens, blank)[0]
    return loaded.tokenizer.decode(ids)


def evaluate_manifest(loaded: LoadedModel, manifest: str | Path, beam_size: int = 1) -> dict:
    """Transcribe every utterance in a manifest and score it against the reference text.

    Returns corpus `wer` and `cer`, plus the error counts and every `(ref, hyp)` pair.
    """
    entries = read_manifest(manifest)
    refs = [e["text"] for e in entries]
    hyps = [transcribe(loaded, e["audio_filepath"], beam_size) for e in entries]
    words, chars = corpus_counts(refs, hyps, "word"), corpus_counts(refs, hyps, "char")
    return {"wer": words.rate, "cer": chars.rate, "utterances": len(entries), "words": words,
            "pairs": list(zip(refs, hyps))}


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Transcribe audio files with an sfs checkpoint.")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--beam", type=int, default=1, help="beam size; 1 means greedy")
    parser.add_argument("--device", default="auto")
    parser.add_argument("--manifest", help="score a whole manifest instead of transcribing files")
    parser.add_argument("audio", nargs="*")
    args = parser.parse_args(argv)
    if not args.audio and not args.manifest:
        parser.error("give audio files or --manifest")
    loaded = load_model(args.checkpoint, args.device)
    if args.manifest:
        r = evaluate_manifest(loaded, args.manifest, args.beam)
        w = r["words"]
        print(f"utterances={r['utterances']} WER={r['wer']:.2%} CER={r['cer']:.2%} "
              f"(sub={w.substitutions} del={w.deletions} ins={w.insertions} ref_words={w.ref_length})")
    for path in args.audio:
        text = transcribe(loaded, path, args.beam)
        print(f"{path}\t{text}" if len(args.audio) > 1 else text)


if __name__ == "__main__":
    main()
