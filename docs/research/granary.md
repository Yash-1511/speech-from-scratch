# Granary: how NVIDIA built an open pseudo-labelled speech corpus

All facts were checked on **2026-12-10**. Bracketed tags such as [G1] point to the Sources list at the end.

There are two releases:

- **Granary v1** (2025): 25 European languages. It was built mostly from YouTube and parliament audio, transcribed with Whisper.
- **Granary v2** (2026): 48 languages, including 12 Indian languages. It uses a much larger pipeline that picks a different labelling model for each group of languages.

Both releases publish **labels and manifests only**. You download the audio yourself from each original distributor.

---

## Granary v1 (2025)

Sources: the paper *Granary: Speech Recognition and Translation Dataset in 25 European Languages* (arXiv 2505.13404) [G1], the HF dataset card `nvidia/Granary` [G2], and the processing configs in NeMo-speech-data-processor [G3].

### Languages

There are 25 languages: 23 EU official languages plus Ukrainian and Russian [G1][G2]. These are bg, cs, da, de, el, en, es, et, fi, fr, hr, hu, it, lt, lv, mt, nl, pl, pt, ro, ru, sk, sl, sv, uk. It is the same set as Parakeet v3.

### Source corpora and hours

| Source | Hours before filtering | Hours after filtering | Kept | Audio licence |
|---|---|---|---|---|
| YODAS (YouTube, Creative-Commons videos) | 363,549 | 192,172 | 52.86% | CC-BY-3.0 |
| YouTube-Commons (YTC) | 255,334 | 122,475 | 47.9% | CC-BY-4.0 (per YTC) |
| MOSEL (VoxPopuli + LibriLight, re-labelled) | 440,713 | 328,591 | 74.56% | CC-BY-4.0 labels |
| **Total** | **1,059,596** | **643,238** | **60.7%** | |

Source: [G1] Table 1.

**Discrepancies to flag:**

- The paper's prose gives the ASR total as **638,144 h**, while Table 1 gives **643,238 h** [G1]. Cite the table and mention the other number.
- The HF card splits MOSEL differently: VoxPopuli 206,116 h and LibriLight ~23,500 h [G2].

**Other totals** [G1]:

- Speech translation (X→English): **351,048 h**.
- English is the largest language at about 275k h of ASR data.
- Ukrainian is the smallest at 932.67 h of ASR data and 608.80 h of X→En data.

### Pipeline, step by step

All steps run in NeMo-speech-data-processor (SDP) [G1][G3].

1. **Normalise the audio.** Convert everything to 16 kHz mono and cap segments at 40 s.
2. **Segment.**
   - YODAS and YTC were segmented with Whisper timestamps.
   - LibriLight was segmented with timestamps from Parakeet `tdt_ctc-110m`.
   - About 60k h of English LibriLight was already clean enough to skip the second transcription pass.
3. **Transcribe in two passes** with FasterWhisper large-v3 (beam size 5, batch 16).
   - Silero VAD removes non-speech, padding each speech region by 400 ms.
   - Pass 1 detects the language.
   - Pass 2 transcribes with that language fixed.
4. **Verify the language.**
   - Drop samples whose predicted language disagrees with the expected one, and drop samples that mix languages.
   - For VoxPopuli, drop samples with language-ID probability below 0.8.
5. **Filter out hallucinations and bad text.**
   - *Hallucination flags:* repeated n-grams, abnormally long words, and per-language lists of phrases Whisper is known to hallucinate. Examples are "Sous-titrage Société Radio-Canada" and "Thank you very much".
   - *Character-rate filter:* drop segments whose characters per second are implausibly high or low.
   - *Character-set filter:* keep only text written in a whitelisted superset of more than 300 valid characters.
6. **Restore punctuation and capitalisation** with Qwen2.5-7B-Instruct.
   - If the restored text differs from the original by more than 5% character error rate, keep the original. This guards against the LLM rewriting words.
