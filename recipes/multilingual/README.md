# sfs-multilingual: the flagship plan

`sfs-multilingual` is a FastConformer-TDT speech recogniser trained from scratch on open data in 36 languages: Parakeet v3's 25 European languages plus 11 Indian languages. It is the course's sponsor-funded release, and lesson m09-l05 walks through this plan.

**This is a plan, not a run.** No GPU has been rented and no number below has been measured. Every hour count comes from `docs/research/datasets.md` or `docs/research/granary.md`. Every price comes from `docs/research/compute.md` (RunPod, read 2026-12-10). Every throughput figure is compute.md's labelled assumption. Where this file does its own arithmetic, it shows it.

| File | What it is |
|---|---|
| `README.md` | This plan: data, model, budget, milestones, licences, sponsor tiers |
| `fastconformer_tdt_600m.yaml` | The model config for the flagship run (NeMo) |
| `fastconformer_tdt_rehearsal.yaml` | Overlay for milestone 1: the same model on a 5,000 h subset for about 940 steps |
| `check_configs.py` | Builds both configs on a laptop CPU, runs a forward pass, counts parameters, and checks `data_mix.csv` |
| `data_mix.csv` | The data mix table below, one row per source, for scripts |

## 1. Why train from scratch when sfs-indic fine-tunes?

`sfs-indic` teaches how to add languages to a strong model. `sfs-multilingual` teaches the other half: how the labs build that strong model in the first place, from data selection to the last checkpoint. It also gives the course a model whose every training hour is listed in its model card, with the licence of each one.

## 2. Data mix

### Languages

- **European (25):** bg, hr, cs, da, nl, en, et, fi, fr, de, el, hu, it, lv, lt, mt, pl, pt, ro, sk, sl, es, sv, ru, uk. This is Parakeet v3's set and Granary v1's set (models.md, granary.md).
- **Indian (11):** hi, bn, gu, kn, ml, mr, or, pa, ta, te, ur. These are the languages that IndicVoices, Kathbath and FLEURS all cover (Shrutilipi has 10 of them, without Urdu).

### The table (plan B: about 100,000 hours)

"Available" is what the source has. "Used" is what this plan takes. The plan sizes itself to compute.md's budget (b), which assumes a 100,000-hour mix.

| # | Languages | Source | Available (h) | Used (h) | Licence | Access |
|---|---|---|---:|---:|---|---|
| 1 | en | LibriSpeech train 960 [D1] | 960 | 960 | CC BY 4.0 | Open download (OpenSLR) |
| 2 | en | MLS English [D4] | ~44,500 | 10,000 | CC BY 4.0 | Open download (OpenSLR); 651 GB as Opus |
| 3 | en | Granary v2: LibriLight labels [G4] | 49,283 | 9,000 | Labels OpenMDW-1.1; audio public domain (LibriVox) | Manifests on HF; audio from LibriLight |
| 4 | 25 European | Granary v2: VoxPopuli (MOSEL) labels [G4] | 338,011 | 45,000 | Labels OpenMDW-1.1; audio CC0 | Manifests on HF; audio from VoxPopuli |
| 5 | de, nl, fr, es, it, pt, pl | MLS, non-English [D4] | ~6,000 | 6,000 | CC BY 4.0 | Open download |
| 6 | 16 European | VoxPopuli transcribed [D5] | 1,800 | 1,800 | CC0 | Open download |
| 7 | all 36 where present | Common Voice 27.0, validated [D2] | 29,295 (all 295 locales) | 5,000 | CC0 | Mozilla Data Collective account |
| 8 | 11 Indian | IndicVoices [D12] | 11,200 transcribed | 11,200 | CC BY 4.0 (HF tag) | HF gated; read the access-form terms |
| 9 | 10 Indian | Shrutilipi [D16] | 6,400 | 6,400 | CC BY 4.0 | HF gated (accept terms) |
| 10 | 11 Indian | Kathbath [D14] | 1,684 | 1,684 | CC BY 4.0 or CC0 (sources conflict) | HF gated (accept terms) |
| 11 | all 36 | FLEURS train [D3] | ~12 per language | ~430 | CC BY 4.0 | Open (HF) |
| | | **Total** | | **97,474** | | |

Total arithmetic: 960 + 10,000 + 9,000 + 45,000 + 6,000 + 1,800 + 5,000 + 11,200 + 6,400 + 1,684 + 430 = 97,474 h. FLEURS: 36 languages × ~12 h ≈ 430 h. IndicVoices "Available" counts the 11 plan languages' share of its 11.2K transcribed hours only if all of it is in those languages; the per-language split was not collected (datasets.md), so the 11,200 h row is an upper bound. Measure it from the manifests in milestone 0.

