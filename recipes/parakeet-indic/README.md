# Recipe: sfs-indic (Parakeet v3 + Indian languages)

`sfs-indic` teaches a strong existing model new languages. It starts from NVIDIA's `parakeet-tdt-0.6b-v3` (600M parameters, 25 European languages, **no Indian language**), extends its tokenizer with Indian-language pieces, and fine-tunes it on AI4Bharat's open Indian-language speech. Lessons m09-l03 and m09-l04 walk through it.

**Read this first: it may lose.** AI4Bharat's IndicConformer-600M (MIT) and NVIDIA's nemotron-3.5-asr-streaming-0.6b (OpenMDW) already transcribe Hindi; IndicConformer is the best open model on the Open ASR Leaderboard's Hindi tab at 8.78 WER (`docs/research/leaderboard.md`). The point of this recipe is to learn how languages are added to a model, not to beat them. `evaluate.py` scores all three on the same clips with the same normaliser, and the model card reports the result either way (TASKS.md, Decisions, 2026-12-10).

| File | What it does |
|---|---|
| `pyproject.toml` | Its own uv environment: NeMo 3.0.0 plus `sfs` from the repo root. NeMo never enters the root package |
| `prepare_data.py` | Streams IndicVoices, Shrutilipi, Kathbath and FLEURS from Hugging Face into 16 kHz FLAC and NeMo manifests |
| `extend_tokenizer.py` | Trains an Indic SentencePiece model and appends its pieces to Parakeet v3's tokenizer |
| `finetune.py`, `finetune.yaml` | The fine-tune: vocabulary swap with weight copy, two-stage freezing, European replay |
| `finetune_cpu_smoke.yaml` | Overlay that runs the whole path for 4 steps on a laptop CPU |
| `cpu_tdt_loss.py` | A CPU-capable copy of NeMo's reference TDT loss, used only by the smoke test |
| `evaluate.py` | WER per language on FLEURS test and IndicVoices valid, next to IndicConformer and nemotron |

Every command runs from the repo root.

```bash
uv sync --project recipes/parakeet-indic          # about 170 packages; a few minutes
```

## 1. Data

### What each dataset is, its licence, and how to get access

Facts from `docs/research/datasets.md` (checked 2026-12-10). None of this is legal advice.

| Dataset | Hours | Languages used here | Licence | Access step | Splits on HF |
|---|---|---|---|---|---|
| **IndicVoices** (`ai4bharat/IndicVoices`) | 11.2K transcribed, 23.7K total | all 11 | CC BY 4.0 (HF tag) | Gated. Log in to Hugging Face, open the dataset page and fill in the access form. **Read the form's terms**: they were not verified for the research file | train, valid |
| **Shrutilipi** (`ai4bharat/Shrutilipi`) | 6.4K (All India Radio news) | 10 (no Urdu) | CC BY 4.0 | Gated: accept the terms on the dataset page | train |
| **Kathbath** (`ai4bharat/Kathbath`) | 1,684 (read speech) | all 11 | **Conflict**: HF tag CC BY 4.0, card text CC0. Treat it as CC BY 4.0 | Gated: accept the terms on the dataset page | train, valid |
| **FLEURS** (`google/fleurs`) | ~12 per language | all 11, plus the 25 European languages for replay | CC BY 4.0 | Open | train, validation, test |

Then log in once, in the recipe's environment:

```bash
uv run --project recipes/parakeet-indic hf auth login     # paste a read token from huggingface.co/settings/tokens
```

Without it the gated sets fail with `Dataset 'ai4bharat/Kathbath' is a gated dataset on the Hub. You must be authenticated to access it.`

The 11 languages are the ones IndicVoices, Kathbath and FLEURS all cover: Hindi (hi), Bengali (bn), Gujarati (gu), Kannada (kn), Malayalam (ml), Marathi (mr), Odia (or), Punjabi (pa), Tamil (ta), Telugu (te) and Urdu (ur).

**IndicVoices has no public test split**, so its `valid` split is this recipe's held-out set. Nothing trains on it.

### Build the manifests

```bash
# all 11 languages, every source (run on a CPU pod with a big network volume; see section 5)
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py

# European replay and validation (FLEURS, 25 languages): about 12 h each for train
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py --datasets fleurs --langs eu --splits train validation test

# a small Hindi slice to try things
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/prepare_data.py --langs hi --max-utterances 200
```

Output: `data/processed/indic/manifests/<dataset>/<lang>_<split>.jsonl`, one JSON line per clip (`audio_filepath`, `duration`, `text`, `lang`), plus the combined `train_all.jsonl` files that `finetune.yaml` reads. Indian-language text is normalised by `sfs.text.normalize_text` after removing bracketed tags; European text keeps its punctuation, because Parakeet writes punctuated text and the replay data is there to keep that.

