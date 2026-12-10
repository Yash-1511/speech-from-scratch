# Leaderboard and benchmark numbers

Checked **2026-12-10**. WER is word error rate, as a percentage; lower is better.

## 1. Hugging Face Open ASR Leaderboard

### Which version these numbers come from

- **Version:** v1.18.2. The space says "Last updated on 9 December 2026" [L1].
- **How the numbers were read:** through the space's public Gradio API (`/_main_table_update`, `/_render_multilingual_combined`), with `version_id=latest`.
- **Models included:** proprietary (API) models, ensembles and "dictation" models were all switched on, so the table shows everything the site can show. The underlying results datasets need a login (HTTP 401), so they were not read directly.
- **Evaluation code:** https://github.com/huggingface/open_asr_leaderboard [L2].
- **Methodology paper:** arXiv 2510.06961 [L3].

### The English test sets changed, so model-card numbers do not match

The current English average is computed over nine sets:

- AMI-Cleaned
- Earnings22-Cleaned-AA-chunked
- Gigaspeech-Cleaned
- SPGISpeech
- URGENT24
- Voice Arena Monsoon
- Voxpopuli-AA-Cleaned
- Private (scripted)
- Private (conversational)

LibriSpeech and TED-LIUM are **no longer in the default average** [L1].

Model cards quote averages from the older leaderboard, so they are lower than today's numbers for the same model:
- Parakeet v3's card says 6.34; today's leaderboard shows 7.04.
- Parakeet v2's card says 6.05; today's leaderboard shows 6.93.

When a lesson cites an average, it must also name the leaderboard version.

### English short-form: top 10 and the models the course discusses

Rank is out of 79 models. "Prop." means a proprietary API with no open weights. RTFx is how many seconds of audio the model transcribes per second of compute; it is blank for API models. Columns: AMI = AMI-Cleaned, Earn22 = Earnings22, Giga = Gigaspeech-Cleaned, SPGI = SPGISpeech, URG = URGENT24, VAM = Voice Arena Monsoon, VoxP = Voxpopuli-AA-Cleaned, P-scr = Private (scripted), P-conv = Private (conversational).

