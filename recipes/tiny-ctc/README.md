# Recipe: sfs-tiny (Conformer-CTC from scratch)

A 4.66M-parameter Conformer-CTC (`size: tiny`: d_model 144, 8 blocks, 4 heads, 4x subsampling) with a character tokenizer, trained on LibriSpeech train-clean-100. Every line of the model, loss and training loop is in `sfs/`. Lesson m09-l01 walks through it.

| File | What it is |
|---|---|
| `config.yaml` | The real run: train-clean-100, validated on dev-clean |
| `overfit.yaml` | A laptop sanity check: memorise 40 dev-clean utterances |

All commands run from the repo root.

## 1. Laptop smoke run (Apple Silicon, or any CPU)

Before you rent a GPU, check that the code can learn at all. A model that can't memorise 40 utterances has a bug.

```bash
uv sync
uv run python data/scripts/librispeech.py --subsets dev-clean --max-utterances 40   # streams about 6 MB, then stops
uv run sfs-train --config recipes/tiny-ctc/overfit.yaml
```

`--max-utterances` streams the archive and stops downloading once enough utterances are on disk, so a slice costs a few MB instead of the full 338 MB archive.

What to expect: training CER (logged as `val` because the validation set is the training set) under 10%. On an Apple M4 with 16 GB (MPS) the run took 340 s end to end and passed 10% CER by step 200 (170 s). Numbers from that run are at the bottom of this file.

Then transcribe one of the clips:

```bash
uv run sfs-transcribe --checkpoint runs/tiny-ctc-overfit/checkpoints/last.pt \
  data/raw/librispeech/LibriSpeech/dev-clean/2277/149896/2277-149896-0000.flac
```

For a quick smoke test of the *real* config on the laptop, shrink it from the command line:

```bash
uv run sfs-train --config recipes/tiny-ctc/config.yaml \
  data.train_manifest=data/processed/librispeech/dev-clean.jsonl \
  run_dir=runs/tiny-ctc-smoke optim.max_steps=50 eval_every=50 data.batch_seconds=60 data.num_workers=2
```

## 2. Full run on RunPod

### Data (once per network volume)

```bash
uv sync
uv run python data/scripts/librispeech.py --subsets train-clean-100 dev-clean test-clean
```