7. **Translate (speech-translation labels).**
   - EuroLLM-9B translates the transcripts to English, using greedy decoding with vLLM.
   - It was chosen over ALMA-13B-R, Qwen2.5-7B, EuroLLM-1.7B and Riva Megatron.
8. **Filter the translations** in NeMo-Curator:
   - Moses length-ratio check;
   - character-histogram filter;
   - FastText language ID;
   - quality estimation with `cometoid-wmt23` via PyMarian.

   Filtering MOSEL took **47 minutes on 8 nodes × 8 A100s** [G1].

### Does the filtered data train as well as more data?

The paper trained FastConformer-L models (120M parameters) for 80k steps. Each batch held about 10 h of audio, on 64 A100 80GB GPUs [G1].

| Comparison | Granary | MOSEL (unfiltered Whisper labels) |
|---|---|---|
| English training hours | 14k h | 23.5k h |
| HF Open ASR average WER | 12.57 | 12.68 |
| FLEURS WER (with punctuation and capitals) | 19.63 | 21.72 |

So about 40% less audio gave equal or better WER. They also compared Croatian, with 2,100 h of Granary against 2,700 h of MOSEL [G1].

### Licences

- **YODAS-derived data** (`espnet/yodas-granary`): CC-BY-3.0 [G2][D-yodas].
- **MOSEL labels:** CC-BY-4.0 [G2].
- **Audio:** each source's own licence applies. VoxPopuli is CC0 and LibriLight is public domain via LibriVox. See [datasets.md](datasets.md).

### Who used it

- Parakeet-tdt-0.6b-v3 used about 660k h of Granary pseudo-labels.
- Canary-1b-v2 used Granary plus synthetic translation data.
- Parakeet-tdt-0.6b-v2 used about 110k h of Granary English.