| Rank | Model | Avg WER | RTFx | Licence | Params (B) | AMI | Earn22 | Giga | SPGI | URG | VAM | VoxP | P-scr | P-conv |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | yoob/yoob-asr-pro-v1 | **4.47** | — | Prop. | — | 4.93 | 3.10 | 6.36 | 1.62 | 5.89 | 2.41 | 1.42 | 2.56 | 11.98 |
| 2 | zoom/scribe_v2.1_pro | 4.87 | — | Prop. | — | 5.96 | 3.80 | 7.19 | 1.39 | 6.63 | 2.78 | 1.58 | 2.87 | 11.67 |
| 3 | SperoAI/odesa-1-pro | 4.96 | — | Prop. | — | 6.58 | 4.31 | 6.76 | 1.81 | 7.48 | 2.74 | 1.18 | 2.20 | 11.60 |
| 4 | CohereLabs/cohere-transcribe-2.0 (open, **best open model**) | 4.97 | 8,718 | apache-2.0 | 2.15 | 6.52 | 4.27 | 7.11 | 1.98 | 6.77 | 2.75 | 1.34 | 2.38 | 11.61 |
| 5 | ishiki-labs/ishiki-asr-1.0 (ensemble) | 5.02 | 281 | cc-by-4.0 | 13.31 | 6.11 | 4.36 | 6.67 | 1.55 | 8.00 | 2.79 | 1.45 | 2.47 | 11.75 |
| 6 | eesi-ai/nur-v1 | 5.07 | — | Prop. | — | 6.49 | 4.54 | 6.83 | 1.93 | 7.20 | 2.76 | 1.81 | 2.56 | 11.55 |
| 7 | OtterAI/speech-v3.1 | 5.21 | — | Prop. | — | 6.31 | 4.35 | 7.02 | 1.54 | 8.24 | 2.97 | 1.55 | 3.08 | 11.79 |
| 8 | p99lab/audrey-1 | 5.37 | — | Prop. | — | 6.31 | 5.08 | 6.88 | 1.87 | 8.74 | 3.27 | 1.47 | 2.70 | 12.01 |
| 9 | Sonaflow/bessel-consensus3-r1 | 5.40 | — | Prop. | — | 8.19 | 4.85 | 7.10 | 2.35 | 7.28 | 2.61 | 1.79 | 2.25 | 12.14 |
| 10 | Banafo/KrokoMusci (ensemble) | 5.49 | 1,717 | kroko licence | 2.19 | 6.54 | 5.32 | 6.64 | 1.87 | 9.39 | 3.22 | 1.59 | 2.82 | 12.05 |
| 22 | elevenlabs/scribe_v2 | 5.93 | — | Prop. | — | 8.20 | 4.80 | 7.64 | 3.02 | 9.20 | 3.32 | 1.41 | 3.03 | 12.77 |
| 31 | nvidia/NVIDIA-Nemotron-3.5-Transcribe-30B-A4B | 6.13 | 473 | OpenMDW-1.1 | 33.69 | 7.78 | 5.25 | 7.18 | 1.91 | 10.94 | 3.63 | 1.89 | 3.58 | 13.01 |
| 41 | openai/gpt-transcribe | 6.80 | — | Prop. | — | 8.95 | 6.61 | 7.76 | 2.23 | 12.86 | 3.63 | 2.65 | 3.24 | 13.28 |
| 46 | nvidia/parakeet-tdt-0.6b-v2 | 6.93 | 6,148 | cc-by-4.0 | 0.6 | 9.09 | 6.76 | 8.15 | 1.94 | 11.42 | 3.89 | 3.78 | 3.63 | 13.70 |
| 51 | nvidia/parakeet-tdt-0.6b-v3 | 7.04 | 6,322 | cc-by-4.0 | 0.6 | 9.42 | 5.85 | 7.99 | 3.63 | 11.52 | 4.14 | 3.05 | 4.27 | 13.53 |
| 60 | nvidia/nemotron-speech-streaming-en-0.6b | 7.47 | 1,116 | NVIDIA open model licence | 0.62 | 8.84 | 9.45 | 7.90 | 2.69 | 12.54 | 4.44 | 2.40 | 4.79 | 14.21 |
| 63 | openai/whisper-large-v3 | 8.24 | 471 | apache-2.0 (HF tag) | 2.0 | 13.63 | 7.99 | 8.35 | 2.71 | 13.73 | 3.95 | 4.53 | 3.60 | 15.66 |
| 65 | nvidia/canary-1b-v2 | 8.43 | 1,854 | cc-by-4.0 | 1.0 | 13.03 | 7.28 | 9.12 | 2.03 | 14.56 | 4.97 | 4.39 | 4.66 | 15.84 |
| 67 | openai/whisper-large-v3-turbo | 8.75 | 809 | mit | 0.8 | 13.88 | 8.09 | 8.47 | 2.79 | 13.69 | 4.77 | 7.02 | 4.06 | 15.95 |
| 70 | hf-audio/omniasr-llm-7b-v2 (Meta Omnilingual) | 9.51 | 145 | apache-2.0 | 7.81 | 14.03 | 11.22 | 9.17 | 3.22 | 15.36 | 4.85 | 4.16 | 7.55 | 16.06 |
| 77 | nvidia/nemotron-3.5-asr-streaming-0.6b | 11.09 | 1,353 | OpenMDW-1.1 | 0.64 | 13.43 | 15.30 | 9.86 | 3.27 | 20.14 | 7.30 | 4.24 | 7.84 | 18.44 |

Source: [L1].

**Notes on the table**

- **Parameter counts.** The leaderboard's "Size (B)" column gives whisper-large-v3 as 2.0B and canary-1b-v2 as 1.0B. The model cards say 1.55B and 978M. The leaderboard appears to round, or to count differently; cite the model cards for parameter counts.
- **A faster Parakeet runtime.** A "fast-gpu-asr" build of parakeet-tdt-0.6b-v3 ranks 47th, at 6.95 WER and RTFx 14,320.
- **Canary-qwen removed.** nvidia/canary-qwen-2.5b was removed from the leaderboard in v1.18.2 [L1].

### Multilingual: macro-average over 8 languages

- **What the average is.** Since 2026-07-24 the multilingual average is a **macro-average across the selected languages**. The default selection is the 8 shown below [L1].
- **"ER", not "WER".** The column is labelled "Average ER". Chinese is presumably scored by character error rate; the site does not state this in the text I read.
- **Hindi test sets.** Hindi uses Voice Arena Monsoon and Voice Arena Private.

