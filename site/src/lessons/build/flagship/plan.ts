/**
 * The sfs-multilingual plan, from recipes/multilingual/README.md and data_mix.csv.
 * Hours come from docs/research/datasets.md and granary.md; prices and throughput
 * from docs/research/compute.md (read 2026-12-10). Everything here is a plan.
 */
export type Group = 'English' | 'European' | 'Indian' | 'All'

export interface Source {
  row: number
  plan: 'A' | 'B'
  source: string
  langs: string
  group: Group
  available: number
  used: number
  licence: string
}

export const MIX: Source[] = [
  { row: 1, plan: 'B', source: 'LibriSpeech train 960', langs: 'en', group: 'English', available: 960, used: 960, licence: 'CC BY 4.0' },
  { row: 2, plan: 'B', source: 'MLS English', langs: 'en', group: 'English', available: 44500, used: 10000, licence: 'CC BY 4.0' },
  { row: 3, plan: 'B', source: 'Granary v2: LibriLight labels', langs: 'en', group: 'English', available: 49283, used: 9000, licence: 'OpenMDW-1.1 labels' },
  { row: 4, plan: 'B', source: 'Granary v2: VoxPopuli labels', langs: '25 European', group: 'European', available: 338011, used: 45000, licence: 'OpenMDW-1.1 labels' },
  { row: 5, plan: 'B', source: 'MLS, non-English', langs: '7 European', group: 'European', available: 6000, used: 6000, licence: 'CC BY 4.0' },
  { row: 6, plan: 'B', source: 'VoxPopuli transcribed', langs: '16 European', group: 'European', available: 1800, used: 1800, licence: 'CC0' },
  { row: 7, plan: 'B', source: 'Common Voice 27.0', langs: '36 where present', group: 'All', available: 29295, used: 5000, licence: 'CC0' },
  { row: 8, plan: 'B', source: 'IndicVoices', langs: '11 Indian', group: 'Indian', available: 11200, used: 11200, licence: 'CC BY 4.0' },
  { row: 9, plan: 'B', source: 'Shrutilipi', langs: '10 Indian', group: 'Indian', available: 6400, used: 6400, licence: 'CC BY 4.0' },
  { row: 10, plan: 'B', source: 'Kathbath', langs: '11 Indian', group: 'Indian', available: 1684, used: 1684, licence: 'CC BY 4.0' },
  { row: 11, plan: 'B', source: 'FLEURS train', langs: 'all 36', group: 'All', available: 430, used: 430, licence: 'CC BY 4.0' },
  { row: 12, plan: 'A', source: 'Granary v1: YODAS labels', langs: '25 European', group: 'European', available: 192172, used: 150000, licence: 'CC BY 3.0' },
  { row: 13, plan: 'A', source: 'More Granary v2 VoxPopuli', langs: '25 European', group: 'European', available: 338011, used: 150000, licence: 'OpenMDW-1.1 labels' },
]

export const PARAMS = { encoder: 608879616, decoder: 17050240, joint: 11572230, total: 637502086, parakeet: 627008134 }

export const BUDGET = [
  { item: 'Main run', basis: '1 429 to 5 000 A100-hours', low: 1986, high: 10950 },
  { item: 'M1 rehearsal', basis: '5 000 h × 2 epochs, 14 to 50 A100-hours', low: 20, high: 110 },
  { item: 'Restarts and failed runs', basis: '20% of the main run', low: 397, high: 2190 },
  { item: 'Evaluating checkpoints', basis: 'about 20 checkpoints, flat allowance (assumption)', low: 50, high: 200 },
  { item: 'Storage', basis: '$100 to $250 a month × 2 to 3 months', low: 200, high: 750 },
]

export const MILESTONES = [
  { id: 'M0', name: 'Data', done: 'Manifests built, overlaps removed, hours per language measured, FLEURS test sentences absent from training', spend: 'storage only, ~$100 to $250' },
  { id: 'M1', name: 'Rehearsal', done: '0.6B model, 5 000 h, 2 epochs. Loss falls, every language improves. Measures real throughput', spend: '+$20 to $110' },
  { id: 'M2', name: 'Re-plan', done: 'Recompute the budget with the measured throughput. Cut epochs or hours here if needed', spend: '—' },
  { id: 'M3', name: 'First 10%', done: 'Dev WER per language every 5% of steps. Stop if a language gets worse twice in a row', spend: '+10% of the main run' },
  { id: 'M4', name: 'To the end', done: 'Keep the 5 best checkpoints, average their weights', spend: '+90%' },
  { id: 'M5', name: 'Evaluation', done: 'FLEURS test in 36 languages and IndicVoices valid in 11. Baselines run on the same clips', spend: '+$50 to $200' },
  { id: 'M6', name: 'Release', done: 'Model card with every result and licence, weights on Hugging Face, spend in the cost ledger', spend: '—' },
]

export const TIERS = [
  { amount: 250, buys: 'One month of storage for the full dataset, or the rehearsal run that measures real training speed' },
  { amount: 3000, buys: 'The 100 000-hour run at the fast end of the estimate, on Community GPUs: data, rehearsal, main run, evaluation' },
  { amount: 9500, buys: 'The same run at the slow end, on Community GPUs, with a 20% margin for restarts' },
  { amount: 14500, buys: 'The same run at the slow end on Secure Cloud GPUs, with three months of storage and the 20% margin' },
  { amount: 35000, buys: 'A larger run: about 400 000 hours (Parakeet v3 used roughly 670 000) and NVIDIA’s published step count, on Secure Cloud GPUs' },
]

/** A100 SXM 80GB, compute.md. */
export const A100 = { community: 1.39, secure: 2.19 }