See [models.md](models.md#nvidia-parakeet).

---

## Granary v2 (2026)

Sources: the HF dataset card `nvidia/Granary-v2` [G4] (created 2026-10-28, updated November 2026), the technical report [G5], and the NeMo-Curator Granary-v2 tutorial [G6].

### Size

**Public release (manifests only):**

| Item | Value | Source |
|---|---|---|
| Languages | 48 | [G4] |
| ASR labels | **419,974 h** from 16 corpora | [G4] |
| High-quality subset | 154,961 h | [G4] |
| X→English translation | 89,353 h | [G4] |
| English→X translation | 39,317 h, into 31 target languages | [G4] |
| Licence | **OpenMDW-1.1**; the People's Speech subset is CC BY-SA 4.0 | [G4] |

**Discrepancy:** the technical report gives **463,062 h** for the public subset [G5], but the card says 419,974 h. The card was cleaned up in November 2026 and the difference is 43,088 h. Use the card number and mention the report number.

**Full processed collection** (NVIDIA-internal, described in the report) [G5]:

- 843,579 h in total, about 213.4M utterances.
- 317,724 h are high-quality.
- 142,778 h of X→English and 55,772 h of English→X translation.
- It includes YODAS2 (222,914 h), YTC (122,259 h) and ReazonSpeech (35,344 h). **All three are excluded from the public release.**

### Indian languages in Granary v2

The 48 languages include 12 Indian ones: **as, bn, gu, hi, kn, ml, mr, or, pa, ta, te, ur** [G4].

The public manifests contain Indian-language audio from only **FLEURS and Common Voice 26 (MCV26)**. I added up the hours per language from the manifests on 2026-12-10:

| Lang | FLEURS h | MCV26 h |
|---|---|---|
| hi | 6.5 | 5.8 |
| bn | 10.5 | 34.2 |
| mr | 11.6 | 3.2 |
| ta | 8.4 | — |
| te | 7.5 | 0.1 |
| kn | 7.8 | — |
| ml | 7.5 | 1.3 |
| gu | 8.8 | — |
| pa | 5.1 | 1.2 |
| or | 2.7 | 2.7 |
| as | 9.2 | 1.5 |
| ur | 1.6 | 2.4 |

Hindi totals 12.3 h, of which 8.0 h is high-quality. **No Indian language has more than about 45 h.**

The per-language Indic hours the report gives for the full internal collection are also small, roughly 6–45 h per language. The report's figure for this is hard to read, so treat those values as approximate.

**Consequence for the course:** Granary v2 teaches the pipeline, but you cannot build an Indian-language training set from it. Indian-language training data has to come from AI4Bharat corpora (see [datasets.md](datasets.md)).

### Public source corpora (hours)

Sources: [G4].

| Corpus | Hours |
|---|---|
| VoxPopuli (MOSEL) | 338,011 |
| LibriLight | 49,283 |
| People's Speech (government subset) | 8,593 |
| MLS | 7,773 |
| FalAR | 4,703 |
| MCV26 (Common Voice 26) | 3,834 |
| NSC (National Speech Corpus, Singapore) | 2,723 |
| VoxPopuli (improved labels) | 1,270 |
| Golos | 1,111 |
| Europarl | 1,020 |
| LibriSpeech-PC | 953 |
| FLEURS | 391 |
| Dusha | 147 |
| VCTK | 82 |
| AMI | 69 |
| Speech Commands | 12 |

### Pipeline, step by step

Sources: [G5][G6].

**1. Metadata stage (audio analysis)**

- Diarisation with **Nemotron-3-Diarization**: up to 8 speakers, output as RTTM.
- Voice activity detection with **Silero VAD**, producing segments of 0.5–40 s.
- Sound-event tagging with **PANNs CNN14**.
- Spoken language ID with the **SpeechBrain VoxLingua107 ECAPA** model.
- The output is Opus-encoded clips.
- Throughput: about **23 audio-hours per GPU-hour**.

**2. ASR pseudo-labelling, routed by language group.** Each language group gets a primary model and a recovery model. The recovery model is tried when the primary output fails the checks.

| Group | Primary model | Recovery model | Languages in group |
|---|---|---|---|
| A | Qwen3-Omni | Qwen3-ASR | 15 |
| B | Qwen3-ASR | Whisper | 3 |
| C | Parakeet v3 | Whisper | 8 |
| D | Whisper | Parakeet v3 | 9 |
| E | Hebrew-tuned Whisper | Whisper | 1 |
| F (Indic, excluding Hindi) | bodhan-ai/Indic-Transcribe-core | AI4Bharat IndicConformer | 11 |
| G (Hindi) | Indic-Transcribe-core | internal Hindi Parakeet | 1 |

- **Human-label mode.** Some corpora already have human transcripts. For those, Qwen3-Omni listens to the audio and corrects the existing transcript instead of transcribing from scratch.
- **Selecting between hypotheses.**
  - Each hypothesis goes through hallucination checks.
  - The "agreement exception" applies when both the primary and the recovery output trip a rule: if the two outputs agree exactly, the primary is kept anyway.

**3. Text enrichment, using LLMs**

- Gemma-4-31B-it-FP8 handles the Indic languages; Qwen3.6-27B-FP8 handles the rest.
- The stages run in this order:
  1. entity recovery;
  2. punctuation and capitalisation;
  3. text normalisation, producing a spoken-form field (`tn_raw`);
  4. language ID on the transcript;
  5. inverse text normalisation, producing a written-form field (`itn_raw`);
  6. disfluency removal (`itn_clean`);
  7. code-switching annotation;
  8. captioning;
  9. speech question-answer generation.

**4. Quality filter**

- *Character rate:* 4–30 characters per second. The lower bound is relaxed to 1.5 for zh, ja, ko and yue, and to 2.0 for Dusha and Golos.
- *Start-of-text hallucination phrases:* drop transcripts that begin with known hallucinated phrases.
- *ASCII digits in `tn_raw`:* drop them, because the spoken form should contain no numerals.
- *Agreement rules:* CER ≤ 0.05 between hypotheses for languages scored by character. WER ≤ 0.01 when inverse text normalisation left the text unchanged.

**5. Context labels.** Qwen3.6-27B writes short descriptions of each clip's context.

**6. Translation.** Qwen3.5-122B-A10B-FP8 translates. Each translation is scored with Cometoid22-WMT23 quality estimation.

**Throughput reported** [G5]. A node is 8 × A100 80GB.

| Stage | Throughput |
|---|---|
| ASR | ~281 audio-hours per node-hour |
| Text enrichment | 15–25 audio-hours per node-hour |
| Quality filter (CPU) | ~10,400 audio-hours per CPU-node-hour |

**Unknown:** the report does not say how many GPUs make up a "node" in this context. [compute.md](compute.md) uses that throughput only with an explicit assumption.

### Does "high-quality" beat "all"?

Sources: [G5].

NVIDIA trained an English Transformer-TDT model with a 600M encoder. Training ran for 300k steps in BF16 with AdamW, at a peak learning rate of 5e-4 with cosine decay and 15k warmup steps. They trained it twice:

| Training data | Hours | Mean WER over 9 benchmarks |
|---|---|---|
| All data | 347,179 h | 4.91 |
| High-quality only | 162,846 h (46.91%) | **4.67** |

Training on less than half the data, chosen by the filters, gave lower WER. The same lesson appears in the v1 results above.

### Downstream model

Granary v2 is among the training sources of **NVIDIA-Nemotron-3.5-Transcribe-30B-A4B**. The report gives a FLEURS mean WER/CER of 9.29 over 37 languages for that model [G5]. See [models.md](models.md#nvidia-nemotron-speech-models-2026).

---

## What the data lessons can take from this

These points restate the sources above; they add no new claims.

- Pseudo-labelling means running an existing ASR model over unlabelled audio and keeping its output as training labels. Most of the work is in deciding which outputs to throw away:
  - v1 kept 60.7% of the audio;
  - v2's high-quality subset is about 37% of the public labels (154,961 / 419,974).
- The filters are simple rules that the course can reimplement:
  - characters per second;
  - allowed character set;
  - repeated n-grams;
  - known hallucination phrases;
  - agreement between two models.
- Language ID is checked twice, once on the audio and once on the text.
- An LLM restores punctuation, but it is only allowed a small edit distance from the original (v1: 5% CER).

## Could not verify

- The v1 ASR total: 638,144 h in the prose vs 643,238 h in Table 1.
- The v2 public total: 419,974 h on the card vs 463,062 h in the report.
- The v2 per-language Indic hours for the full internal collection (the report's figure is hard to read).
- How many GPUs make up a "node" in the v2 throughput figures.

## Sources

All accessed 2026-12-10.

- [G1] Koluguri et al., *Granary: Speech Recognition and Translation Dataset in 25 European Languages*, arXiv 2505.13404 — https://arxiv.org/abs/2505.13404
- [G2] nvidia/Granary dataset card — https://huggingface.co/datasets/nvidia/Granary ; download guide https://huggingface.co/datasets/nvidia/Granary/blob/main/Data_Downloading.md
- [G3] NeMo-speech-data-processor Granary configs — https://github.com/NVIDIA/NeMo-speech-data-processor/tree/main/dataset_configs/multilingual/granary
- [G4] nvidia/Granary-v2 dataset card and manifests — https://huggingface.co/datasets/nvidia/Granary-v2
- [G5] *Granary v2* technical report (NVIDIA) — https://research.nvidia.com/labs/nemotron/files/granary-v2.pdf
- [G6] NeMo-Curator Granary v2 tutorial — https://github.com/NVIDIA-NeMo/Curator/tree/main/tutorials/audio/granary_v2
- [D-yodas] espnet/yodas-granary — https://huggingface.co/datasets/espnet/yodas-granary
- NVIDIA NeMo blog, *Granary data for fine-tuning* — https://nvidia-nemo.github.io/blog/2025/08/13/granary-data-for-fine-tune/
- Silero VAD — https://github.com/snakers4/silero-vad
- FasterWhisper — https://github.com/SYSTRAN/faster-whisper
