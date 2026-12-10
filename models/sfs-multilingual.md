---
language:
  - bg
  - hr
  - cs
  - da
  - nl
  - en
  - et
  - fi
  - fr
  - de
  - el
  - hu
  - it
  - lv
  - lt
  - mt
  - pl
  - pt
  - ro
  - sk
  - sl
  - es
  - sv
  - ru
  - uk
  - hi
  - bn
  - gu
  - kn
  - ml
  - mr
  - or
  - pa
  - ta
  - te
  - ur
license: cc-by-4.0
library_name: nemo
pipeline_tag: automatic-speech-recognition
tags:
  - speech-from-scratch
  - fastconformer
  - tdt
  - multilingual
datasets:
  - openslr/librispeech_asr
  - facebook/multilingual_librispeech
  - nvidia/Granary-v2
  - facebook/voxpopuli
  - mozilla-foundation/common_voice
  - ai4bharat/IndicVoices
  - ai4bharat/Shrutilipi
  - ai4bharat/Kathbath
  - google/fleurs
metrics:
  - wer
---

# sfs-multilingual

A ~0.6B-parameter FastConformer-TDT speech recogniser for 36 languages (Parakeet v3's 25 European languages and 11 Indian languages), trained **from scratch** on open data by [Speech From Scratch](../README.md). It is the course's sponsor-funded flagship; lesson m09-l05 explains the plan.

> **Status: planned, not trained.** This card is written before the run so that its structure, data list and licences are fixed in advance. Everything marked **TBD** is a placeholder. The plan, with all the arithmetic, is `recipes/multilingual/README.md`.

## Model

| | |
|---|---|
| Architecture | FastConformer encoder (24 layers, d_model 1024, 8 heads, 8× depthwise-striding subsampling) + TDT decoder (durations 0–4) |
| Parameters | 637,502,086 with the planned 16,384-piece tokenizer (counted by `recipes/multilingual/check_configs.py`) |
| Tokenizer | One SentencePiece BPE model, 16,384 pieces, trained on all 36 languages |
| Input | 16 kHz mono audio, 128 log-mel features |
| Output | Text in each language's script; punctuated where the training transcripts are |
| Config | `recipes/multilingual/fastconformer_tdt_600m.yaml` |

## Intended use

- Transcribing speech in the 36 languages above, offline (not streaming).
- Studying how a multilingual ASR model is built: every hour of data, every checkpoint and every dollar will be published.
- A base for fine-tuning to new domains or languages.

**Not intended for:** languages outside the 36; speaker identification; any decision about a person made from a transcript alone. The model has not been evaluated for those uses.

## Training data (planned)

Plan B, about 97,000 hours. "Hours used" are planned; the measured per-language hours replace them after milestone 0.

| Source | Languages | Hours used (planned) | Licence |
|---|---|---:|---|
| LibriSpeech train 960 | en | 960 | CC BY 4.0 |
| Multilingual LibriSpeech (MLS), English | en | 10,000 | CC BY 4.0 |
| Granary v2, LibriLight labels | en | 9,000 | Labels OpenMDW-1.1; audio public domain |
| Granary v2, VoxPopuli (MOSEL) labels | 25 European | 45,000 | Labels OpenMDW-1.1; audio CC0 |
| MLS, non-English | de, nl, fr, es, it, pt, pl | 6,000 | CC BY 4.0 |
| VoxPopuli transcribed | 16 European | 1,800 | CC0 |
| Common Voice 27.0 | where present | 5,000 | CC0 |
| IndicVoices | 11 Indian | up to 11,200 | CC BY 4.0 (HF tag); access form |
| Shrutilipi | 10 Indian | 6,400 | CC BY 4.0 |
| Kathbath | 11 Indian | 1,684 | CC BY 4.0 / CC0 (sources conflict; treated as CC BY 4.0) |
| FLEURS train | all 36 | ~430 | CC BY 4.0 |

Facts and links for each source: `docs/research/datasets.md` and `docs/research/granary.md`. The licence consequences are worked through in section 6 of the plan.

**Attribution.** These weights are trained on data released under CC BY 4.0 by: the LibriSpeech authors (Panayotov et al., 2015), Meta AI (MLS, VoxPopuli), Google (FLEURS), AI4Bharat (IndicVoices, Shrutilipi, Kathbath), Mozilla and the Common Voice contributors (CC0), and NVIDIA (Granary v2 labels, OpenMDW-1.1). **TBD:** full citations, finalised from the M0 manifests.

## Training (planned)

- From scratch: no pretrained encoder.
- Language sampling temperature 0.5, as Parakeet v3 used (`docs/research/models.md`).
- Main run: **TBD** steps on **TBD** × A100 80GB. Estimated 1,429–5,000 A100-hours ($2.0k–$11.0k at RunPod's 2026-12-10 prices), from `docs/research/compute.md` budget (b).
- Final weights: average of the 5 best checkpoints by dev WER.
- **Measured** GPU-hours, wall-clock and cost: **TBD**.

## Evaluation

Corpus-level WER on text normalised the same way for every model (`sfs.text.normalize_text`: NFC, lower-case, punctuation removed). Baselines are run by `recipes/parakeet-indic/evaluate.py` on the same clips.

### European languages, FLEURS test

| Language | sfs-multilingual | parakeet-tdt-0.6b-v3 |
|---|---|---|
| each of the 25 | **TBD** | **TBD** (run on the same clips) |
| Average | **TBD** | **TBD** |

For context only: Parakeet v3's model card reports an average FLEURS WER of 11.97 over its 25 languages (`docs/research/models.md`). That number was computed by NVIDIA with its own normaliser and is not directly comparable with this table.

### Indian languages

| Language | Test set | sfs-multilingual | IndicConformer-600M | nemotron-3.5-asr-streaming-0.6b |
|---|---|---|---|---|
| each of the 11 | FLEURS test | **TBD** | **TBD** | **TBD** (hi only) |
| each of the 11 | IndicVoices valid | **TBD** | **TBD** | **TBD** (hi only) |

nemotron-3.5-asr-streaming-0.6b lists Hindi as its only Indian language (`docs/research/models.md`), so it is scored on Hindi only.

## Limitations (expected; to be confirmed by evaluation)

- **Uneven quality across languages.** Hours range from tens of thousands (English) to a few thousand (several Indian languages); expect higher error on the smaller ones.
- **Read and parliamentary speech dominate** the European data (VoxPopuli, MLS, LibriSpeech). Conversational and noisy speech will be harder.
- **Code-switching** (for example Hindi–English in one sentence) is not specifically in the training data.
- **Mixed transcript styles.** Some sources are punctuated and cased, others are not, so output punctuation will be inconsistent.
- **Not streaming.** The encoder uses full attention.

## How to reproduce

The full procedure is the plan: `recipes/multilingual/README.md`. In short:

1. Build the manifests on a CPU pod (milestone 0); `recipes/parakeet-indic/prepare_data.py` covers the Indian-language and FLEURS rows.
2. Train the SentencePiece tokenizer on the training transcripts.
3. Run the rehearsal config, measure throughput, re-plan (milestones 1–2).
4. Train `fastconformer_tdt_600m.yaml` on A100s (milestones 3–4); `runpod/README.md` covers renting them.
5. Evaluate with `recipes/parakeet-indic/evaluate.py` (milestone 5).

## Licence

Weights: **CC BY 4.0** (planned), the most demanding licence in the training mix. Credit the datasets above when you redistribute them. If the IndicVoices access-form terms turn out to be stricter, the release licence will follow them, and this section will say so.

## Sponsors

**TBD.** See the sponsor tiers in section 7 of `recipes/multilingual/README.md`.
