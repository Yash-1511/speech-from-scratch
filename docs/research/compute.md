# Compute: GPU prices, published training compute, cost estimates

Checked **2026-12-10**. Prices change often, so re-check them before quoting them in a lesson.

## 1. RunPod GPU prices

- **Source:** https://www.runpod.io/pricing [R1]. The page says "Updated December 3, 2026". I read it on 2026-12-10 with the "Per hour" and "Pods" views selected.
- **The two tiers:**
  - **Secure Cloud** runs in RunPod's own data centres.
  - **Community Cloud** runs on hosts supplied by third parties.
- **Billing:** both tiers are on-demand and billed per second.
- **No spot pricing:** the same page's FAQ says RunPod has no spot or preemptible instances [R1].

| GPU | VRAM | Community Cloud $/h | Secure Cloud $/h |
|---|---|---|---|
| RTX 4090 | 24 GB | **0.34** | **0.89** |
| L40S | 48 GB | **0.79** | **1.09** |
| A100 PCIe 80GB | 80 GB | **1.19** | **2.09** |
| A100 SXM 80GB | 80 GB | **1.39** | **2.19** |
| H100 PCIe | 80 GB | **1.99** | **2.89** |
| H100 SXM | 80 GB | **2.69** | **4.39** |
| H100 NVL | 94 GB | 2.59 | 3.19 |

**Storage on the same page** [R1]:

| Storage type | Price |
|---|---|
| Network storage, standard | $0.07/GB/month under 1 TB; $0.05/GB/month over 1 TB |
| Network storage, high-performance | $0.14/GB/month |
| Volume disk | $0.10/GB/month while running; $0.20/GB/month while idle |

**Multi-node clusters.** RunPod lists separate cluster prices, up to 64 GPUs. Its page text did not clearly map each price to a GPU, so this file does not quote them.

## 2. Published training compute

| Model | What is published | What is not | Source |
|---|---|---|---|
| Whisper (all sizes) | Batch 256; 2^20 updates; AdamW; FP16 | GPU type, GPU count, wall-clock, GPU-hours | [W1] |
| Whisper large-v3 | Trained 2.0 epochs over 1M h weakly-labelled + 4M h pseudo-labelled audio | Hardware, time | [W3] |
| parakeet-tdt-0.6b-v2 | Stage 1: 150,000 steps on 64 A100. Stage 2: 2,500 steps on 4 A100 | Step time, wall-clock, GPU-hours | [P2] |
| parakeet-tdt-0.6b-v3 | Stage 1: 150,000 steps on 128 A100. Stage 2: 5,000 steps on 4 A100 | Step time, wall-clock, GPU-hours | [P1] |
| canary-1b-v2 | 150k steps on 64 A100, then 115k steps, then 10k steps of fine-tuning | Wall-clock | [C1] |
| canary-qwen-2.5b | 90k steps on 32 A100 | Wall-clock | [C2] |
| Granary v1 experiment (FastConformer-L, 120M) | 80k steps; ~10 h of audio per batch; 64 A100 80GB | Wall-clock | [G1] |
| Granary v1 translation filtering | 47 minutes on 8 × 8 A100 ≈ 50 A100-hours (my arithmetic: 64 × 47/60) | — | [G1] |
| Granary v2 pseudo-labelling | ASR ~281 audio-h per node-hour; metadata ~23 audio-h per GPU-hour; text enrichment 15–25 audio-h per node-hour (A100 80GB nodes) | GPUs per node | [G2] |

**Only one number here can be converted into "audio-hours processed".**
- The Granary experiment ran 80,000 steps at about 10 h of audio per step.
- 80,000 × 10 h ≈ **800,000 audio-hours** passed through a 120M model.
- That is about 57 passes over the 14k h English Granary subset.
- No source gives the wall-clock time, so **none of these runs can be turned into GPU-hours**.

## 3. Cost estimates for the three releases

> **These are estimates, not published figures.** Every throughput number below is an assumption, clearly marked, chosen to be checked in the course's first real run. Prices come from section 1.

The formula is the same for all three:

```
audio-hours processed = training hours × epochs
GPU-hours             = audio-hours processed ÷ throughput (audio-h per GPU-h)
cost                  = GPU-hours × $/GPU-hour
```

**A ceiling on throughput (heuristic, not a measurement).**
- The Open ASR Leaderboard measures parakeet-tdt-0.6b-v3 *inference* at RTFx ≈ 6,322. That is about 6,300 audio-hours per GPU-hour [L1].
- One training step costs roughly three forward passes: one forward plus a backward that costs about two.
- So training a 0.6B model is unlikely to exceed about 2,100 audio-h per GPU-h on the same hardware. Real training adds data loading, padding and validation, so the ranges below are set well under that ceiling.
- **Unverified for this file:** which GPU the leaderboard uses to measure RTFx.

### sfs-tiny: Conformer-CTC from scratch on ~100 h English

| Input | Value | Basis |
|---|---|---|
| Data | 100 h (LibriSpeech train-clean-100) | [datasets.md](datasets.md) |
| Epochs | 50–100 | Assumption |
| Audio-hours processed | 5,000–10,000 | 100 × 50 to 100 × 100 |
| Throughput, small model (tens of millions of params) on an RTX 4090 | 500–2,000 audio-h/GPU-h | **Assumption** |
| GPU-hours | 2.5–20 | 5,000 ÷ 2,000 to 10,000 ÷ 500 |
| Cost, Community RTX 4090 at $0.34/h | **$0.85–$6.80** | |
| Cost, Secure RTX 4090 at $0.89/h | **$2.23–$17.80** | |

**Estimate: under $20 of GPU time**, before failed runs and experiments. A course should budget several times that for learners who rerun.