## 2. The tokenizer: merge, don't swap

Parakeet v3 has one SentencePiece BPE tokenizer of 8,192 pieces for its 25 languages. **It contains no Devanagari piece, and no piece in any other Indian or Arabic script** (counted by `extend_tokenizer.py`; byte fallback is off). A Hindi sentence therefore encodes as one `<unk>` per word. That is why Parakeet v3 writes Hindi in Latin letters (section 6).

There are three ways to give it Indian-language tokens. NeMo's documentation describes two of them (`docs/source/asr/fine_tuning.rst` and `configs.rst` in the NeMo repo, read 2026-12-10 via Context7):

| Option | How | What happens to the 25 European languages |
|---|---|---|
| **Swap** | Train an Indic tokenizer; `model.change_vocabulary(new_tokenizer_dir=..., new_tokenizer_type="bpe")`. The fine-tuning docs: "exclude the decoder/joint from initialization" | Lost. `change_vocabulary` "completely replaces the decoder": the prediction network and the joint start from random weights, and the new vocabulary has no European pieces |
| **Aggregate** | `new_tokenizer_type="agg"` with one tokenizer per language. Each gets its own id range, and every training clip must carry a `lang` that names one of them | Parakeet's single 8,192-piece tokenizer would become one entry, so all 25 European languages would share one made-up `lang` key. `change_vocabulary` still replaces the decoder, so the European rows would have to be copied back by hand anyway |
| **Merge** (this recipe) | Train an Indic SentencePiece model, append its new pieces to the *end* of Parakeet's model, then `change_vocabulary(..., "bpe")` and copy every old weight back | Kept. Ids 0–8191 and their merge order are unchanged, so European text tokenises exactly as before, and their trained rows go back where they were. No language tag is needed at inference |

`extend_tokenizer.py` does the merge at the SentencePiece protobuf level. The Indic model is trained with Parakeet's own normaliser (`nmt_nfkc`), and its pieces get scores below every original piece, so BPE never prefers a new merge over an old one.

`finetune.py` then does the surgery:

1. Save the decoder and joint weights.
2. `change_vocabulary(new_tokenizer_dir, "bpe")`.
3. Copy back the prediction network and the joint's hidden layers whole. Copy the old token rows, the blank row and the 5 TDT duration rows into their new positions in the embedding and in the joint's output layer.
4. Start each new token's output row as a copy of `<unk>`'s, two logits lower. `<unk>` is a token Parakeet learned never to emit, so the new rows never win at step 0. (The first version gave them zero weights and a constant bias. That beat every real token at some frames, and the surgery check below caught it.)
5. **Put the TDT loss back.** In NeMo 3.0.0, `EncDecRNNTBPEModel.change_vocabulary` rebuilds the loss as `RNNTLoss(num_classes=...)` with no loss name, which is plain RNN-T, while the model's `__init__` builds the TDT loss and subtracts the duration outputs (`rnnt_bpe_models.py` line 341 vs `rnnt_models.py` lines 83–95). A Parakeet fine-tune that changes its vocabulary without fixing this trains with the wrong loss.

`--check-surgery CLIP` transcribes a European clip before and after steps 2–5 and stops if the text changes.

```bash
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/extend_tokenizer.py \
    --manifests data/processed/indic/manifests/*/*_train.jsonl --indic-vocab 4096 --out runs/sfs-indic/tokenizer
```

4,096 new pieces for 11 languages in 10 scripts is a starting choice; `report.json` shows how many pieces per word Hindi takes before and after, so you can compare sizes.

## 3. Fine-tuning

```bash
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/finetune.py \
    --config recipes/parakeet-indic/finetune.yaml \
    --check-surgery data/processed/indic/audio/fleurs/en/test/00000000.flac
```

What `finetune.yaml` sets, and why. Values marked *choice* are this recipe's starting points, not tuned or published numbers.

| Setting | Value | Why |
|---|---|---|
| Stage A | First 2,000 steps: encoder frozen (weights and dropout/batch-norm) | Let the new Indic rows in the decoder and joint find their feet without the encoder drifting. *Choice* |
| Stage B | Everything trains; encoder at 3e-5, the rest at 1e-4 (`optim_param_groups`) | Adapt the encoder gently instead of overwriting what 660k hours taught it. *Choice* |
| Optimiser | AdamW, betas 0.9/0.98, weight decay 0.001, cosine to 1e-6, 1,000 warmup steps | Betas, weight decay, schedule and floor are Parakeet v3's own (its checkpoint config); warmup is a *choice* |
| Mix | 85% Indian-language data, 15% FLEURS in Parakeet's 25 languages | The replay limits forgetting: the model keeps seeing European speech. *Choice*; measure it with the European evaluation below |
| Within the Indic 85% | Sources weighted by hours (IndicVoices 11,200, Shrutilipi 6,400, Kathbath 1,684, FLEURS ~130), flattened with temperature 0.5 | Smaller sources are seen more often than their share of hours. Parakeet v3 used temperature 0.5 across languages (models.md) |
| Batch | 600 s of audio per GPU per step, bucketed by length | *Choice* for an A100 80GB; lower `train_ds.batch_duration` if you run out of memory |
| Length | 20,000 steps | See section 5 |
| Precision | bf16 | |
| Checkpoints | Every 1,000 steps, keep the 3 best by validation WER, resume automatically | NeMo's `exp_manager` |

