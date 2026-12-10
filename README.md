# Speech From Scratch

An open-source course that takes you from a raw sound wave to a multilingual speech-to-text model you trained yourself. Every lesson is an interactive page you step through, paired with a notebook that does the same thing in plain PyTorch.

**Who it is for:** anyone curious about how speech recognition works. You do not need a machine-learning background. The first module starts with what sound is, and every term is defined the first time it appears. If you can run a command in a terminal, you can do the notebooks. If you cannot yet, the site alone still teaches every idea.

- Course site: `TODO(maintainer): https://<github-org>.github.io/<repo>/` (built from `site/`)
- Model weights: `TODO(maintainer): https://huggingface.co/<hf-org>` (nothing is published yet)

## The three models

The course builds toward three releases. None has been fully trained yet. This table says exactly how far each one has got.

| Release | What it is | Status | Model card |
|---|---|---|---|
| `sfs-tiny` | A 4.66M-parameter Conformer-CTC for English, trained from scratch on 100 hours of LibriSpeech | **Pipeline verified on a laptop; full run pending.** On an Apple M4 laptop the recipe memorised 40 training utterances to 0% WER and 0% CER (on those same utterances) in 340 s, which shows the model, loss, data path and decoder are wired correctly. The full train-clean-100 run on a rented GPU has not happened, so there is no real WER yet. | [models/sfs-tiny.md](models/sfs-tiny.md) |
| `sfs-indic` | NVIDIA's Parakeet v3 fine-tuned to add 11 Indian languages to its 25 European ones | **Recipe verified on CPU; GPU run pending.** NeMo installs, Parakeet v3 loads and transcribes, the tokenizer extension and weight surgery run, and a 4-step fine-tune runs on a laptop CPU. No GPU training has happened. | [models/sfs-indic.md](models/sfs-indic.md) |
| `sfs-multilingual` | A 637.5M-parameter FastConformer-TDT trained from scratch on open data in 36 languages | **Planned; sponsor-funded.** The configs build and run one forward pass on a laptop CPU. No GPU has been rented. The cost figures are estimates until the first rehearsal run measures real training speed. | [models/sfs-multilingual.md](models/sfs-multilingual.md) |

Details and the laptop runs: [recipes/tiny-ctc](recipes/tiny-ctc/README.md), [recipes/parakeet-indic](recipes/parakeet-indic/README.md), [recipes/multilingual](recipes/multilingual/README.md).

`sfs-indic` is a teaching release. AI4Bharat's IndicConformer-600M already scores 8.78 WER on the Open ASR Leaderboard's Hindi tab ([docs/research/leaderboard.md](docs/research/leaderboard.md)), and `sfs-indic` is expected to trail it. Its model card will report both on the same test sets and say so if it loses.

## The course

10 modules, 46 lessons. Every lesson has an interactive page on the site and a notebook in [`notebooks/`](notebooks/). The site also has 28 practice exercises, a cheatsheet per module and three "blueprint" pages. The full lesson list, with the one idea each lesson teaches, is in [CURRICULUM.md](CURRICULUM.md).

| # | Module | Lessons | What you learn |
|---|---|---:|---|
| 01 | Sound | 5 | What sound is, sampling, frequencies, spectrograms, log-mel features |
| 02 | Text | 3 | Text normalisation, tokenizers, WER and CER |
| 03 | How models learn | 4 | Neural networks, the training loop, overfitting, attention |
| 04 | Turning sound into text | 6 | The alignment problem, CTC, decoding, RNN-Transducer, TDT, encoder-decoder |
| 05 | Encoders | 4 | Subsampling, the Transformer encoder, the Conformer, FastConformer |
| 06 | Data at scale | 6 | Open datasets, manifests, forced alignment, pseudo-labelling, filtering, language balance |
| 07 | Training at scale | 6 | SpecAugment, length bucketing, mixed precision, multi-GPU, self-supervised pretraining, fine-tuning |
| 08 | How the labs did it | 4 | Whisper, Parakeet, Indian-language ASR, closed models |
| 09 | Build your model | 5 | Build `sfs-tiny`, rent a GPU, fine-tune Parakeet, evaluate, plan the flagship run |
| 10 | Ship it | 3 | Streaming, int8 and ONNX, a transcription API with a browser demo |