| Rank | Model | Avg ER | zh | de | fr | it | es | pt | **hi** | nl |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | microsoft/azure-speech-09-2026 (Prop.) | **3.27** | 1.89 | 1.78 | 3.10 | 2.26 | 2.17 | 2.94 | 9.14 | 2.90 |
| 2 | eesi-ai/nur-v1 (Prop.) | 3.38 | 2.12 | 2.07 | 3.32 | 2.59 | 2.22 | 3.15 | 8.27 | 3.28 |
| 3 | yoob/yoob-asr-pro-v1 (Prop.) | 3.76 | 2.16 | 2.65 | 3.76 | 2.50 | 2.34 | 3.62 | 8.96 | 4.09 |
| 5 | openai/gpt-transcribe (Prop.) | 4.20 | 3.04 | 2.84 | 4.82 | 3.48 | 2.74 | 3.74 | 8.59 | 4.32 |
| 6 | TheStageAI/thewhisper-large-v3-turbo (open; best open model with all 8 languages) | 4.31 | 4.27 | 3.02 | 4.53 | 3.15 | 2.85 | 3.62 | 8.96 | 4.11 |
| 9 | nvidia/NVIDIA-Nemotron-3.5-Transcribe-30B-A4B | 4.50 | 3.16 | 2.79 | 3.96 | 3.68 | 2.82 | 4.08 | 9.60 | 5.88 |
| 15 | hf-audio/omniasr-llm-7b-v2 | 5.89 | 6.18 | 4.36 | 5.27 | 3.58 | 3.38 | 5.18 | 14.80 | 4.38 |
| 16 | Qwen/Qwen3-ASR-1.7B-hf | 5.94 | 2.12 | 3.88 | 5.63 | 5.42 | 3.70 | 6.16 | 12.74 | 7.89 |
| 21 | openai/whisper-large-v3 | 7.76 | 4.78 | 4.00 | 6.24 | 4.51 | 3.35 | 4.94 | **29.86** | 4.43 |
| 27 | openai/whisper-large-v3-turbo | 9.94 | 5.50 | 6.12 | 6.74 | 5.43 | 3.85 | 4.62 | **41.55** | 5.69 |
| 28 | nvidia/nemotron-3.5-asr-streaming-0.6b | 10.89 | 17.67 | 8.94 | 9.41 | 8.78 | 5.44 | 8.25 | 14.18 | 14.43 |
| — (6/8 languages, not ranked) | nvidia/parakeet-tdt-0.6b-v3 | — | — | 4.12 | 5.40 | 4.73 | 3.71 | 6.08 | **not evaluated** | 7.53 |
| — (6/8, not ranked) | nvidia/canary-1b-v2 | — | — | 4.06 | 4.79 | 4.80 | 3.23 | 6.26 | **not evaluated** | 6.72 |
| — (7/8, not ranked) | elevenlabs/scribe_v2 (Prop.) | — | — | 2.28 | 3.28 | 2.51 | 2.32 | 2.90 | 8.45 | 3.26 |

Source: [L1].

