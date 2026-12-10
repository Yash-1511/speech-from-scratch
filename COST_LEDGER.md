# Cost ledger

Every dollar spent on compute and storage for Speech From Scratch, in the order it was spent. Failed runs, restarts and storage count too.

**Total spent so far: $0.** No GPU has been rented yet. The laptop runs described in the recipes cost nothing.

| Date | Run | GPU | Hours | Cost (USD) | Funded by | Result |
|---|---|---|---:|---:|---|---|
| | | | | | | |

## How to add a row

- **Date:** the day the run ended, `YYYY-MM-DD`.
- **Run:** the release and milestone, for example `sfs-multilingual M1 rehearsal` or `sfs-tiny full run`. Storage gets its own row per month.
- **GPU:** count, model and cloud tier, for example `8 × A100 SXM 80GB, RunPod Community`.
- **Hours:** wall-clock hours the pod was billed, not training steps.
- **Cost:** what the provider billed, from its invoice. For donated credits, the provider's list price for those hours, marked `(credits)`.
- **Funded by:** a sponsor's name, `maintainer`, or `credits: <provider>`.
- **Result:** a link to the metrics, model card section or issue that shows what the run produced. A failed run links to the write-up of why it failed.

## Estimates, for comparison

These are estimates from the recipes, not spending. Each row is replaced by real rows above once the run happens.

| Release | Estimated cost | Arithmetic |
|---|---|---|
| `sfs-tiny` | $1.51 to $6.04 Community, $3.96 to $15.82 Secure | [recipes/tiny-ctc/README.md](recipes/tiny-ctc/README.md) |
| `sfs-indic` | $53 to $185 Community, $83 to $292 Secure (configured run) | [recipes/parakeet-indic/README.md](recipes/parakeet-indic/README.md), section 5 |
| `sfs-multilingual` | $2,650 to $14,200 (100,000-hour plan) | [recipes/multilingual/README.md](recipes/multilingual/README.md), section 4 |

## Balance

| | USD |
|---|---:|
| Received from sponsors | 0 |
| Spent | 0 |
| Carried to the next release | 0 |