**Balance.** English is 960 + 10,000 + 9,000 = 19,960 h plus its share of rows 4, 7 and 11, so at least 20% of the mix (19,960 / 97,474). Parakeet v3's mixture was about 40% English (models.md). Indian languages are 11,200 + 6,400 + 1,684 = 19,284 h before their FLEURS and Common Voice shares, about 20%. Sampling uses temperature 0.5 over languages, as Parakeet v3 did (models.md), so small languages are seen more often than their share of hours.

**Overlaps to remove in milestone 0.**
- Rows 4 and 6 both come from VoxPopuli sessions. Drop any row-6 clip whose audio overlaps a row-4 segment.
- Rows 1 and 3 both come from LibriVox recordings. Drop LibriLight segments of books that are in LibriSpeech.
- FLEURS sentences are n-way parallel across languages. Check that no FLEURS test sentence id appears in any training manifest, in any language.

**Left out, and why.**
- **YODAS** (CC BY 3.0, 34.9 TB for v1.1): the storage alone would rival the GPU bill. It comes back in plan A.
- **YouTube-Commons**: the dataset is transcripts only; the audio would have to be fetched from YouTube.
- **People's Speech** in Granary v2 (8,593 h): CC BY-SA 4.0. Share-alike would raise the question of whether the model must be released under the same licence. Leaving it out keeps the answer simple.
- **GigaSpeech**: the terms behind its access form were not verified (datasets.md).
- **Granary v2's Indian-language manifests**: they hold only FLEURS and Common Voice audio, 6–45 h per language (granary.md), which rows 7 and 11 already cover.

### Plan A: Parakeet's step count (about 400,000 hours)

Plan A matches NVIDIA's Parakeet v3 run in GPU-steps (compute.md budget (a)). It adds two sources to plan B:

| Source | Available (h) | Added (h) | Licence |
|---|---:|---:|---|
| Granary v1: YODAS labels [G1] | 192,172 | 150,000 | CC BY 3.0 (labels and audio) |
| More Granary v2 VoxPopuli (row 4) | 338,011 | +150,000 (to 195,000) | OpenMDW-1.1 labels; CC0 audio |

97,474 + 150,000 + 150,000 ≈ 397,000 h.

### Storage

These are estimates scaled from the sizes in datasets.md, not measured.

| Data | Basis | Estimate |
|---|---|---|
| VoxPopuli, 45,000 h | VoxPopuli README: 10k h = 170 GB, so 45 × 17 GB | ~765 GB |
| MLS English, 10,000 h as Opus | 651 GB for ~44,500 h, so 651 × 10,000 / 44,500 | ~146 GB |
| IndicVoices + Shrutilipi + Kathbath | HF usedStorage 3.31 TB + 271 GB + 174 GB (overstates) | up to ~3.76 TB |
| Everything else | LibriSpeech 60 GB, MLS other, CV, FLEURS | ~0.2 TB |
| **Plan B total** | | **~2–5 TB** |

At $0.05/GB/month over 1 TB (compute.md), 5 TB is 5,000 × $0.05 = **$250 a month**; 2 TB is **$100 a month**. Re-encoding everything to 16 kHz mono FLAC once, on a CPU pod, is likely to bring the IndicVoices figure well down, because the HF repo includes every file and revision.

## 3. Model

`fastconformer_tdt_600m.yaml` is the flagship config. It copies the architecture of `nvidia/parakeet-tdt-0.6b-v3`, read from that checkpoint's own config, and changes only the tokenizer and the data:

| Part | Setting | Why |
|---|---|---|
| Encoder | FastConformer, 24 layers, d_model 1024, 8 heads, 8× depthwise-striding subsampling | Parakeet v3's encoder; FastConformer is 2.8× faster than Conformer (models.md) |
| Decoder | TDT, durations 0–4, prediction network 640 units | TDT skips frames: up to 2.82× faster inference than plain RNN-T (models.md) |
| Tokenizer | One SentencePiece BPE model, 16,384 pieces, trained on all 36 languages | Parakeet v3 fits 25 languages in 8,192 (models.md); 11 more languages in 10 more scripts need more room. canary-1b-v2 uses 16,384 for its 25 |
| Features | 128 mel bins, 25 ms window, 10 ms hop | Parakeet v3's preprocessor |
| Parameters | 637,502,086 at 16,384 pieces | Counted by building the config on CPU (see "Checked on a laptop" below) |

`fastconformer_tdt_rehearsal.yaml` keeps the full model and shortens the run (5,000 h, about 940 steps), because milestone 1's job is to measure the real throughput of *this* model.

## 4. Compute and cost

