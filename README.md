<h1 align="center">Speech From Scratch</h1>

<p align="center">
  <a href="https://speech-from-scratch.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/hero-dark.webp">
      <img src="./assets/readme/hero-light.webp" width="100%" alt="From a sound wave to a speech model you trained. A person speaks into a microphone, the sound becomes a waveform, then a spectrogram, a model reads it, and a transcript comes out.">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://speech-from-scratch.vercel.app"><b>Open the course</b></a> ·
  <a href="https://speech-from-scratch.vercel.app/#/sound/what-is-sound">First lesson</a> ·
  <a href="notebooks/">Notebooks</a> ·
  <a href="CURRICULUM.md">Curriculum</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center">
  <a href="https://github.com/Yash-1511/speech-from-scratch/actions/workflows/site.yml"><img src="https://github.com/Yash-1511/speech-from-scratch/actions/workflows/site.yml/badge.svg" alt="Site build status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-24521c" alt="Code licence: MIT"></a>
  <a href="LICENSE-CONTENT"><img src="https://img.shields.io/badge/lessons-CC%20BY%204.0-1f4f8a" alt="Lesson licence: CC BY 4.0"></a>
</p>

A free course on how speech recognition works, from air pressure to a multilingual speech-to-text model. Each lesson is an interactive page you step through, paired with a notebook that builds the same thing in plain PyTorch.

You do not need a machine-learning background. The first lesson starts with what sound is, and every term is defined the first time it appears. If you have never opened a terminal, the site alone still teaches every idea.

## See a few lessons

Drag a slider, edit a frame, take a model apart. Click a picture to open that step.

<table>
  <tr>
    <td width="50%"><a href="https://speech-from-scratch.vercel.app/#/sound/spectrograms/9"><img src="./assets/readme/lesson-spectrograms.webp" alt="Spectrograms lesson: a slider changes the window length and the spectrogram redraws"></a></td>
    <td width="50%"><a href="https://speech-from-scratch.vercel.app/#/alignment/ctc/6"><img src="./assets/readme/lesson-ctc.webp" alt="CTC lesson: edit the symbol in each frame and watch the row collapse into a word"></a></td>
  </tr>
  <tr>
    <td><b>Spectrograms.</b> Change the window and see time trade against pitch.</td>
    <td><b>CTC.</b> Edit the frames until they spell "hello".</td>
  </tr>
  <tr>
    <td><a href="https://speech-from-scratch.vercel.app/#/encoders/conformer/5"><img src="./assets/readme/lesson-conformer.webp" alt="Conformer lesson: the layers of one Conformer block as a stack, next to its PyTorch code"></a></td>
    <td><a href="https://speech-from-scratch.vercel.app/#/ship/serving/4"><img src="./assets/readme/lesson-serving.webp" alt="Serving lesson: transcription speed of five models as blocks on a log scale"></a></td>
  </tr>
  <tr>
    <td><b>The Conformer.</b> One block, layer by layer, beside its code.</td>
    <td><b>Serving.</b> Compare how fast real models transcribe.</td>
  </tr>
</table>

## Start learning