This downloads 7.07 GB from OpenSLR (train-clean-100 6.39 GB, dev-clean 338 MB, test-clean 347 MB; sizes from the server's Content-Length), extracts to `data/raw/librispeech/` and writes `data/processed/librispeech/{train-clean-100,dev-clean,test-clean}.jsonl`. Put the repo on a network volume so you only do this once.

### Train on one GPU

```bash
uv run sfs-train --config recipes/tiny-ctc/config.yaml
```

### Train on several GPUs

The same config works under `torchrun`. Each process takes its share of the length-bucketed batches, and DistributedDataParallel averages gradients. `batch_seconds` is per GPU, so the effective batch grows with the GPU count. Scale `optim.lr` or cut `optim.max_steps` to match.

```bash
uv run torchrun --nproc_per_node=4 -m sfs.train --config recipes/tiny-ctc/config.yaml
```

### Resume after the pod stops

`resume: auto` picks up `runs/tiny-ctc/checkpoints/last.pt` (written every `save_every` steps), so you re-run the same command. Keep `runs/` on the network volume.

### Watch it

```bash
tail -f runs/tiny-ctc/metrics.csv      # step, loss, lr, grad_norm, val WER/CER
grep '"split": "val"' runs/tiny-ctc/metrics.jsonl | tail -1   # latest eval with example transcripts
```

### Evaluate on test-clean and download the weights

```bash
uv run sfs-transcribe --checkpoint runs/tiny-ctc/checkpoints/best.pt \
  --manifest data/processed/librispeech/test-clean.jsonl            # prints WER and CER
uv run sfs-transcribe --checkpoint runs/tiny-ctc/checkpoints/best.pt --beam 8 path/to/clip.flac
```

`best.pt` holds the weights, optimiser state, config and tokenizer (about 56 MB: fp32 weights plus two AdamW moment buffers). Copy it off the pod with `runpodctl send` or `scp`.

### Time and cost

**These are estimates, not measurements.** Nobody has timed this config on a rented GPU yet. The throughput range is an assumption from `docs/research/compute.md`, and the prices are RunPod's as read on 2026-12-10 (page "Updated December 3, 2026"). Replace them with real numbers after the first run: `metrics.csv` logs the wall time.

How much audio the run pushes through the model, from `config.yaml`:

```
40,000 steps × 800 s of audio per step = 32,000,000 s = 8,889 audio-hours  (≈ 89 passes over 100 h)
```

GPU-hours, using compute.md's assumed throughput for a small model on an RTX 4090 (500 to 2,000 audio-hours per GPU-hour):

```
8,889 ÷ 2,000 = 4.4 GPU-hours   (fast end)
8,889 ÷   500 = 17.8 GPU-hours  (slow end)
```

| | GPU-hours | Community Cloud ($0.34/h) | Secure Cloud ($0.89/h) |
|---|---|---|---|
| Fast end | 4.4 | 4.4 × 0.34 = **$1.51** | 4.4 × 0.89 = **$3.96** |
| Slow end | 17.8 | 17.8 × 0.34 = **$6.04** | 17.8 × 0.89 = **$15.82** |

- Expected wall time on one RTX 4090: **about 4 to 18 hours** (estimate).
- Expected GPU cost: **about $1.50 to $6 on Community Cloud, $4 to $16 on Secure Cloud** (estimate). That matches compute.md's "under $20" for sfs-tiny.
- Storage on top: a 30 GB network volume (7.07 GB of downloads, the extracted audio, the uv cache and both venvs fit with room to spare) costs 30 × $0.07 = **$2.10 a month** on standard network storage. Delete the volume when you are done.
- Budget for reruns. A first attempt that you stop, fix and restart is normal, so plan on two or three times the GPU figure.
- Expected WER on dev-clean/test-clean: **TODO** (measure it; don't quote a number until a run has produced it)

## Overfit run results (Apple M4, MPS)

Run on 2026-12-10 with `overfit.yaml` as committed: 40 dev-clean utterances (190.7 s of audio, 650 words), tiny Conformer-CTC with 4,661,165 parameters, 29-symbol character vocabulary, fp32 on MPS, 600 steps of about 60 s of audio each.

| step | train loss (batch) | val loss | WER | CER | seconds |
|---:|---:|---:|---:|---:|---:|
| 1 | 3.745 | | | | 14 |
| 100 | 0.109 | 0.973 | 73.7% | 29.1% | 87 |
| 200 | 0.0039 | 0.043 | 6.0% | 1.1% | 170 |
| 300 | 0.00033 | 0.0003 | 0.0% | 0.0% | 206 |
| 400 | 0.00010 | 0.0002 | 0.0% | 0.0% | 240 |
| 500 | 0.00007 | 0.0001 | 0.0% | 0.0% | 278 |
| 600 | 0.00009 | 0.0001 | 0.0% | 0.0% | 312 |

"val" here is the training set in eval mode (BatchNorm running statistics, no dropout), which is why it lags the batch loss early on. Whole process including start-up: 340 s.

Before training (same seed, untrained weights) every utterance decodes to a string like `dhdhdhdhdhdhdhdh…`. After 600 steps, `sfs-transcribe --manifest` scores 0.00% WER over all 40 utterances:

| | reference | after 600 steps |
|---|---|---|
| 2277-149896-0000 | he was in a fevered state of mind owing to the blight his wife's action threatened to cast upon his entire future | identical |
| 2277-149896-0001 | he would have to pay her the money which she would now regularly demand or there would be trouble it did not matter what he did | identical |
| 2277-149896-0002 | hurstwood walked the floor mentally arranging the chief points of his situation | identical |

This shows the model, loss, data path and decoder are wired correctly. It says nothing about generalisation: 40 memorised utterances are not a speech recogniser.
