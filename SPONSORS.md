# Sponsor Speech From Scratch

Speech From Scratch is a free course that teaches anyone how speech recognition works, from a raw sound wave to a model they trained themselves. The lessons, notebooks and code are open, and they will stay free.

The course ends with three model releases. Two of them are cheap enough to train out of pocket. The third, `sfs-multilingual`, is the one that needs sponsors.

## Why sponsor

- **An open speech recogniser for 36 languages,** 25 European and 11 Indian, trained from scratch on open data, in public. Every hour of audio and every training dollar is written down, so anyone can repeat the run.
- **A complete worked example.** Learners see a real lab-scale run from data selection to the final checkpoint. They can compare checkpoints from about 1%, 10% and 100% of training.
- **Honest results.** The model card will report the model next to the best existing open models on the same test sets. If it loses on some languages, it will say so.

## What the money buys

This comes from the flagship plan, [recipes/multilingual/README.md](recipes/multilingual/README.md), section 7. The plan shows all the arithmetic.

> **All costs are estimates.** They use RunPod's prices as read on 2026-12-10 ([docs/research/compute.md](docs/research/compute.md)) and an *assumed* training speed of 200 to 700 audio-hours per A100-hour. The first rehearsal run (milestone 1) will replace that assumption with a measured speed, and the plan will be recalculated before the main run spends any money.

| Amount (estimate) | What it pays for |
|---|---|
| **$250** | One month of storage for the full dataset, or the rehearsal run that measures real training speed |
| **$3,000** | The 100,000-hour run if training is at the fast end of the estimate, on community GPUs: data, rehearsal, main run, evaluation |
| **$9,500** | The same run if training is at the slow end, on community GPUs, with a 20% margin for restarts |
| **$14,500** | The same run at the slow end on secure-cloud GPUs, with three months of storage and the 20% margin |
| **$35,000** | A larger run: about 400,000 hours (Parakeet v3 used roughly 670,000) and NVIDIA's published step count, on secure-cloud GPUs |

The whole 100,000-hour plan is estimated at **$2,650 to $14,200** (fast end on community GPUs to slow end on secure-cloud GPUs), about 1 to 4 weeks of training on one 8-GPU machine. The plan moves in milestones, and each one has a written check before the next one starts:

| Milestone | What happens | Estimated spend |
|---|---|---|
| M0 Data | Build every manifest, remove overlaps, measure hours per language | Storage only, $100 to $250 |
| M1 Rehearsal | The full model on 5,000 hours for 2 epochs. Measures real training speed | $20 to $110 |
| M2 Re-plan | Recalculate the budget with the measured speed. Cut epochs or hours if the money will not cover it | Nothing |
| M3 to M4 Main run | Train, checking WER in every language as it goes | Most of the budget |
| M5 Evaluation | WER for all 36 languages next to Parakeet v3, IndicConformer-600M and nemotron-3.5-asr-streaming-0.6b | $50 to $200 |
| M6 Release | Weights, model card with every dataset's licence, and the final ledger | Nothing |

The other two releases cost far less (estimates from their recipes): `sfs-tiny` about $1.50 to $16 of GPU time ([recipes/tiny-ctc](recipes/tiny-ctc/README.md)), and `sfs-indic` about $53 to $292 for the configured run ([recipes/parakeet-indic](recipes/parakeet-indic/README.md), section 5). Money left after a release rolls into the next one.

## Tiers

### Individuals

| Tier | Monthly | What you get |
|---|---|---|
| Supporter | $5 | Your name in the sponsor list in this file |
| Backer | $25 | The above, plus the monthly progress report with training curves and spend |
| Patron | $100 | The above, plus your name on the `sfs-multilingual` model card and the course site |

### Companies and organisations

| Tier | One-off | What you get |
|---|---|---|
| Bronze | $1,000 | Your logo in this file and on the course site's sponsor page |
| Silver | $3,000 | The above, plus your logo on the `sfs-multilingual` model card, monthly progress reports, and early access to intermediate checkpoints |
| Gold | $10,000 | The above, plus a named thank-you in the release announcement |

Amounts in between are welcome. If you sponsor one specific line of the table above (for example the rehearsal run), the ledger records it against that line.

### GPU credits

Compute credits are as useful as money. If your company can give A100 or H100 time (on RunPod or another cloud), get in touch. Credits are recorded in the ledger at the provider's list price for the hours used, so the totals stay comparable. Credit sponsors get the tier that matches that value.

## Transparency

- Every GPU run is recorded in [COST_LEDGER.md](COST_LEDGER.md): date, run, GPU, hours, cost, who funded it and a link to the result. This includes failed runs and restarts.
- Monthly progress reports publish the training curves and the money spent, for everyone, not only for sponsors.
- Unspent money rolls into the next release, and the ledger shows it.

## Hard rules

- **Sponsors do not edit lesson content.** Lessons follow [docs/CONTRACT.md](docs/CONTRACT.md) and cite [docs/research/](docs/research/README.md), whoever pays.
- **Sponsors do not change results.** Every number in a model card is measured the same way for every model compared, and it is published as measured, whether or not it flatters anyone.
- Sponsors do not get to choose which models we compare against, or to remove a comparison.
- A sponsor's own product is never recommended in a lesson because of the sponsorship. If a lesson mentions it, it is for the same reason as any other product.
- We can decline or return a sponsorship that conflicts with these rules.

## How to sponsor

- GitHub Sponsors: `TODO(maintainer): https://github.com/sponsors/<username>`
- Companies, invoices and GPU credits: `TODO(maintainer): sponsors contact email`

## Sponsors

None yet. You could be the first.