**In the browser:** open [speech-from-scratch.vercel.app](https://speech-from-scratch.vercel.app). There is nothing to install and no account. Your progress stays in your browser.

**In Google Colab:** open any file in [notebooks/](notebooks/) and click its **Open in Colab** badge, or start with [What sound is](https://colab.research.google.com/github/Yash-1511/speech-from-scratch/blob/main/notebooks/m01-l01-what-is-sound.ipynb). The first cell fetches the course code for you.

**On your own machine:** install [uv](https://docs.astral.sh/uv/), then:

```bash
git clone https://github.com/Yash-1511/speech-from-scratch.git
cd speech-from-scratch
uv sync --extra notebooks
uv run jupyter lab notebooks/
```

uv installs Python 3.11 for you. The notebooks run on a laptop CPU in a few minutes and download nothing unless they say so. The module 10 notebooks need one more extra: `uv sync --extra notebooks --extra serve`.

**Train a model:** follow [recipes/tiny-ctc](recipes/tiny-ctc/README.md). It starts with a laptop check (a 6 MB download, about 6 minutes on an Apple M4), then shows the full run on a [rented GPU](runpod/README.md).

## What you will learn

10 modules and 46 lessons, plus 28 [practice exercises](https://speech-from-scratch.vercel.app/#/practice), a [cheatsheet](https://speech-from-scratch.vercel.app/#/cheatsheets) per module and three [blueprints](https://speech-from-scratch.vercel.app/#/blueprints) of full systems.

| | Module | Lessons | What you learn |
|---|---|---:|---|
| 1 | [Sound](https://speech-from-scratch.vercel.app/#/sound) | 5 | Sampling, frequencies, spectrograms, log-mel features |
| 2 | [Text](https://speech-from-scratch.vercel.app/#/text) | 3 | Text normalisation, tokenizers, WER and CER |
| 3 | [How models learn](https://speech-from-scratch.vercel.app/#/learning) | 4 | Neural networks, the training loop, overfitting, attention |
| 4 | [Turning sound into text](https://speech-from-scratch.vercel.app/#/alignment) | 6 | Alignment, CTC, decoding, RNN-Transducer, TDT, encoder-decoder |
| 5 | [Encoders](https://speech-from-scratch.vercel.app/#/encoders) | 4 | Subsampling, Transformer, Conformer, FastConformer |
| 6 | [Data at scale](https://speech-from-scratch.vercel.app/#/data) | 6 | Open datasets, forced alignment, pseudo-labelling, filtering, language balance |
| 7 | [Training at scale](https://speech-from-scratch.vercel.app/#/training) | 6 | SpecAugment, bucketing, mixed precision, multi-GPU, pretraining, fine-tuning |
| 8 | [How the labs did it](https://speech-from-scratch.vercel.app/#/case-studies) | 4 | Whisper, Parakeet, Indian-language ASR, closed models |
| 9 | [Build your model](https://speech-from-scratch.vercel.app/#/build) | 5 | Train `sfs-tiny`, rent a GPU, fine-tune Parakeet, evaluate, plan the big run |
| 10 | [Ship it](https://speech-from-scratch.vercel.app/#/ship) | 3 | Streaming, int8 and ONNX, a transcription API with a browser demo |

Every number about a real model, dataset or price comes from [docs/research](docs/research/README.md), with its source and the date it was checked.

## The three models

The course builds toward three releases. **None is fully trained yet, and no weights are published.** This is how far each one has got:

| Model | What it is | Status |
|---|---|---|
| [`sfs-tiny`](models/sfs-tiny.md) | A 4.66M-parameter English Conformer-CTC, trained from scratch on 100 hours of LibriSpeech | Pipeline checked on a laptop: it memorised 40 training clips to 0% WER, which tests the code, not its accuracy. Full GPU run pending. |
| [`sfs-indic`](models/sfs-indic.md) | NVIDIA's Parakeet v3, fine-tuned to add 11 Indian languages | Recipe checked on a CPU with a 4-step fine-tune. GPU run pending. |
| [`sfs-multilingual`](models/sfs-multilingual.md) | A 637.5M-parameter FastConformer-TDT, trained from scratch on open data in 36 languages | Planned. Needs funding. |

`sfs-indic` is a teaching release and is expected to trail AI4Bharat's IndicConformer-600M. Its model card will report both on the same test sets.

## How it compares

- **Hugging Face Audio Course:** teaches you to use and fine-tune pretrained models with `transformers`. Choose it if you want a working model today.
- **NVIDIA NeMo tutorials:** built for production training, and they assume you know the ideas. This course uses NeMo for its two larger models, after teaching what it does inside.
- **University courses:** deeper on theory and older methods, and they assume a maths and ML background.

This course covers the whole path in one place and builds the features, losses and models by hand first.

## Help the course grow

- **Star the repo** if it taught you something. It helps other learners find it.
- **Fix or add something:** lessons, exercises, notebooks and fact checks are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).
- **Report a wrong number or a broken lesson** in an [issue](https://github.com/Yash-1511/speech-from-scratch/issues/new/choose).
- **Sponsorship is not open yet.** [SPONSORS.md](SPONSORS.md) shows the plan for funding the largest model, and [COST_LEDGER.md](COST_LEDGER.md) will record every dollar spent.

## Licence

Code is [MIT](LICENSE). Lesson text, figures, notebooks and docs are [CC BY 4.0](LICENSE-CONTENT). Trained models carry their own licences, listed on each model card. The [agent skills](.claude/skills/README.md) used to draw the figures keep their original licences.
