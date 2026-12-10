---
language:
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
license: cc-by-4.0
library_name: nemo
pipeline_tag: automatic-speech-recognition
base_model: nvidia/parakeet-tdt-0.6b-v3
tags:
  - speech-from-scratch
  - fastconformer
  - tdt
  - fine-tuned
  - indic
datasets:
  - ai4bharat/IndicVoices
  - ai4bharat/Shrutilipi
  - ai4bharat/Kathbath
  - google/fleurs
metrics:
  - wer
---

# sfs-indic

NVIDIA's `parakeet-tdt-0.6b-v3` fine-tuned by [Speech From Scratch](../README.md) to add 11 Indian languages to its 25 European ones. Lessons m09-l03 and m09-l04 build it.

> **Status: not trained yet.** The recipe (`recipes/parakeet-indic/`) has been run end to end on a laptop CPU: NeMo installs, Parakeet v3 loads and transcribes, the tokenizer extension and the vocabulary surgery run, and a 4-step fine-tune runs (see the recipe README, section 6). No GPU run has happened. Every **TBD** below is a placeholder, not a result.

> **It may not beat the existing open models**, and this card will say so if it doesn't. AI4Bharat's IndicConformer-600M is the best open model on the Open ASR Leaderboard's Hindi tab (8.78 WER), and NVIDIA's nemotron-3.5-asr-streaming-0.6b also transcribes Hindi (`docs/research/leaderboard.md`). This release exists to show how languages are added to a strong model.

## Model

| | |
|---|---|
| Base | `nvidia/parakeet-tdt-0.6b-v3`: FastConformer encoder (24 layers, d_model 1024) + TDT decoder; 627,008,134 parameters (counted on load) |
| Tokenizer | Parakeet v3's 8,192 SentencePiece pieces, unchanged, plus **TBD** (planned 4,096 before merging) Indian-language pieces appended after them |
| Change to the network | The decoder embedding and the joint's output layer grow by the number of new pieces; every other weight starts from Parakeet v3 |
| Input | 16 kHz mono audio, 128 log-mel features |
| Output | European languages: punctuated, cased text as Parakeet v3 writes it. Indian languages: lower-case where the script has case, no punctuation |

## Intended use

- Offline transcription of Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu and Urdu, while keeping Parakeet v3's 25 European languages.
- Studying how to add languages to a pretrained transducer: tokenizer merge, weight surgery, two-stage freezing, replay.

**Not intended for:** streaming; code-switched speech (not specifically trained); Indian languages outside the 11; decisions about people based on transcripts alone.

## Training data

| Dataset | Hours available | Languages | Licence | Access |
|---|---:|---|---|---|
| IndicVoices | 11.2K transcribed | 11 | CC BY 4.0 (HF tag) | HF access form; terms to be recorded before release |
| Shrutilipi | 6.4K | 10 (no Urdu) | CC BY 4.0 | HF, accept terms |
| Kathbath | 1,684 | 11 | CC BY 4.0 (HF tag) / CC0 (card text); treated as CC BY 4.0 | HF, accept terms |
| FLEURS train | ~12 per language | 11 Indian + 25 European (replay) | CC BY 4.0 | Open |

Hours used: **TBD** (measured from the manifests). Facts and sources: `docs/research/datasets.md`.

Parakeet v3 itself was trained on about 660k hours of Granary pseudo-labels plus about 10k hours of human-transcribed data (`docs/research/models.md`); its licence is CC BY 4.0.

**Attribution.** AI4Bharat (IndicVoices, Shrutilipi, Kathbath), Google (FLEURS), NVIDIA (Parakeet v3). **TBD:** full citations.

## Training

From `recipes/parakeet-indic/finetune.yaml`:

- Stage A: 2,000 steps with the encoder frozen. Stage B: everything trainable, encoder learning rate 3e-5, decoder and joint 1e-4.
- AdamW (0.9, 0.98), weight decay 0.001, cosine schedule to 1e-6, 1,000 warmup steps, bf16.
- 85% Indian-language data (temperature 0.5 across sources), 15% FLEURS in the 25 European languages.
- 20,000 steps of 600 s of audio per GPU on 8 GPUs.

**Estimated cost:** 38–133 A100-hours, $53–$185 on RunPod Community Cloud or $83–$292 on Secure Cloud at 2026-12-10 prices (arithmetic in the recipe README, section 5). **Measured:** **TBD**.

## Evaluation

Corpus-level WER after the same text normaliser for every model (`sfs.text.normalize_text`: NFC, lower-case, punctuation and danda removed). All models run on the same clips with `recipes/parakeet-indic/evaluate.py`. IndicVoices has no public test split, so its `valid` split is the held-out set.

### Indian languages

| Language | Test set | sfs-indic | IndicConformer-600M | nemotron-3.5-asr-streaming-0.6b | parakeet-tdt-0.6b-v3 |
|---|---|---|---|---|---|
| hi | FLEURS test | **TBD** | **TBD** | **TBD** | not supported |
| hi | IndicVoices valid | **TBD** | **TBD** | **TBD** | not supported |
| bn, gu, kn, ml, mr, or, pa, ta, te, ur | FLEURS test | **TBD** | **TBD** | not supported | not supported |
| bn, gu, kn, ml, mr, or, pa, ta, te, ur | IndicVoices valid | **TBD** | **TBD** | not supported | not supported |

### Did it forget? European languages, FLEURS test

| | sfs-indic | parakeet-tdt-0.6b-v3 (same clips) |
|---|---|---|
| Each of the 25 languages | **TBD** | **TBD** |
| Average | **TBD** | **TBD** |

### Published numbers, for context only

From `docs/research/leaderboard.md`, checked 2026-12-10. Other test sets and normalisers: **not comparable with the tables above.**

| Source | Model | Number |
|---|---|---|
| Open ASR Leaderboard v1.18.2, Hindi average WER | IndicConformer-600M | 8.78 |
| same | nemotron-3.5-asr-streaming-0.6b | 14.18 |
| nemotron model card, FLEURS Hindi, language given | nemotron-3.5-asr-streaming-0.6b | 8.13 to 6.81 (by chunk size) |
| IndicConformer model card, Vaani Hindi | IndicConformer-600M | 13.2 |
| Parakeet v3 model card, FLEURS average over its 25 languages | parakeet-tdt-0.6b-v3 | 11.97 |

## Limitations

- Expected to trail IndicConformer-600M on Indian languages; this is a teaching release.
- Indian-language output has no punctuation, while European output does.
- Shrutilipi is radio news and Kathbath is read speech, so conversational speech depends mostly on IndicVoices.
- Some forgetting of the European languages is likely; the table above will show how much.
- Not streaming.

## How to reproduce

```bash
uv sync --project recipes/parakeet-indic
uv run --project recipes/parakeet-indic hf auth login        # after accepting the three datasets' terms
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py --datasets fleurs --langs eu
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/extend_tokenizer.py \
    --manifests data/processed/indic/manifests/*/*_train.jsonl --out runs/sfs-indic/tokenizer
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/finetune.py --config recipes/parakeet-indic/finetune.yaml
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/evaluate.py \
    --models sfs-indic=runs/sfs-indic/sfs-indic.nemo parakeet-v3 nemotron indicconformer --suite indic
```

GPU rental: `runpod/README.md`.

## Licence

Weights: CC BY 4.0, matching Parakeet v3 and the training data. Credit NVIDIA (Parakeet v3), AI4Bharat and Google (FLEURS) when you redistribute. If the IndicVoices access-form terms turn out to be stricter, this section changes before release.