### sfs-indic: fine-tune a ~0.6B pretrained model on Indian-language data

| Input | Value | Basis |
|---|---|---|
| Data | 5,000 h subset (low) to 19,300 h of all AI4Bharat labelled data (high) | [datasets.md](datasets.md#sfs-indic-fine-tune-a-pretrained-model-for-hindi-and-other-indian-languages) |
| Epochs | 5 (low) to 10 (high) | Assumption |
| Audio-hours processed | 25,000–193,000 | 5,000 × 5 to 19,300 × 10 |
| Throughput, 0.6B model on A100 80GB | 200–700 audio-h/GPU-h | **Assumption**, below the ~2,100 ceiling above |
| GPU-hours | 36–965 | 25,000 ÷ 700 to 193,000 ÷ 200 |
| Cost, Community A100 SXM at $1.39/h | **$50–$1,341** | |
| Cost, Secure A100 SXM at $2.19/h | **$79–$2,113** | |

**For scale:** NVIDIA's own stage-2 fine-tune of Parakeet v3 was only 5,000 steps on 4 A100s [P1]. A single-language Hindi fine-tune is likely to sit near the low end of this range.

### sfs-multilingual: FastConformer-TDT from scratch, sponsor-funded

There are two ways to frame this release, so both are shown.

**(a) Match NVIDIA's Parakeet v3 recipe in GPU-steps**

| Input | Value | Basis |
|---|---|---|
| GPUs × steps | 128 A100 × 150,000 steps | [P1] |
| Seconds per step | 1–3 s | **Assumption**; NVIDIA does not publish step time |
| A100-hours | 5,333–16,000 | 128 × 150,000 × s ÷ 3,600 |
| Cost, Community A100 SXM at $1.39/h | **$7.4k–$22.2k** | |
| Cost, Secure A100 SXM at $2.19/h | **$11.7k–$35.0k** | |

Parakeet v3 also started from a Granary-pretrained CTC checkpoint, so training truly from scratch would cost more than this [P1].

**(b) A smaller, data-first budget**

| Input | Value | Basis |
|---|---|---|
| Data | 100,000 h open multilingual mix | Assumption, sized from [datasets.md](datasets.md#sfs-multilingual-fastconformer-tdt-from-scratch-open-data) |
| Epochs | 10 | Assumption |
| Audio-hours processed | 1,000,000 | |
| Throughput | 200–700 audio-h/GPU-h | **Assumption** |
| A100-hours | 1,429–5,000 | |
| Cost, Community A100 SXM | **$2.0k–$7.0k** | |
| Cost, Secure A100 SXM | **$3.1k–$11.0k** | |

**Extra costs for sfs-multilingual**

- **Storage**
  - Example: 10 TB of audio on standard network storage over 1 TB is 10,000 GB × $0.05 = **$500 per month** [R1].
  - The full VoxPopuli 400k-h set alone is 6.4 TB. YODAS is tens of TB ([datasets.md](datasets.md)).
- **Pseudo-labelling, if the course labels its own audio as Granary does**
  - Throughput: Granary v2's ASR stage ran at ~281 audio-h per node-hour [G2].
  - **Assumption:** a node is 8 A100s.
  - Then 10,000 h of audio needs 10,000 ÷ 281 ≈ 35.6 node-hours ≈ 285 A100-hours.
  - Cost: **$396** (Community) to **$624** (Secure).
  - Text enrichment with LLMs is 11–19× slower per audio-hour (15–25 vs 281 audio-h per node-hour), so it would dominate this budget.

### Summary of estimates

| Release | GPU | GPU-hours (est.) | Cost range (est.) |
|---|---|---|---|
| sfs-tiny | RTX 4090 | 2.5–20 | $1–$18 |
| sfs-indic | A100 80GB | 36–965 | $50–$2.1k |
| sfs-multilingual (b) small budget | A100 80GB | 1.4k–5k | $2.0k–$11.0k |
| sfs-multilingual (a) Parakeet-scale | A100 80GB | 5.3k–16k | $7.4k–$35k |

To replace the throughput assumptions with measurements, time 1,000 training steps of each recipe on the target GPU in the first module that trains a model.

## Could not verify

- Step time or wall-clock time for any published Whisper, Parakeet or Canary run.
- Which GPU the Open ASR Leaderboard uses for its RTFx numbers.
- How many GPUs make up a "node" in the Granary v2 throughput figures.
- RunPod's multi-node cluster prices per GPU type (the page text was ambiguous).
- Whether H100 gives a predictable speedup over A100 for NeMo ASR training. No source was checked, so H100 is priced but not estimated.

## Sources

All accessed 2026-12-10.

- [R1] RunPod pricing (page states "Updated December 3, 2026"); Community and Secure prices read from the rendered page — https://www.runpod.io/pricing
- [W1] Whisper paper, arXiv 2212.04356 — https://arxiv.org/abs/2212.04356
- [W3] openai/whisper-large-v3 — https://huggingface.co/openai/whisper-large-v3
- [P1] nvidia/parakeet-tdt-0.6b-v3 — https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3
- [P2] nvidia/parakeet-tdt-0.6b-v2 — https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2
- [C1] nvidia/canary-1b-v2 — https://huggingface.co/nvidia/canary-1b-v2
- [C2] nvidia/canary-qwen-2.5b — https://huggingface.co/nvidia/canary-qwen-2.5b
- [G1] Granary paper, arXiv 2505.13404 — https://arxiv.org/abs/2505.13404
- [G2] Granary v2 technical report — https://research.nvidia.com/labs/nemotron/files/granary-v2.pdf
- [L1] Open ASR Leaderboard v1.18.2 (RTFx column) — https://huggingface.co/spaces/hf-audio/open_asr_leaderboard ; see [leaderboard.md](leaderboard.md)
