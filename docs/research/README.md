# Research fact base

Lessons cite these files rather than state numbers from memory. Every number in them has a source link and was checked on **2026-12-10**. When the sources disagree, or a fact is not public, the file says so.

## Index

| File | What it covers |
|---|---|
| [models.md](models.md) | Whisper, Parakeet, the 2026 Nemotron speech models, Canary, Sarvam, ElevenLabs Scribe, OpenAI API models, Meta MMS/Omnilingual, AI4Bharat/Bodhan, Anthropic |
| [granary.md](granary.md) | How NVIDIA built Granary v1 and v2, step by step: sources, labelling models, filters, hours, licences |
| [datasets.md](datasets.md) | One table of open speech datasets, and a recommended data mix for each course release |
| [compute.md](compute.md) | RunPod GPU prices, published training compute, and labelled cost estimates for sfs-tiny, sfs-indic and sfs-multilingual |
| [leaderboard.md](leaderboard.md) | Open ASR Leaderboard v1.18.2 (English, multilingual, Hindi), and Indian-language WER published by model makers |

Each file ends with a **Could not verify** list. Read it before citing a number from that file.

## Key facts lessons should use

### Whisper

1. Whisper was trained on 680,000 hours of audio paired with transcripts collected from the internet. → [models.md](models.md#training-data)
2. Whisper sizes run from tiny (39M parameters) to large (1,550M); turbo has 809M. → [models.md](models.md#sizes)
3. Whisper large-v3 uses 128 mel bins; every earlier Whisper model uses 80. → [models.md](models.md#mel-bins-and-vocabulary)
4. Whisper turns audio into a log-Mel spectrogram from 16 kHz audio, with a 25 ms window and 10 ms stride, and reads 30-second windows. → [models.md](models.md#architecture)
5. OpenAI has not published how much compute Whisper took to train. → [compute.md](compute.md#2-published-training-compute)

### Parakeet and other NVIDIA models

6. FastConformer downsamples audio 8×, which makes it 2.8× faster than Conformer. → [models.md](models.md#building-blocks)
7. A TDT decoder predicts each token together with how many frames it lasts, so it can skip frames: up to 2.82× faster inference than a standard transducer. → [models.md](models.md#building-blocks)
8. Parakeet-tdt-0.6b-v3 has 600M parameters and covers 25 European languages. It covers **no Indian language**. → [models.md](models.md#parakeet-tdt-06b-v3-in-detail)
9. Parakeet v3 was trained for 150,000 steps on 128 A100 GPUs, using about 660k hours of Granary pseudo-labels plus about 10k hours of human-transcribed data. → [models.md](models.md#parakeet-tdt-06b-v3-in-detail)
10. Parakeet v3 uses a single 8,192-token SentencePiece tokenizer for all 25 languages. → [models.md](models.md#parakeet-tdt-06b-v3-in-detail)
11. NVIDIA's nemotron-3.5-asr-streaming-0.6b (June 2026, OpenMDW licence) is its first open ASR model that transcribes Hindi. → [models.md](models.md#nemotron-35-asr-streaming-06b)
12. Nemotron-3.5-Transcribe-30B-A4B (October 2026) rates Hindi "Leading" and Bengali, Marathi, Tamil and Telugu "Supported". → [models.md](models.md#nvidia-nemotron-speech-models-2026)

### Other model makers

13. AI4Bharat's IndicConformer-600M (MIT licence) covers all 22 scheduled Indian languages. It is the best open-weights model on the Open ASR Leaderboard's Hindi tab, at 8.78 WER. → [leaderboard.md](leaderboard.md#hindi-leaderboard-subset)
14. Whisper large-v3 scores 29.86 WER on the leaderboard's Hindi tests; large-v3-turbo scores 41.55. → [leaderboard.md](leaderboard.md#hindi-leaderboard-subset)
15. Sarvam's Saaras v3 was trained on more than 1M hours and scores 19.31% WER on IndicVoices across 10 languages. Its weights are not public. → [models.md](models.md#saaras-v3-blog-2026-02-11)
16. Sarvam's current model, Saaras v4, covers 22 Indian languages plus English, with an in-house 3B state-space decoder. → [models.md](models.md#saaras-v4-blog-2026-09-25)
17. ElevenLabs does not disclose Scribe's architecture or training data. → [models.md](models.md#elevenlabs-scribe)
18. OpenAI's `whisper-1` and `gpt-4o-*-transcribe` API models shut down on 2027-02-26. → [models.md](models.md#openai-api-transcription-models)
19. Meta's Omnilingual ASR covers 1,600+ languages under Apache 2.0. Its encoder was pretrained on 4.3M hours. → [models.md](models.md#meta-mms-and-omnilingual-asr)
20. Anthropic has published no speech-to-text model, and Claude's API accepts no audio input. → [models.md](models.md#anthropic)

### Granary

21. Granary v1 kept 643,238 of 1,059,596 hours (60.7%) after filtering. → [granary.md](granary.md#source-corpora-and-hours)
22. Granary v1 labels were made in two Whisper large-v3 passes: the first detects the language, the second transcribes with that language fixed. Hallucinations, character rate and character set were then filtered. → [granary.md](granary.md#pipeline-step-by-step)
23. A model trained on 14k hours of filtered Granary English matched or beat one trained on 23.5k hours of unfiltered labels. → [granary.md](granary.md#does-the-filtered-data-train-as-well-as-more-data)
24. In Granary v2, training on the high-quality 47% of the data gave lower WER than training on all of it: 4.67 vs 4.91. → [granary.md](granary.md#does-high-quality-beat-all)
25. Granary v2 lists 12 Indian languages, but its public release has under about 45 hours for each of them. → [granary.md](granary.md#indian-languages-in-granary-v2)
26. Granary v2 labels Indian languages with Bodhan AI's Indic-Transcribe-core, falling back to IndicConformer. → [granary.md](granary.md#pipeline-step-by-step-1)

### Datasets

27. LibriSpeech train-clean-100 is 100 hours, a 6.3 GB download, under CC BY 4.0. → [datasets.md](datasets.md#the-table)
28. Common Voice 27.0 has only 15.7 validated hours of Hindi. → [datasets.md](datasets.md#common-voice-270-languages-relevant-to-the-course)
29. AI4Bharat's open Indian-language ASR data adds up to about 19.3K labelled hours: IndicVoices 11.2K, Shrutilipi 6.4K, Kathbath 1.7K. → [datasets.md](datasets.md#sfs-indic-fine-tune-a-pretrained-model-for-hindi-and-other-indian-languages)
30. VoxPopuli's unlabelled set is 400K hours and 6.4 TB, released as CC0. → [datasets.md](datasets.md#the-table)

### Compute and leaderboard

31. RunPod's A100 80GB SXM costs $1.39/h on Community Cloud and $2.19/h on Secure Cloud. → [compute.md](compute.md#1-runpod-gpu-prices)
32. RunPod's RTX 4090 costs $0.34/h on Community Cloud and $0.89/h on Secure Cloud. → [compute.md](compute.md#1-runpod-gpu-prices)
33. Estimated cost of sfs-tiny: under $20 of GPU time. Estimated cost of sfs-multilingual: $2k to $35k, depending on scale. → [compute.md](compute.md#summary-of-estimates)
34. The Open ASR Leaderboard changed its English test sets, so averages on model cards are lower than today's leaderboard numbers. → [leaderboard.md](leaderboard.md#the-english-test-sets-changed-so-model-card-numbers-do-not-match)
35. The best open model on the English leaderboard (v1.18.2) is Cohere Transcribe 2.0, at 4.97 average WER. → [leaderboard.md](leaderboard.md#english-short-form-top-10-and-the-models-the-course-discusses)

## Maintenance

- **Date every number.** When you update a number, change its "checked" date and keep the old value in a note if a lesson already cites it.
- **Re-check before a release.** Re-read the RunPod prices and the leaderboard version before each course release.
