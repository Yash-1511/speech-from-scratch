# Security policy

## Supported versions

The project has no numbered releases yet. Security fixes go to the `main` branch.

## What is in scope

- The `sfs` Python package, especially `sfs.serve` (the FastAPI transcription server) and anything that loads checkpoints or audio files.
- The scripts in `runpod/` and `data/scripts/`, which handle API keys and downloads.
- The course site in `site/` and the demo page in `demo/`.
- The GitHub Actions workflows in `.github/workflows/`.

Out of scope: the third-party models and datasets the course uses. Report problems with those to their owners.

## Reporting a vulnerability

Please do not open a public issue. Report it privately through GitHub's "Report a vulnerability" button on the repository's Security tab, or by email to `TODO(maintainer): security contact email`.

Include what you found, how to reproduce it, and what an attacker could do with it. We aim to reply within 7 days and to agree a disclosure date with you once a fix is ready.

## Things to know when you run the code

- `sfs.serve` is a teaching server. It has no authentication or rate limiting. Run it on `localhost`, not on a public address.
- Checkpoints (`.pt`, `.nemo`) are loaded with PyTorch and NeMo, which can run code from the file. Only load checkpoints from sources you trust.
- Keep your `RUNPOD_API_KEY` and Hugging Face token in your shell environment, never in a file in this repo.