## 4. Evaluation

```bash
# Indian languages: FLEURS test + IndicVoices valid, all four models
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/evaluate.py \
    --models sfs-indic=runs/sfs-indic/sfs-indic.nemo parakeet-v3 nemotron indicconformer \
    --suite indic --out runs/sfs-indic/eval

# forgetting: FLEURS test in the 25 European languages, before and after
uv run --project recipes/parakeet-indic python recipes/parakeet-indic/evaluate.py \
    --models sfs-indic=runs/sfs-indic/sfs-indic.nemo parakeet-v3 --suite european --out runs/sfs-indic/eval-eu
```

Every model's output and every reference go through the same `sfs.text.normalize_text` before corpus-level WER (`sfs.metrics.wer`, equal to jiwer). Each model is scored only on languages it supports: nemotron on Hindi (its only Indian language), IndicConformer on the Indian languages, Parakeet v3 on its 25. The script prints the published numbers from `leaderboard.md` underneath, labelled as context: they come from other test sets and normalisers.

| Published number (leaderboard.md) | Model | Value |
|---|---|---|
| Open ASR Leaderboard v1.18.2, Hindi average WER | IndicConformer-600M | 8.78 |
| same | nemotron-3.5-asr-streaming-0.6b | 14.18 |
| Model card, FLEURS Hindi WER, language given | nemotron-3.5-asr-streaming-0.6b | 8.13 (80 ms chunks) to 6.81 (1.12 s) |
| Model card, Vaani Hindi WER | IndicConformer-600M | 13.2 |
| Per-language IndicVoices WER | any open model | not collected |

IndicConformer is gated on Hugging Face: accept its terms before running it. Its adapter calls the model's remote code as `model(audio, lang, "rnnt")`; this call could not be checked here without access.

## 5. GPU-hours and cost

**All estimates.** Prices: RunPod A100 SXM 80GB at $1.39/h Community and $2.19/h Secure, read 2026-12-10 (`docs/research/compute.md`). Throughput: compute.md's **assumption** of 200–700 audio-hours per A100-hour for a 0.6B model. Nobody has timed this recipe on a GPU yet.

**compute.md's range for sfs-indic:**

```
low:  5,000 h × 5 epochs  =  25,000 audio-h ÷ 700 =  36 A100-h → × $1.39 = $50,    × $2.19 = $79
high: 19,300 h × 10 epochs = 193,000 audio-h ÷ 200 = 965 A100-h → × $1.39 = $1,341, × $2.19 = $2,113
```

**This config as written** (20,000 steps on one 8×A100 pod):

```
audio per step   = 600 s × 8 GPUs = 4,800 s = 1.33 h
audio processed  = 20,000 × 1.33 h = 26,667 audio-h       (≈ 1.4 passes over all 19,300 h)
A100-hours       = 26,667 ÷ 700 = 38    to   26,667 ÷ 200 = 133
Community        = 38 × $1.39 = $53     to   133 × $1.39 = $185
Secure           = 38 × $2.19 = $83     to   133 × $2.19 = $292
wall-clock       = 38 ÷ 8 = 4.8 h       to   133 ÷ 8 = 16.7 h
```

**A Hindi-only pilot** on one A100 (2,000 h of Hindi, 5 epochs):

```
2,000 × 5 = 10,000 audio-h ÷ 700 = 14 A100-h   to   ÷ 200 = 50 A100-h
Community: $20 to $70        Secure: $31 to $110
```

Hindi's share of IndicVoices and Shrutilipi was not collected (datasets.md). Measure it from the manifests before you size the pilot.

**Storage.** Uncompressed 16 kHz 16-bit audio is 32,000 bytes/s × 3,600 s = 115 MB per hour, and FLAC is smaller, so:

| Slice | Upper bound on disk | Network volume per month |
|---|---|---|
| Hindi pilot, 2,000 h | ≤ 230 GB | 250 GB × $0.07 = $17.50 |
| All 19,300 h | ≤ 2.2 TB | 2,200 GB × $0.05 = $110 |

`prepare_data.py` streams rows, so the HF Parquet files (IndicVoices alone is 3.31 TB on HF) are never stored.