Every number the lessons state about a real model, dataset or price comes from [`docs/research/`](docs/research/README.md), with its source and the date it was checked.

## Quickstart

You need [pnpm](https://pnpm.io) and Node.js for the site, and [uv](https://docs.astral.sh/uv/) for Python. The Python side uses Python 3.11 (uv installs it for you).

**Run the site**

```bash
pnpm -C site install && pnpm -C site dev
# open http://localhost:5173/
```

**Run a notebook**

```bash
uv sync --extra notebooks
uv run jupyter lab notebooks/
```

Notebooks run top to bottom on a laptop CPU in a few minutes and download nothing unless they say so. The module 10 notebooks need one more extra: `uv sync --extra notebooks --extra serve`.

**Train the tiny model**

Follow [recipes/tiny-ctc](recipes/tiny-ctc/README.md). It starts with a laptop sanity check (a 6 MB download and about 6 minutes on an Apple M4) and then shows the full run on a rented GPU. [runpod/README.md](runpod/README.md) walks through renting one from zero.

## Repo layout

```
site/              Interactive course (Vite + React + TypeScript, pnpm)
sfs/               Python package: audio, text, models, losses, data, training, eval, streaming, export, serving
notebooks/         One notebook per lesson: notebooks/<id>-<lesson-slug>.ipynb
tests/             Tests for sfs (tiny synthetic audio, no downloads)
recipes/           Training recipes: tiny-ctc, parakeet-indic, multilingual (the flagship plan)
models/            Model cards for the three releases
runpod/            Scripts for renting a GPU on RunPod
data/scripts/      Dataset download and preparation scripts (never the data itself)
demo/              Browser page for live transcription against sfs-serve
docs/              Build contract, lesson authoring guide, research fact base
.claude/skills/    Vendored agent skills used to draw the figures
```

The `sfs` package's public API, module by module: [sfs/README.md](sfs/README.md).

## How it compares

Other good resources exist. Pick the one that fits what you want.

- **Hugging Face Audio Course.** Teaches you to use and fine-tune pretrained models with the `transformers` library. Faster if you want a working model today. Speech From Scratch goes the other way: it builds the features, the losses and the model by hand first.
- **NVIDIA NeMo documentation and tutorials.** The toolkit behind Parakeet, built for production training. It assumes you already know the ideas. This course uses NeMo only for the `sfs-indic` and `sfs-multilingual` recipes, after teaching what NeMo does inside.
- **University courses and papers on spoken language processing.** Deeper on theory and older methods, and they assume a maths and ML background. This course skips most of the history and aims at the models people use now.

What this course adds is the whole path in one place, from sound waves to a published multilingual model, with an open training budget and every fact sourced.

## Sponsor this

Training `sfs-multilingual` needs rented GPUs: an estimated $2,650 to $14,200 for the planned 100,000-hour run. These figures are estimates until the first rehearsal measures real training speed. [SPONSORS.md](SPONSORS.md) says what each amount pays for. Every dollar spent is recorded in [COST_LEDGER.md](COST_LEDGER.md), and sponsors have no say over lesson content or results.

- GitHub Sponsors: `TODO(maintainer): https://github.com/sponsors/<username>`
- GPU credits are welcome too. See [SPONSORS.md](SPONSORS.md).

## Contributing

Lessons, practice exercises, notebooks, fixes and fact checks are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Security issues: [SECURITY.md](SECURITY.md). What has changed: [CHANGELOG.md](CHANGELOG.md).

## Licence

- **Code** (the `sfs` package, the site's code, recipes, scripts): MIT, see [LICENSE](LICENSE).
- **Course content** (lesson text and figures in `site/src/lessons`, `site/src/cheatsheets`, `site/src/practice`, the notebooks and `docs/`): CC BY 4.0, see [LICENSE-CONTENT](LICENSE-CONTENT).
- **Vendored skills** in `.claude/skills/` are copied unchanged from their MIT-licensed sources and keep their licences: blueprint-figure, motion-figure, isometric-explainer and course-style from [rohitg00/ai-engineering-from-scratch](https://github.com/rohitg00/ai-engineering-from-scratch), and atlas-figures from [logbookfordevs/atlas-skills](https://github.com/logbookfordevs/atlas-skills). See [.claude/skills/README.md](.claude/skills/README.md).
- **Trained models** carry their own licences, which follow their training data. Each model card lists them.