Prices: RunPod A100 SXM 80GB, $1.39/h Community, $2.19/h Secure (compute.md, read 2026-12-10). Throughput: 200–700 audio-hours per A100-hour, compute.md's **assumption** for a 0.6B model, below its ~2,100 ceiling.

**Plan B (100,000 h, 10 epochs)**, compute.md budget (b):

```
audio-hours processed = 100,000 × 10 = 1,000,000
A100-hours            = 1,000,000 ÷ 700 = 1,429   to   1,000,000 ÷ 200 = 5,000
Community             = 1,429 × 1.39 = $1,986    to   5,000 × 1.39 = $6,950
Secure                = 1,429 × 2.19 = $3,130    to   5,000 × 2.19 = $10,950
```

**Plan A (Parakeet's step count)**, compute.md budget (a): 128 A100 × 150,000 steps at an assumed 1–3 s per step = 5,333–16,000 A100-hours, so **$7.4k–$22.2k** Community or **$11.7k–$35.0k** Secure. Parakeet v3 also started from a pretrained CTC checkpoint, so a true from-scratch run is likely to cost more.

**The whole budget for plan B**, adding the items around the main run:

| Item | Arithmetic | Low | High |
|---|---|---:|---:|
| Main run | above | $1,986 | $10,950 |
| Milestone 1 rehearsal: 0.6B on 5,000 h × 2 epochs | 10,000 audio-h ÷ 700 to ÷ 200 = 14–50 A100-h, × $1.39 to × $2.19 | $20 | $110 |
| Restarts and failed runs | 20% of the main run | $397 | $2,190 |
| Evaluation of checkpoints | 36 FLEURS test sets plus IndicVoices valid, about 20 checkpoints. Inference is far cheaper than training, so this is a flat allowance (**assumption**) | $50 | $200 |
| Storage | $100–$250 a month × 2–3 months | $200 | $750 |
| **Total (estimate)** | | **~$2,650** | **~$14,200** |

The low end assumes the fast throughput, Community Cloud and the low storage figure; the high end assumes the slow throughput, Secure Cloud and the high storage figure. The case in between, slow throughput on Community Cloud, is 6,950 + 70 + 1,390 + 200 + 750 = **~$9,360**.

Totals: 1,986 + 20 + 397 + 50 + 200 = 2,653; 10,950 + 110 + 2,190 + 200 + 750 = 14,200. Multi-node runs on RunPod are priced separately and were not verified (compute.md), so this plan assumes single-node pods of up to 8 GPUs, which also caps the run at 8 GPUs.

**Wall-clock.** At 8 GPUs per pod, 1,429–5,000 A100-hours is 179–625 hours, about **1 to 4 weeks** of continuous training.

## 5. Milestones and checkpoints

Each milestone ends with a written check. The run moves on only if it passes.

| # | Milestone | Done when | Spend so far (est.) |
|---|---|---|---|
| M0 | Data | Every manifest built on a CPU pod; overlaps removed (section 2); per-language hours measured and written into `data_mix.csv`; character-rate and character-set filters applied (the Granary rules in granary.md); FLEURS test sentences confirmed absent from training | storage only, ~$100–$250 |
| M1 | Rehearsal | 0.6B model on a 5,000 h, all-language subset for 2 epochs. Loss falls steadily, FLEURS dev WER falls in every language, no language is stuck at 100%. **Measures real throughput**, which replaces compute.md's assumption in this file | +$20–$110 |
| M2 | Re-plan | Recompute section 4 with the measured throughput. If the main run would exceed the sponsor budget, cut epochs or hours here, before the money is spent | — |
| M3 | Main run, first 10% | Checkpoint and FLEURS dev WER per language every 5% of steps. Stop and fix if any language's WER rises for two checkpoints in a row | +10% of the main run |
| M4 | Main run, to the end | Keep the 5 best checkpoints by average dev WER; average their weights at the end (NeMo's checkpoint averaging) | +90% |
| M5 | Evaluation | FLEURS test WER for all 36 languages and IndicVoices valid WER for the 11 Indian languages, next to Parakeet v3, IndicConformer-600M and nemotron-3.5-asr-streaming-0.6b on the same sets with the same text normaliser (`recipes/parakeet-indic/evaluate.py`) | +$50–$200 |
| M6 | Release | Model card (`models/sfs-multilingual.md`) filled with M5's numbers and every dataset's licence; weights on Hugging Face; spend written into the course's cost ledger | — |

The checkpoints the course publishes: the M1 rehearsal model, the M3 10% checkpoint and the final averaged model. Learners can then compare a model after about 1% (10,000 of 1,000,000 audio-hours), 10% and 100% of training.

## 6. Licence consequences

None of this is legal advice. It is what the licences say, and what the plan does about it.

| Licence | Which rows | What it asks | What the plan does |
|---|---|---|---|
| **CC0** | VoxPopuli audio and transcripts, Common Voice | Nothing | Credit them anyway in the model card |
| **CC BY 4.0** | LibriSpeech, MLS, FLEURS, IndicVoices, Shrutilipi, Kathbath | Attribution when you share the material or adaptations of it | Model card lists every dataset with its authors, link and licence. Whether trained weights are an "adaptation" of the data is not settled; attributing every source covers either reading |
| **OpenMDW-1.1** | Granary v2 labels (rows 3, 4) | Keep the licence text and notices if you redistribute the materials; rights end if you sue claiming they infringe (models.md) | The weights do not redistribute the labels. If the course republishes any cleaned manifests, it ships the OpenMDW-1.1 text and NVIDIA's notices with them |
| **CC BY 3.0** | YODAS (plan A only) | Attribution | Same as CC BY 4.0 |
| **CC BY-SA 4.0** | People's Speech | Share-alike on adaptations | Left out (section 2) |
| **Access forms** | IndicVoices (form), Shrutilipi and Kathbath (accept on HF) | Whatever the form says. The IndicVoices form terms were **not verified** (datasets.md) | Read and record the terms before M0. If they restrict commercial use or redistribution, the model card says so and the release licence follows them |
| **Kathbath conflict** | Kathbath | HF tag says CC BY 4.0, card text says CC0 | Treat it as CC BY 4.0, the stricter reading |

**Release licence for the weights: CC BY 4.0**, the most demanding licence left in the mix, with the model card carrying every dataset's licence as TASKS.md requires. If the IndicVoices form terms turn out to be stricter, this changes before release, not after.

## 7. What a sponsor's money buys

This section is written to be copied into `SPONSORS.md`.

> **Sponsor the sfs-multilingual run**
>
> Speech From Scratch is training an open speech recogniser for 36 languages, 25 European and 11 Indian, from scratch, on open data, in public. Every hour of audio, every dollar and every checkpoint is written down so that anyone can repeat it.
>
> Estimated costs use RunPod's December 2026 prices and an assumed training speed that the first rehearsal run will replace with a measured one.
>
> | Sponsorship | What it pays for |
> |---|---|
> | **$250** | One month of storage for the full dataset, or the rehearsal run that measures real training speed |
> | **$3,000** | The 100,000-hour run if training is at the fast end of our estimate, on community GPUs: data, rehearsal, main run, evaluation |
> | **$9,500** | The same run if training is at the slow end, on community GPUs, with a 20% margin for restarts |
> | **$14,500** | The same run at the slow end on secure-cloud GPUs, with three months of storage and the 20% margin |
> | **$35,000** | A larger run: about 400,000 hours (Parakeet v3 used roughly 670,000) and NVIDIA's published step count, on secure-cloud GPUs |
>
> What sponsors get:
> - Your name or logo on the model card and the course site.
> - Monthly progress reports with the training curves and spend.
> - Access to intermediate checkpoints before release.
> - Unspent money rolls into the next release, and the ledger shows it.
>
> What sponsors do not get: any say over the results we publish. If the model loses to existing open models on some languages, the model card will say so.

## Checked on a laptop

On 2026-12-10, on an Apple M4 with 16 GB of RAM (CPU only), `check_configs.py` built both configs with NeMo 3.0.0 (in the `recipes/parakeet-indic` environment), with a throwaway 200-piece tokenizer, and ran one forward pass:

```
data_mix.csv: plan B uses 97,474 h; plan A uses 397,474 h
fastconformer_tdt_600m.yaml
  builds and runs: 2 s of audio -> encoder output (1, 1024, 26) (25 frames, 8x subsampling)
  parameters at 16,384 pieces: encoder 608,879,616 + decoder 17,050,240 + joint 11,572,230 + other 0 = 637,502,086
  trainer: 8 GPUs x accumulate 8, 94,000 steps, bf16-mixed
fastconformer_tdt_600m.yaml + fastconformer_tdt_rehearsal.yaml
  (same model)
  trainer: 8 GPUs x accumulate 8, 940 steps, bf16-mixed
```

So the model is 637.5M parameters with the 16,384-piece tokenizer, against Parakeet v3's 627.0M with 8,192. The difference is the larger embedding and output layer. The check found one bug, since fixed: the first version of the config had no `model_defaults` block, which NeMo's RNN-T model needs to size the joint. Not checked on a laptop: the data loaders (there are no tarred shards yet), the loss (NeMo's TDT loss needs CUDA), and multi-GPU training. Milestone 1 checks those.