Also budget the evaluation runs, and two or three times the GPU figure for restarts on a first attempt.

## 6. Checked on a laptop

Run on 2026-12-10 on an Apple M4 with 16 GB of RAM, CPU only, in this folder's uv environment (NeMo 3.0.0, PyTorch 2.15.0, transformers 5.27.0, lhotse 2.0.1, Python 3.11.14).

| Step | Result | Time |
|---|---|---|
| 1. `uv sync --project recipes/parakeet-indic` | **Ran.** NeMo 3.0.0 and its ~170 dependencies install on macOS arm64 | ~14 min (most of it waiting on a uv cache lock shared with other jobs) |
| 2. Load Parakeet v3, transcribe one FLEURS clip | **Ran.** 627,008,134 parameters | load 30–106 s, 12.5 s for a 10.56 s clip |
| 3. `extend_tokenizer.py` on 12 Hindi FLEURS train transcripts | **Ran.** 256-piece Indic model, 248 new pieces, 8,192 → 8,440, base ids unchanged | 29 s |
| 4. `finetune.py` with `finetune_cpu_smoke.yaml`, 4 steps of 2 clips | **Ran**, with one substitution explained below | 1,087 s total, 5.07 GB peak memory |
| 5. `evaluate.py` on 3 English + 3 Hindi FLEURS test clips | **Ran** for Parakeet v3 and the 4-step model. nemotron and IndicConformer were not run (time on this laptop; IndicConformer is gated) | a few minutes |

**The one transcription (step 2)**, FLEURS English test clip 0 (10.56 s):

```
reference:  However, due to the slow communication channels, styles in the west could lag behind by 25 to 30 year.
Parakeet:   However, due to the slow communication channels, styles in the west could lag behind by 25-30 years.
```

The same model on a FLEURS Hindi clip, which it was never trained on, writes the sounds in Latin letters, because its tokenizer has no Devanagari:

```
reference:  कुछ अणुओं में अस्थिर केंद्रक होता है जिसका मतलब यह है कि उनमें थोड़े या बिना किसी झटके से टूटने की प्रवृत्ति होती है
Parakeet:   Kochi Aruumi Astra Kendra Ghotaya Jiskha Matla, Yahaaki Uma Binakesi ġesed Tutniki Brabatihu tihe.
```

**Tokenizer (step 3).** The Hindi sentence above takes 14 pieces with 7 `<unk>` in Parakeet's tokenizer, and 20 pieces with 0 `<unk>` after the merge (2.86 pieces per word). "the quick brown fox jumps over the lazy dog" gets the same 15 ids before and after.

**Fine-tune (step 4).**

- Surgery check: the English clip transcribes identically before and after the vocabulary swap.
- Training: 3 steps with the encoder frozen, then 1 with it unfrozen. Train loss 8.75, 12.52, 12.51, 12.71, with the learning rate warming up to 1e-4 over that span. Step times 38, 122, 26 and 121 s.
- Validation: on 2 Hindi clips, `val_wer` 1.00.
- Output: `runs/sfs-indic-cpu/sfs-indic.nemo` (2.5 GB) saved.

Four steps on two clips teach nothing. The point is that every piece connects: the merged tokenizer, the surgery, the restored TDT loss, the lhotse mix of Indic and European groups, freezing then unfreezing with two learning rates, validation, checkpointing and `.nemo` export.

**The substitution.** NeMo's TDT loss cannot run on a CPU. The `tdt` loss (numba) raises "TDT is not yet implemented for non CUDA computation". The pure-PyTorch `tdt_pytorch` loss allocates its lattice with `.cuda()` and fails with "Torch not compiled with CUDA enabled". It also fills that lattice one element at a time, and a first attempt with a device-fixed copy was still on step 1 after 13 minutes. So the smoke config sets `loss_name: tdt_pytorch`, and on a machine without CUDA `finetune.py` swaps in `cpu_tdt_loss.py`. That file computes the same TDT forward recursion one frame at a time, vectorised over the batch and label positions. `python cpu_tdt_loss.py` compares it with NeMo's reference on random inputs: loss 21.5671224 for both (reference 21.5671223872, ours 21.5671224908), largest gradient difference 2e-7. The GPU recipe uses NeMo's CUDA kernel and never loads this file. Mixed precision, multi-GPU DDP and bucketing were not exercised on CPU.

**Evaluation (step 5).** These numbers come from 3 clips each and only show that the script works:

| Test set | n | Parakeet v3 WER | 4-step CPU model WER |
|---|---:|---:|---:|
| FLEURS en test | 3 | 4.11 | 5.48 |
| FLEURS hi test | 3 | not supported | 100.00 |

The 4-step model still writes Hindi in Latin letters ("Kochi Arughumi Ażer Kendra Ghotail…"). Real Hindi output needs the real run.