Parakeet v3 and Canary-1b-v2 have no Hindi score because neither model supports Hindi; this matches [models.md](models.md#nvidia-parakeet).

### Hindi leaderboard (subset)

Avg = mean of Voice Arena Monsoon and Voice Arena Private, both WER.

| Rank (of 42) | Model | Avg | Monsoon | Private | Open weights? |
|---|---|---|---|---|---|
| 1 | fonada/kapture-v3 | **6.54** | 6.18 | 6.90 | No |
| 2 | meta/muse-voice-transcribe | 7.16 | 6.90 | 7.41 | No |
| 4 | elevenlabs/scribe_v2 | 8.45 | 8.45 | 8.45 | No |
| 5 | openai/gpt-transcribe | 8.59 | 8.27 | 8.92 | No |
| 6 | **ai4bharat/indic-conformer-600m-multilingual** | **8.78** | 8.47 | 9.08 | Yes (MIT); **best open model, and on the Pareto front** |
| 7 | TheStageAI/thewhisper-large-v3-turbo | 8.96 | 8.69 | 9.22 | Yes |
| 12 | nvidia/NVIDIA-Nemotron-3.5-Transcribe-30B-A4B | 9.60 | 9.29 | 9.91 | Yes (OpenMDW) |
| 15 | ARTPARK-IISc/SraVaani-1.0 | 11.38 | 11.21 | 11.54 | Yes |
| 18 | Qwen/Qwen3-ASR-1.7B-hf | 12.74 | 12.25 | 13.22 | Yes |
| 19 | nvidia/nemotron-3.5-asr-streaming-0.6b | 14.18 | 13.85 | 14.52 | Yes (OpenMDW) |
| 22 | hf-audio/omniasr-llm-7b-v2 | 14.80 | 14.50 | 15.10 | Yes |
| 28 | bharatgenai/Shrutam-2 | 18.92 | 18.65 | 19.19 | Yes |
| 38 | openai/whisper-large-v3 | 29.86 | 28.17 | 31.56 | Yes |
| 41 | openai/whisper-large-v3-turbo | 41.55 | 40.79 | 42.31 | Yes |

Source: [L1]. Sarvam's models are **not on this leaderboard**.

## 2. Indian-language WER published by model makers

These come from each publisher's own evaluation. The test sets, text normalisation and WER formula differ between publishers, so **do not compare numbers across rows**.

| Model | Test set | Number | Source |
|---|---|---|---|
| nemotron-3.5-asr-streaming-0.6b | FLEURS Hindi, language given | WER 8.13 (80 ms chunks) → 6.81 (1.12 s chunks) | [N1] |
| nemotron-3.5-asr-streaming-0.6b | FLEURS Hindi, language auto-detected | WER 11.47 → 8.23 over the same latencies | [N1] |
| Nemotron-3.5-Transcribe-30B-A4B | FLEURS, 37-language mean | WER/CER 9.29 | [G2] |
| Sarvam Saaras v3 | IndicVoices, 10 languages | WER 19.31% (Saaras v2.5 about 22%) | [S2] |
| Sarvam Saarika v2.5 | Vistaar | Average WER 18.32%; Hindi 11.81; English 8.26; other 9 languages 20.15. Average CER 4.96% | [S4] |
| Sarvam Saaras v4 | Vistaar, IndicContextEval | Vistaar values are shown only in charts. IndicContextEval L5 with keyterms: 16.03% WER | [S1] |
| IndicWhisper (AI4Bharat) | Vistaar, 59 benchmarks | Average WER 24.6; Hindi average 13.6 | [V1] |
| Google STT / Azure (as reported by Vistaar, 2023) | Vistaar Hindi | 23.9 / 20.0 | [V1] |
| IndicConformer-600M | Vaani Hindi | WER 13.2 | [A1] |
| Indic-Transcribe-core vs others | "Voice of India" OIWER, average | core 8.7; Saaras V3 10.7; flex 11.3; IndicConformer 17.8; Gemini 3 Pro 21.1; OmniASR LLM 7B 44.5 | [A3] |
| Indic-Transcribe-core vs Saaras V3 | Voice of India, Hindi | 3.5 vs 3.8 | [A3] |
| ElevenLabs Scribe v3 | FLEURS, 102 languages | Average WER 12.38, computed per clip and then averaged, so not corpus-level | [E4] |
| ElevenLabs (docs) | Accuracy bands | ≤5%: kn, ml. 5–10%: hi, bn, gu, mr, ta, te, or. 10–20%: pa, as. 25–50%: ur, sd | [E5] |
| parakeet-tdt-0.6b-v3 | FLEURS, 25 European languages | Average WER 11.97 (no Indian language) | [P1] |

## Could not verify

- Per-language IndicVoices WER for the open models (IndicConformer, Indic-Transcribe-core, Nemotron) was not collected. The IndicVoices paper's baseline tables were not read for this file.
- Saaras v4's Vistaar WER (in charts only).
- The GPU used for the leaderboard's RTFx numbers.
- Whether "Average ER" on the multilingual tab uses CER for Chinese (presumed, not confirmed).
- The "Voice of India" benchmark comes from Bodhan AI, whose own model leads it. No independent replication was found.

## Sources

All accessed 2026-12-10.

- [L1] Hugging Face Open ASR Leaderboard, v1.18.2 (9 December 2026). Read via the space's Gradio API; version registry in the space's `init.py` — https://huggingface.co/spaces/hf-audio/open_asr_leaderboard
- [L2] Evaluation code — https://github.com/huggingface/open_asr_leaderboard
- [L3] Open ASR Leaderboard paper, arXiv 2510.06961 — https://arxiv.org/abs/2510.06961
- [N1] nvidia/nemotron-3.5-asr-streaming-0.6b — https://huggingface.co/nvidia/nemotron-3.5-asr-streaming-0.6b
- [G2] Granary v2 technical report — https://research.nvidia.com/labs/nemotron/files/granary-v2.pdf
- [S1] Sarvam, *Introducing Saaras v4* — https://www.sarvam.ai/blogs/introducing-saaras-v4
- [S2] Sarvam, Saaras v3 blog — https://www.sarvam.ai/blogs/asr
- [S4] Sarvam docs, Saarika — https://docs.sarvam.ai/api/getting-started/models/saarika
- [V1] AI4Bharat Vistaar — https://github.com/AI4Bharat/vistaar
- [A1] ai4bharat/indic-conformer-600m-multilingual — https://huggingface.co/ai4bharat/indic-conformer-600m-multilingual
- [A3] bodhan-ai/indic-transcribe-core — https://huggingface.co/bodhan-ai/indic-transcribe-core
- [E4] ElevenLabs, *Scribe v3* — https://elevenlabs.io/blog/scribe-v3
- [E5] ElevenLabs docs, speech-to-text — https://elevenlabs.io/docs/overview/capabilities/speech-to-text
- [P1] nvidia/parakeet-tdt-0.6b-v3 — https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3
