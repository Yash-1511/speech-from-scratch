---
language:
  - en
license: cc-by-4.0
library_name: sfs
pipeline_tag: automatic-speech-recognition
tags:
  - speech-from-scratch
  - conformer
  - ctc
  - educational
datasets:
  - openslr/librispeech_asr
metrics:
  - wer
  - cer
---

# sfs-tiny

A 4.66M-parameter Conformer-CTC speech recogniser for English, trained from scratch on 100 hours of LibriSpeech. It is the first model you build in [Speech From Scratch](../README.md) (lesson m09-l01), and every line of its model, loss and training loop is plain PyTorch in the `sfs` package.

> **Status: not trained yet.** The recipe has been checked end to end on a laptop (it memorises 40 utterances to 0% WER and 0% CER; see `recipes/tiny-ctc/README.md`), but the full run on train-clean-100 has not happened. Every result below marked **TBD** is a placeholder, not a number.

## Model

| | |
|---|---|
| Architecture | Conformer encoder (8 blocks, d_model 144, 4 heads, 4× convolutional subsampling) + linear CTC head |
| Parameters | 4,661,310 (30 symbols: CTC blank, `<unk>`, 26 letters, space, apostrophe) |
| Input | 16 kHz mono audio → 80 log-mel features, 25 ms window, 10 ms hop, per-utterance normalisation |
| Output | Lower-case English letters, space and apostrophe; CTC blank is id 0, `<unk>` is id 1 |
| Decoding | Greedy, or prefix beam search with an optional n-gram LM (`sfs.ctc`) |
| Code | `sfs.models.build_ctc_model(vocab_size, size="tiny")` |

## Intended use

- **Learning.** Read the code, train it yourself, break it, and compare your numbers with the ones on this card.
- **A baseline** for experiments on small English read-speech models.

**Not intended for** real transcription work. A 5M-parameter model trained on 100 hours of audiobooks will make many errors on conversational, noisy, accented or domain-specific speech. Use a production model (see `docs/research/leaderboard.md`) for that.

## Training data

| Dataset | Split | Hours | Licence | Source |
|---|---|---:|---|---|
| LibriSpeech | train-clean-100 | 100 | CC BY 4.0 | https://www.openslr.org/12/ |
| LibriSpeech | dev-clean (validation only, 338 MB) | — | CC BY 4.0 | same |

LibriSpeech: V. Panayotov, G. Chen, D. Povey and S. Khudanpur, "LibriSpeech: an ASR corpus based on public domain audio books", ICASSP 2015. Licence per `docs/research/datasets.md` [D1].

Transcripts are LibriSpeech's own: upper-case words with no punctuation, lower-cased by `sfs.text.normalize_text`.

## Training

From `recipes/tiny-ctc/config.yaml`: AdamW (lr 0.002, betas 0.9/0.98, weight decay 0.001), 2,000 warmup steps then cosine decay to 1% of peak, 40,000 steps of 800 s of audio each (about 89 epochs), speed perturbation 0.9/1.0/1.1, SpecAugment (2 frequency masks of up to 27 bins, 10 time masks of up to 5%), gradient clipping at 1.0, bf16 on recent NVIDIA GPUs.

**Estimated cost** (from `recipes/tiny-ctc/README.md`, which shows the arithmetic): 4.4 to 17.8 RTX 4090 hours, so $1.51–$6.04 on RunPod Community Cloud or $3.96–$15.82 on Secure Cloud at 2026-12-10 prices. These are estimates; the measured figure replaces them after the run.

## Evaluation

Word error rate (WER) and character error rate (CER), greedy decoding unless stated, on lower-cased text with punctuation removed (`sfs.text.normalize_text`).

| Test set | WER (greedy) | WER (beam 8) | CER (greedy) |
|---|---|---|---|
| LibriSpeech dev-clean | **TBD** | **TBD** | **TBD** |
| LibriSpeech test-clean | **TBD** | **TBD** | **TBD** |
| LibriSpeech test-other | **TBD** | **TBD** | **TBD** |

There is deliberately no comparison row here yet. Published LibriSpeech numbers for small models come from different recipes and normalisers; when this table is filled in, any comparison will name its source and say how it differs.

**Measured cost and time:** **TBD** (GPU type, wall-clock hours, dollars).

## Limitations

- English read speech only, from one source (LibriVox audiobooks). Expect much higher error on anything else.
- Characters, not subwords: no punctuation, no capitals, no numbers written as digits.
- No language model by default. Beam search with `sfs.ctc.NGramLM` helps on rare words, if you fit one.
- Trained on 100 hours, a tiny amount by current standards (Whisper used 680,000; `docs/research/models.md`).

## How to reproduce

```bash
git clone https://github.com/Yash-1511/speech-from-scratch && cd speech-from-scratch
uv sync
uv run python data/scripts/librispeech.py --subsets train-clean-100 dev-clean test-clean
uv run sfs-train --config recipes/tiny-ctc/config.yaml
uv run sfs-transcribe --checkpoint runs/tiny-ctc/checkpoints/best.pt --manifest data/processed/librispeech/test-clean.jsonl
```

To rent a GPU for this, follow `runpod/README.md`.

## Licence

Weights: CC BY 4.0, matching LibriSpeech's licence; credit LibriSpeech (above) when you redistribute them. Code: MIT.

## Citation

```bibtex
@misc{speechfromscratch2026,
  title  = {Speech From Scratch: sfs-tiny},
  year   = {2026},
  note   = {Conformer-CTC trained on LibriSpeech train-clean-100}
}
```
