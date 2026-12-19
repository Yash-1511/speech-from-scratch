# Changelog

All notable changes to Speech From Scratch are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The project has no numbered release yet.

## Unreleased

### Course
- 10 modules and 46 interactive lessons on the site, from what sound is to serving a model. The list is in `CURRICULUM.md`.
- One notebook per lesson (46), each runnable on a laptop CPU with the `sfs` package.
- 28 practice exercises, a cheatsheet per module and glossary, and three blueprint pages (data, model and product scale).
- Lesson engine with step-by-step navigation, keyboard control, light and dark themes, reduced-motion support, progress saved in the browser and search. Shared figure kit in `site/src/ui/`.

### Python package `sfs`
- Audio front end (STFT, mel filterbank, log-mel), text normalisation, character and BPE tokenizers, WER and CER.
- Transformer, Conformer and FastConformer-style encoders. CTC, RNN-Transducer, TDT and Whisper-style encoder-decoder models, with their losses written by hand and tested against PyTorch or a brute-force sum over paths.
- Manifests, length bucketing, SpecAugment, a training loop with mixed precision and multi-GPU support, and `sfs-train` / `sfs-transcribe` commands.
- Streaming recognition, int8 and ONNX export, and a FastAPI server (`sfs-serve`) with a browser microphone demo in `demo/`.

### Recipes and models
- `recipes/tiny-ctc`: the `sfs-tiny` recipe. Verified on a laptop (memorises 40 utterances to 0% WER). The full GPU run has not happened.
- `recipes/parakeet-indic`: the `sfs-indic` recipe (Parakeet v3 plus 11 Indian languages, with NeMo). Verified end to end on a laptop CPU with a 4-step fine-tune. The GPU run has not happened.
- `recipes/multilingual`: the plan for `sfs-multilingual`, with configs that build on a laptop CPU. Not run; it needs sponsor funding.
- Model cards for all three in `models/`, with results marked TBD.
- `runpod/`: scripts and a guide for renting a GPU from zero.

### Research
- `docs/research/`: sourced facts on models, datasets, Granary, RunPod prices and leaderboard results, checked on 2026-12-10.

### Project
- The course site is live on Vercel at https://speech-from-scratch.vercel.app, with a social share image.
- README, contributing guide, sponsor page, cost ledger ($0 spent), code of conduct, security policy and this changelog.
- GitHub Actions for the site build and tests, Python tests, and a scheduled notebook run. Issue and pull request templates.
