# Speech-to-text models: what is public

All facts checked on **2026-12-10** against the linked sources. Numbers in square brackets point to the Sources list at the end. Where sources disagree, or something is not published, the text says so.

Contents:
[Whisper](#openai-whisper) ·
[Parakeet](#nvidia-parakeet) ·
[Nemotron speech (2026)](#nvidia-nemotron-speech-models-2026) ·
[Canary](#nvidia-canary) ·
[Sarvam](#sarvam-ai-saarika-saaras) ·
[ElevenLabs Scribe](#elevenlabs-scribe) ·
[OpenAI API models](#openai-api-transcription-models) ·
[Meta MMS / Omnilingual](#meta-mms-and-omnilingual-asr) ·
[AI4Bharat / Bodhan](#ai4bharat-indicconformer-and-bodhan-ai-indic-transcribe-core) ·
[Anthropic](#anthropic) ·
[Open questions](#could-not-verify)

---

## OpenAI Whisper

Paper: *Robust Speech Recognition via Large-Scale Weak Supervision*, arXiv 2212.04356 [W1]. Code and model list: GitHub `openai/whisper` [W2].

### Sizes

| Size | Encoder/decoder layers | Width | Heads | Parameters | Source |
|---|---|---|---|---|---|
| tiny | 4 | 384 | 6 | 39M | [W1] Table 1, [W2] |
| base | 6 | 512 | 8 | 74M | [W1], [W2] |
| small | 12 | 768 | 12 | 244M | [W1], [W2] |
| medium | 24 | 1024 | 16 | 769M | [W1], [W2] |
| large (v1, v2, v3) | 32 | 1280 | 20 | 1550M | [W1], [W2] |
| turbo (large-v3-turbo) | 32 encoder / 4 decoder | 1280 | 20 | 809M | [W2], [W4] config |

- `tiny` to `medium` also exist as English-only `.en` variants [W2].
- The GitHub README lists turbo at about 6 GB VRAM and about 8× the speed of large, relative to large [W2].
- turbo is large-v3 with the decoder pruned from 32 to 4 layers and then fine-tuned. It was **not trained for translation**, so it should not be used for X→English [W2][W4].

### Architecture

- Encoder-decoder Transformer [W1] §2.3.
- Input audio is resampled to 16 kHz and turned into a log-Mel spectrogram with a 25 ms window and 10 ms stride [W1].
- The encoder stem is two 1-D convolutions, the second with stride 2. Then come sinusoidal position embeddings and the Transformer blocks [W1].
- The decoder uses learned position embeddings and tied input/output token embeddings [W1].
- Each input is a 30-second window. Special tokens in the decoder prompt select language, task (transcribe / translate), and timestamps [W1] §2.3, Fig. 1.

### Mel bins and vocabulary

| Checkpoint | Mel bins | Vocab size | Source |
|---|---|---|---|
| tiny … large-v2 | 80 | 51,865 (multilingual) | [W1], HF config.json [W3] |
| large-v3 | **128** | 51,866 (adds a Cantonese token) | [W3] |
| large-v3-turbo | 128 | 51,866 | [W4] |

### Tokenizer

- English-only models use GPT-2's byte-level BPE tokenizer.
- Multilingual models refit the BPE on multilingual data while keeping the same vocabulary size [W1] §2.3.

### Training data

| Item | Value | Source |
|---|---|---|
| Total (v1/v2) | 680,000 h of audio paired with transcripts found on the internet ("weakly supervised") | [W1] abstract, §2.1 |
| Non-English ASR | 117,000 h covering 96 languages other than English | [W1] |
| X→English translation | 125,000 h | [W1] |
| English ASR | ≈438,000 h (680k − 117k − 125k, by subtraction) | [W1] |
| large-v3 | 1M h weakly labelled + 4M h pseudo-labelled by large-v2, trained for 2.0 epochs over that mixture | [W3] |

The paper says the number of language tokens is 99.

How the v1/v2 data was collected and filtered ([W1] §2.1):

1. Collect audio with transcripts from the internet.
2. Remove transcripts that look machine-generated, using heuristics such as all-uppercase or all-lowercase text, or no commas.
3. Run an audio language-ID model (fine-tuned on VoxLingua107). Compare its output with the text language from CLD2. If they disagree, drop the pair. The exception is an English transcript on non-English audio: that pair is kept as X→English translation data.
4. Fuzzy-deduplicate transcripts.
5. Cut audio into 30-second segments. Segments with no speech are kept, with a "no speech" target, so the model learns voice activity detection.
6. Train a first model. Inspect the data sources with high error rates and remove low-quality ones by hand.
7. Remove overlap with the TED-LIUM 3 evaluation set.

### Training setup

- Batch 256 segments, 2^20 updates (2–3 passes over the data) [W1] §2.4, Table/Appendix.
- AdamW optimizer, FP16, gradient clipping [W1].
- No data augmentation or regularisation for the original models [W1].
- **Training compute (GPU type, GPU-hours) is not published** [W1].

### Quality claims

- large-v3: "10% to 20% reduction of errors compared to large-v2" [W3].

### Licence

- The code and weights are released under **MIT** according to the GitHub LICENSE [W2].
- **Conflict:** the Hugging Face repos carry different licence tags. `openai/whisper-large-v3`, `whisper-large-v2` and `whisper-tiny` are tagged `apache-2.0`; `whisper-large-v3-turbo` is tagged `mit` [W3][W4]. The Open ASR Leaderboard copies these HF tags (see [leaderboard.md](leaderboard.md)). Both licences are permissive and allow commercial use.

---

## NVIDIA Parakeet

Parakeet is NVIDIA's family of ASR models with a FastConformer encoder. The decoder is CTC, RNN-T or TDT depending on the model name. They are trained and served with NeMo [P8].

### Building blocks

- **FastConformer** [P6]
  - A Conformer that downsamples audio **8×** at the input; the standard Conformer downsamples 4×.
  - It also uses depthwise-separable convolutions in that downsampling stage.
  - The paper reports it as **2.8× faster** than Conformer, with **2.9× fewer MACs** in the encoder.
  - Limited-context attention lets it transcribe audio up to hours long.
- **TDT, Token-and-Duration Transducer** [P5]
  - A transducer whose joint network predicts two things: the next token, and how many frames that token covers.
  - Inference can then skip frames. The paper reports up to **2.82× faster inference** than a conventional transducer, at similar or better accuracy.
- **CTC and RNN-T**: the classic alternatives. Parakeet ships each of them at 0.6B and 1.1B [P3][P4].

### Variants

| Model | Params | Decoder | Languages | Released (HF) | Licence | Source |
|---|---|---|---|---|---|---|
| parakeet-ctc-0.6b / 1.1b | 0.6B / 1.1B | CTC | English | Dec 2023 – Jan 2024 | CC-BY-4.0 | [P4] |
| parakeet-rnnt-0.6b / 1.1b | 0.6B / 1.1B | RNN-T | English | Dec 2023 – Jan 2024 | CC-BY-4.0 | [P4] |
| parakeet-tdt-1.1b | 1.1B | TDT | English | Jan 2024 | CC-BY-4.0 | [P3] |
| parakeet-tdt_ctc-110m | 110M | hybrid TDT+CTC | English | 2024 | CC-BY-4.0 | [P9] |
| parakeet-tdt-0.6b-v2 | 600M | TDT | **English only** | 2025-05-01 | CC-BY-4.0 | [P2] |
| parakeet-tdt-0.6b-v3 | 600M | TDT | **25 European languages** | 2025-08-14 | CC-BY-4.0 | [P1] |
| parakeet-unified-en-0.6b | 600M | — | English | 2026-04 | OpenMDW-1.1 | [P10] |

- The 2023–24 English Parakeet models were trained on 64,000 h of English: 40,000 h private plus 24,000 h public [P3][P4].
- Other single-language variants exist, for example `parakeet-tdt_ctc-0.6b-ja` and `parakeet-ctc-0.6b-Vietnamese` (Vietnamese released 2026-01). This file does not cover them in detail.

### parakeet-tdt-0.6b-v3 in detail

Sources: [P1][P7].

**Architecture and tokenizer**
- FastConformer encoder with a TDT decoder, 600M parameters [P1].
- One SentencePiece tokenizer shared by all languages, 8,192 tokens [P1][P7].

**Languages (25).** These are the exact codes on the model card [P1]:
- bg, hr, cs, da, nl, en, et, fi, fr, de, el, hu, it, lv, lt, mt, pl, pt, ro, sk, sl, es, sv, ru, uk.

**Indian languages.** Parakeet v3 covers **none**. Hindi and every other Indian language are missing from the card's language list [P1]. Parakeet v2 is English-only [P2].
- The closest NVIDIA models that do cover Indian languages are in the [Nemotron section](#nvidia-nemotron-speech-models-2026) below.
- v3's 8,192-token tokenizer contains **no** Devanagari or other Indic-script pieces, so the model can only write Hindi in Latin letters. Checked 2026-12-10 by loading `nvidia/parakeet-tdt-0.6b-v3` in NeMo 3.0.0 and scanning every piece (`recipes/parakeet-indic/extend_tokenizer.py`).

**Training** [P1][P7]
- Initialised from a multilingual CTC checkpoint that was pretrained on Granary.
- Stage 1: **150,000 steps on 128 A100 GPUs**, with language sampling temperature 0.5.
- Stage 2: **5,000 steps on 4 A100s**, using about 7,500 h of high-quality NeMo ASR Set 3.0.
- **Wall-clock training time and GPU-hours are not published.**

**Data** [P1][P7]

| Source | Hours | Notes |
|---|---|---|
| NeMo ASR Set 3.0 (human-transcribed) | ≈10,000 h (card) | LibriSpeech 960 h, Fisher, NSC Part 1, VCTK, Europarl-ASR, MLS, Mozilla Common Voice v7, AMI |
| Granary pseudo-labels | ≈660,000 h | YouTube-Commons (YTC), MOSEL (VoxPopuli + LibriLight), YODAS. See [granary.md](granary.md) |

- **Discrepancy.** The v3 card says about 10k h of NeMo ASR Set. The companion paper describes 227k h of NeMo ASR Set inside the 1.7M h Canary mixture, which covers all tasks [P7]. The two numbers describe different scopes, and neither source reconciles them.
- **Language balance** in the paper's mixture [P7]:
  - English is about 285k h, roughly 40% of the ASR data. Ukrainian is the smallest at about 790 h.
  - For most non-major languages, VoxPopuli is over 95% of the data.
  - Sampling is balanced first over corpora and then over languages, with α = β = 0.5.

**Long audio** [P1]
- Up to 24 minutes in one pass with full attention on an A100 80GB.
- Up to 3 hours with local attention.

**Evaluation numbers on the card** [P1]. See [leaderboard.md](leaderboard.md) for today's leaderboard, which uses a newer test set.
- English Open ASR Leaderboard average WER: 6.34 (card-era leaderboard).
- FLEURS average WER over 25 languages: 11.97.
- MLS average: 7.83.
- CoVoST average: 11.98.

### parakeet-tdt-0.6b-v2

Sources: [P2].

**Data and training**
- About 120,000 h of English: 10k h human-transcribed plus 110k h pseudo-labelled from Granary English.
- Stage 1: **150,000 steps on 64 A100s**.
- Stage 2: **2,500 steps on 4 A100s** using about 500 h of human-transcribed data.

**Results**
- Card-era leaderboard average WER: 6.05.

**Unknowns**
- The card does not state the tokenizer vocabulary size. It only links NeMo's tokenizer script.

---

## NVIDIA Nemotron speech models (2026)

These are newer NVIDIA ASR models in the same FastConformer family. **They are the first open NVIDIA ASR weights that cover Hindi.**

### nemotron-3.5-asr-streaming-0.6b

Sources: [N1].

Released on HF on 2026-06-04 under **OpenMDW-1.1**.

**Architecture**
- Cache-aware streaming FastConformer encoder (24 layers) with an RNN-T decoder; 600M parameters.
- Language is chosen with a prompt: a 128-dimensional one-hot language ID is concatenated to the encoder output.

**Languages**
- 40 locales in three readiness tiers.
- **Hindi (hi-IN) is in the "transcription-ready" tier.** No other Indian language is listed.

**Data**
- Sources: NVIDIA Riva proprietary data, Granary, MLS, MCV, FLEURS and VoxPopuli.
- Total size is given only as a bucket: "10,000 to 1 Million Hours".
- Pseudo-labels came from an ensemble: Canary, Parakeet 1.1B RNNT multilingual, Parakeet CTC 1.1B, Whisper and FunASR.
- Punctuation and capitalisation were added with Qwen3-32B.

**Hindi FLEURS WER**
- With the language ID given: 8.13 at 80 ms chunk latency, falling to 6.81 at 1.12 s.
- With automatic language detection: 11.47 at the lowest latency, 8.23 at the highest.

### NVIDIA-Nemotron-3.5-Transcribe-30B-A4B

Sources: [N2].

Released on HF on 2026-10-28 under **OpenMDW-1.1**.

**Architecture**
- About 34B total parameters, of which 4.3B are active per token.
- A 600M ASR encoder and an approximately 99M Sortformer speaker encoder feed a Mamba-Transformer mixture-of-experts language model (Nemotron 3.5 Lightning 30B-A3B).

**Languages and input length**
- 40 languages; recordings up to 1 hour.
- Hindi is tagged "Leading". Bengali, Marathi, Tamil and Telugu are tagged "Supported".
- English includes an India variant.

**Data**
- 1,718,453 unique hours, or 6.53M hours counting repeats.
- Sources include Granary v2 and data licensed from David AI.

**Results**
- The card reports a mean WER of 4.62 on the multilingual ASR leaderboard's 7 languages. Today's leaderboard numbers are in [leaderboard.md](leaderboard.md).

### nemotron-labs-unified-asr-0.6b

Sources: [N3].

- Released 2026-08 under OpenMDW-1.1.
- 25 European languages, the same set as Parakeet v3.
- The encoder is initialised from Parakeet v3. Training used about 670k h.
- **No Indian language.**

### Parakeet RNNT 1.1B Multilingual (NIM / Riva only)

Sources: [N4][N5].

- Available as an NVIDIA NIM / Riva service. **There are no open weights on HF.**
- The language list includes hi-IN.
- **Sources disagree on the number of languages:** build.nvidia.com says 25 [N4], while an NVIDIA FAQ page says 20 [N5].

### Licence note

OpenMDW-1.1 grants permission "to deal in the Model Materials without restriction", including for commercial use. Redistributors must keep the licence text and the notices. Rights terminate if you sue claiming that the materials infringe [L1]. It is more permissive than CC-BY-4.0 on paper, because it requires no attribution of outputs.

---

## NVIDIA Canary

Canary is Parakeet's sibling: an encoder-decoder model with a FastConformer encoder and a Transformer decoder. It does both ASR and speech translation (AST).

| Model | Params | Languages | Data | Training | Licence | Source |
|---|---|---|---|---|---|---|
| canary-1b-v2 | 978M; 32 encoder / 8 decoder layers; 16,384-token tokenizer | 25 European (same as Parakeet v3); ASR and En↔X AST | 1.7M h total | 150k steps on 64 A100s, then 115k steps, then 10k steps of fine-tuning | CC-BY-4.0 (released 2025-08-14) | [C1][P7] |
| canary-qwen-2.5b | 2.5B (FastConformer encoder + Qwen LLM) | English | 234k h | 90k steps on 32 A100s | CC-BY-4.0 | [C2] |

**Canary training mixture** [P7]
- 1.7M h in total. This includes:
  - 227k h of NeMo ASR Set 3.0, about 13% of the mixture;
  - about 480k h of synthetic En→X translation;
  - 36k h of non-speech audio.

**Card-era results**
- canary-1b-v2: leaderboard average 7.15 [C1].
- canary-qwen-2.5b: average 5.63, RTFx 418 [C2].
- **Note:** canary-qwen-2.5b was **removed** from the Open ASR Leaderboard in v1.18.2, on 2026-12-09 [see leaderboard.md].

---

## Sarvam AI (Saarika, Saaras)

Sarvam is an Indian company that offers speech recognition through a hosted API. **None of the current Saarika or Saaras weights are public.**

| Model | Status (2026-12-10) | What it does | Languages | Source |
|---|---|---|---|---|
| Saaras v4 | Current default | Transcribe, translate, verbatim, transliterate, code-mix modes | 22 Indian languages + English | [S1][S3] |
| Saaras v3 | Superseded by v4 | ASR + translation | 22 + English | [S2] |
| Saarika v2.5 | Deprecated | ASR | 11 (10 Indian + English) | [S4][S5] |
| Saaras v2.5 | Deprecated | Speech → English translation | 11 | [S4] |

### Saaras v4 (blog 2026-09-25)

Sources: [S1].

**Architecture.** The blog describes it at a high level only:
- an audio encoder;
- a temporal-downsampling adapter;
- a 3B hybrid state-space language-model decoder, trained from scratch in-house.

**Reported numbers**
- Language-ID error: 5.22% across all 22 languages, 2.9% on the top 10.
- Keyterm prompting: 16.03% WER on IndicContextEval L5.
- Streaming time to first token: under 150 ms.
- **Vistaar WER values appear only in charts**, not as text, so they are not reproduced here.

**Access and price**
- REST API for clips up to 30 s, Batch API for up to 2 h, and WebSocket streaming [S3].
- The blog quotes "as low as ₹3 a minute" end-to-end.

**Weights:** not released.

### Saaras v3 (blog 2026-02-11)

Sources: [S2].

- Trained on **1M+ hours**, in three phases: pre-training, then supervised fine-tuning, then reinforcement learning.
- IndicVoices WER across 10 languages: **19.31%**. Saaras v2.5 scored about 22%.
- The streaming encoder was trained from scratch with causal attention.
- **Architecture details are not published.** A Sarvam conference talk (third-party recording) described it only as:
  - an encoder-decoder, audio-conditioned language model;
  - with an Indic tokenizer that has 26% better token fertility than the Gemma 3 tokenizer.
  - Treat both points as unverified.

### Saarika v2.5

Sources: [S4][S5].

- Released 2025-05-01 [S5]; now deprecated.
- Vistaar WER:
  - average 18.32%;
  - English 8.26, Hindi 11.81;
  - the other 9 languages 20.15.
- Average CER: 4.96% [S4].

### Saaras v2.5

Sources: [S4].

- Speech-to-English translation; average COMET 89.3% [S4].

### Open Sarvam audio models

- `shuka-1` (2024): an audio-text-to-text model [S6].
- Sarvam Audio (blog 2026-02-03): extends Sarvam 3B to audio [S7].
- Neither is the Saarika/Saaras ASR model.

---

## ElevenLabs Scribe

Scribe is ElevenLabs' hosted speech-to-text model; it is available through their API only.

| Version | Date | Public claims | Source |
|---|---|---|---|
| Scribe v1 | 2025-02-26 | 99 languages | [E1] |
| Scribe v2 Realtime | 2025-11-11 | About 150 ms latency; 90+ languages; "93.5% accuracy" across 30 languages | [E2] |
| Scribe v2 | 2026-01-09 | Batch model | [E3] |
| Scribe v3, v3 Live | 2026-11-10 | FLEURS, 102 languages: average WER 16.94 → 12.38 (27% fewer errors than v2) | [E4] |

**How Scribe v3 is scored**
- ElevenLabs computes WER **per clip** and then averages per language [E4].
- This is not the corpus-level WER most papers report, so the numbers are **not directly comparable** with FLEURS numbers elsewhere.

**Indian-language accuracy bands in the docs** [E5]
- ≤5%: Kannada, Malayalam.
- 5–10%: Hindi, Bengali, Gujarati, Marathi, Tamil, Telugu, Odia.
- 10–20%: Punjabi, Assamese.
- 25–50%: Urdu, Sindhi.

**Not public:**
- architecture;
- parameter count;
- training data (sources, hours, languages mix);
- training compute.

---

## OpenAI API transcription models

| Model | Released | What is public | Source |
|---|---|---|---|
| gpt-4o-transcribe, gpt-4o-mini-transcribe | 2025-03-20 | See the list below the table | [O1] |
| gpt-4o-mini-transcribe-2025-12-15 | 2025-12-15 | About 90% fewer hallucinations than Whisper v2 (OpenAI claim) | [O2] |
| gpt-transcribe, gpt-live-transcribe | 2026-07-28 | Batch and realtime models; 57 languages (from OpenAI's launch video, per community summary) | [O3][O4][O5] |

What OpenAI said about gpt-4o-transcribe and gpt-4o-mini-transcribe [O1]:
- They are built on GPT-4o and GPT-4o-mini.
- OpenAI mentions "audio-centric" pretraining datasets, distillation, and heavy use of reinforcement learning.
- Price: $2.50 per 1M audio input tokens and $10 per 1M text output tokens. The mini model costs $1.25 and $5.

**Pricing and quality notes**
- The gpt-transcribe model page shows "$0.0045" [O3]. **The unit was not captured**; it is probably per minute, but this is not verified.
- A community post reports that gpt-live-transcribe has a 19.70% error rate across 22 Common Voice languages [O5]. This is third-party, not an OpenAI number.

**Deprecation**
- `whisper-1` and all `gpt-4o-*-transcribe` models are deprecated in the API, with **shutdown on 2027-02-26** [O6].
- OpenAI's migration guide points users to gpt-transcribe [O7].

**Not public for any of these API models:**
- architecture details beyond "built on GPT-4o";
- parameter counts;
- training data hours;
- compute.

The open-weights Whisper models are unaffected by the API deprecation.

---

## Meta MMS and Omnilingual ASR

### MMS (Massively Multilingual Speech), 2023

Sources: [M1].

- ASR for **1,107 languages**; language ID for **4,017**.
- Most of the labelled data comes from recordings of people reading religious texts, such as New Testament readings.
- Weights such as `facebook/mms-1b-all` are licensed **CC-BY-NC-4.0, so they cannot be used commercially** [M2].

### Omnilingual ASR, released 2025-11-10

Sources: [M3][M4][M5].

- Code and models: **Apache 2.0** [M4].
- Training corpus released as `facebook/omnilingual-asr-corpus`: **CC-BY-4.0**, 491 GB on HF [M6].
- Coverage: **1,600+ languages**.

**Encoder pretraining**
- wav2vec 2.0 self-supervised encoder, up to 7B parameters.
- Pretrained on 4.3M h: 3.84M h across 1,239 identified languages plus 460k h without a language label [M3].

**Model family**
- CTC and LLM-decoder variants at 300M, 1B, 3B and 7B parameters.
- v2 checkpoints were released in December 2025 [M4].

**Reported quality**
- The 7B LLM model reaches CER < 10 on 78% of the 1,570 languages evaluated [M3].

**Inconsistency in the paper's Table 3**
- The "AllASR" total is 120,710 h across 1,690 languages.
- Yet one row, "LTPP, internal & licensed", is listed as 150,100 h, which is larger than the total [M3].
- Lessons should not cite either number without this caveat.

**Results on current benchmarks.** See [leaderboard.md](leaderboard.md). On Hindi, omniasr-llm-7b-v2 scores 14.80 WER, against 8.78 for IndicConformer.

---

## AI4Bharat IndicConformer and Bodhan AI Indic-Transcribe-core

### IndicConformer-600M-multilingual

Sources: [A1][A2].

- Hybrid CTC + RNN-T Conformer, 600M parameters.
- Covers all **22 scheduled Indian languages**.
- Licence: **MIT** (HF card).
- Monolingual checkpoints for each of the 22 languages were also released (2024-09) [A2].

**Reported results**
- The card reports Hindi WER 13.2 on Vaani.
- The Open ASR Leaderboard's Hindi average is **8.78**, sixth overall [see leaderboard.md].

### Indic-Transcribe-core (bodhan-ai), released 2026-08-19

Sources: [A3].

From Bodhan AI together with AI4Bharat.

**Architecture**
- Uses the canary-1b-v2 architecture, but larger: 1.2B parameters in total.
- 32-layer encoder (811M) and 24-layer decoder (419M); 7,152-token vocabulary.

**Languages**
- 25 in total: the 22 scheduled languages, Indian English, Bhojpuri and Bhili.

**Licence**
- *Indic Open Model License v1.0*. This is a custom licence; check its terms before any commercial use.

**Reported "Voice of India" OIWER averages** (lower is better) [A3]:

| Model | OIWER |
|---|---|
| Indic-Transcribe-core | 8.7 |
| Sarvam Saaras V3 | 10.7 |
| Indic-Transcribe-flex | 11.3 |
| IndicConformer | 17.8 |
| Gemini 3 Pro | 21.1 |
| OmniASR LLM 7B | 44.5 |

- Hindi: Indic-Transcribe-core 3.5, Saaras V3 3.8.

**Role in Granary v2.** NVIDIA's Granary v2 pipeline uses Indic-Transcribe-core as the main pseudo-labeller for Indic languages, with IndicConformer as the fallback ([granary.md](granary.md#granary-v2-2026)).

**Related:** AI4Bharat also published Bhili ASR models built on NeMo in 2026: `bhili-asr-nemotron-600m` and `bhili-asr-canary-1.2b` [A4].

---

## Anthropic

**Anthropic has not published a speech-to-text model.** The evidence:

1. The official Claude models overview says "All current models support text and image input". It lists no audio input [AN1].
2. The Hugging Face organisation `Anthropic` has **0 models** [AN2].
3. Claude Code's `/voice` dictation is reported only by third-party sites, for example a launch around 2026-03-03 [AN3]. Anthropic does not say which speech engine powers it.

---

## Could not verify

- Whisper training compute: not published.
- Whisper English hours: only obtainable by subtraction, ≈438k h.
- Parakeet v2 tokenizer vocabulary size: not on the card.
- Wall-clock time and GPU-hours for any Parakeet or Canary model: not published; only step counts and GPU counts are.
- NeMo ASR Set size: 10k h on the Parakeet v3 card vs 227k h in arXiv 2509.14128, which use different scopes.
- Parakeet RNNT 1.1B Multilingual: 20 vs 25 languages.
- Whisper licence: MIT on GitHub vs apache-2.0 tags on several HF repos.
- Sarvam: architecture is confidential. Vistaar numbers for v4 are in charts only. The ₹3/min price is a blog claim.
- ElevenLabs: everything about the model itself is undisclosed.
- OpenAI gpt-transcribe: the unit of the "$0.0045" price; architecture and data.
- Omnilingual Table 3 hours: internally inconsistent.
- The speech engine behind Claude Code `/voice`.

## Sources

All accessed 2026-12-10.

- [W1] Radford et al., *Robust Speech Recognition via Large-Scale Weak Supervision*, arXiv 2212.04356 — https://arxiv.org/abs/2212.04356
- [W2] openai/whisper README and LICENSE — https://github.com/openai/whisper , https://raw.githubusercontent.com/openai/whisper/main/LICENSE
- [W3] openai/whisper-large-v3 model card and config — https://huggingface.co/openai/whisper-large-v3
- [W4] openai/whisper-large-v3-turbo model card and config — https://huggingface.co/openai/whisper-large-v3-turbo
- [P1] nvidia/parakeet-tdt-0.6b-v3 — https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3
- [P2] nvidia/parakeet-tdt-0.6b-v2 — https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2
- [P3] nvidia/parakeet-tdt-1.1b — https://huggingface.co/nvidia/parakeet-tdt-1.1b
- [P4] nvidia/parakeet-ctc-1.1b (same card text for the ctc/rnnt 0.6b and 1.1b family) — https://huggingface.co/nvidia/parakeet-ctc-1.1b
- [P5] Xu et al., *Efficient Sequence Transduction by Jointly Predicting Tokens and Durations* (TDT), arXiv 2304.06795 — https://arxiv.org/abs/2304.06795
- [P6] Rekesh et al., *Fast Conformer with Linearly Scalable Attention*, arXiv 2305.05084 — https://arxiv.org/abs/2305.05084
- [P7] *Canary-1B-v2 & Parakeet-TDT-0.6B-v3* technical report, arXiv 2509.14128 — https://arxiv.org/abs/2509.14128
- [P8] NeMo ASR docs — https://docs.nvidia.com/nemo-framework/user-guide/latest/nemotoolkit/asr/
- [P9] nvidia/parakeet-tdt_ctc-110m — https://hf.co/nvidia/parakeet-tdt_ctc-110m
- [P10] nvidia/parakeet-unified-en-0.6b — https://huggingface.co/nvidia/parakeet-unified-en-0.6b
- [N1] nvidia/nemotron-3.5-asr-streaming-0.6b — https://huggingface.co/nvidia/nemotron-3.5-asr-streaming-0.6b
- [N2] nvidia/NVIDIA-Nemotron-3.5-Transcribe-30B-A4B — https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Transcribe-30B-A4B
- [N3] nvidia/nemotron-labs-unified-asr-0.6b — https://huggingface.co/nvidia/nemotron-labs-unified-asr-0.6b
- [N4] Parakeet 1.1B RNNT Multilingual ASR NIM — https://build.nvidia.com/nvidia/parakeet-1_1b-rnnt-multilingual-asr
- [N5] NVIDIA Nemotron Speech FAQ (Hindi transcription) — https://perspectives.nvidia.com/nemotron-speech/task/faq/speech-recognition-models-hindi-transcription/
- [L1] OpenMDW-1.1 licence text and FAQ — https://github.com/OpenMDW/OpenMDW/blob/main/1.1/LICENSE.OpenMDW-1.1 , https://github.com/OpenMDW/OpenMDW/blob/main/1.1/FAQ-1.1.md
- [C1] nvidia/canary-1b-v2 — https://huggingface.co/nvidia/canary-1b-v2
- [C2] nvidia/canary-qwen-2.5b — https://huggingface.co/nvidia/canary-qwen-2.5b
- [S1] Sarvam, *Introducing Saaras v4* (2026-09-25) — https://www.sarvam.ai/blogs/introducing-saaras-v4
- [S2] Sarvam, Saaras v3 ASR blog (2026-02-11) — https://www.sarvam.ai/blogs/asr
- [S3] Sarvam docs, Saaras model page — https://docs.sarvam.ai/api/getting-started/models/saaras ; models index https://docs.sarvam.ai/api/getting-started/models
- [S4] Sarvam docs, Saarika model page — https://docs.sarvam.ai/api/getting-started/models/saarika
- [S5] Sarvam changelog 2025-05-01 — https://docs.sarvam.ai/changelog/2025/5/1
- [S6] Sarvam HF org model list — https://huggingface.co/api/models?author=sarvamai&limit=60
- [S7] Sarvam, *Sarvam Audio* (2026-02-03) — https://www.sarvam.ai/blogs/sarvam-audio
- [E1] ElevenLabs, *Meet Scribe* — https://elevenlabs.io/blog/meet-scribe
- [E2] ElevenLabs, *Introducing Scribe v2 Realtime* — https://elevenlabs.io/blog/introducing-scribe-v2-realtime
- [E3] ElevenLabs, *Introducing Scribe v2* — https://elevenlabs.io/blog/introducing-scribe-v2
- [E4] ElevenLabs, *Scribe v3* — https://elevenlabs.io/blog/scribe-v3
- [E5] ElevenLabs docs, speech-to-text capabilities — https://elevenlabs.io/docs/overview/capabilities/speech-to-text
- [O1] OpenAI, *Introducing our next-generation audio models* (2025-03-20) — https://openai.com/index/introducing-our-next-generation-audio-models/
- [O2] OpenAI, audio model updates — https://developers.openai.com/blog/updates-audio-models
- [O3] OpenAI model page, gpt-transcribe — https://developers.openai.com/api/docs/models/gpt-transcribe
- [O4] OpenAI API changelog — https://developers.openai.com/api/docs/changelog
- [O5] OpenAI community thread on gpt-transcribe / gpt-live-transcribe — https://community.openai.com/t/gpt-live-transcribe-and-gpt-transcribe-two-new-transcription-models-in-the-api/1388318
- [O6] OpenAI deprecations — https://developers.openai.com/api/docs/deprecations
- [O7] OpenAI cookbook, migrating from Whisper to gpt-transcribe — https://developers.openai.com/cookbook/examples/migrating_from_whisper_to_gpt_transcribe
- [M1] Pratap et al., *Scaling Speech Technology to 1,000+ Languages* (MMS), arXiv 2305.13516 — https://arxiv.org/abs/2305.13516
- [M2] facebook/mms-1b-all (licence tag) — https://huggingface.co/api/models/facebook/mms-1b-all
- [M3] *Omnilingual ASR*, arXiv 2511.09690 — https://arxiv.org/abs/2511.09690
- [M4] facebookresearch/omnilingual-asr README and LICENSE — https://github.com/facebookresearch/omnilingual-asr
- [M5] Meta AI blog, Omnilingual ASR — https://ai.meta.com/blog/omnilingual-asr-advancing-automatic-speech-recognition/
- [M6] facebook/omnilingual-asr-corpus — https://huggingface.co/datasets/facebook/omnilingual-asr-corpus
- [A1] ai4bharat/indic-conformer-600m-multilingual — https://huggingface.co/ai4bharat/indic-conformer-600m-multilingual
- [A2] AI4Bharat IndicConformerASR — https://github.com/AI4Bharat/IndicConformerASR
- [A3] bodhan-ai/indic-transcribe-core — https://huggingface.co/bodhan-ai/indic-transcribe-core
- [A4] AI4Bharat HF ASR models list — https://huggingface.co/api/models?author=ai4bharat&pipeline_tag=automatic-speech-recognition&sort=createdAt&direction=-1&limit=30
- [AN1] Claude models overview — https://platform.claude.com/docs/en/about-claude/models/overview
- [AN2] HF models by author Anthropic — https://huggingface.co/api/models?author=Anthropic&limit=50
- [AN3] Third-party report on Claude Code voice mode — https://www.the-ai-comparator.com/en/blog/claude-code-voice-mode-anthropic-stt-market
