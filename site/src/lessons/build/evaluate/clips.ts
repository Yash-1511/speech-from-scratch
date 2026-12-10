/**
 * Three FLEURS English test clips with real transcripts from the laptop check in
 * recipes/parakeet-indic/README.md (runs/sfs-indic-cpu/eval/predictions.jsonl):
 * Parakeet v3, and the same model after 4 CPU fine-tuning steps.
 * Model C is made up for the lesson: lower case, no punctuation, two word errors.
 */
export type ModelId = 'parakeet' | 'smoke' | 'plain'

export const MODELS: { id: ModelId; label: string; note: string; real: boolean }[] = [
  { id: 'parakeet', label: 'parakeet-v3', note: 'real output', real: true },
  { id: 'smoke', label: 'after 4 CPU steps', note: 'real output', real: true },
  { id: 'plain', label: 'Model C', note: 'made up: plain lower case', real: false },
]

export const CLIPS: { ref: string; hyp: Record<ModelId, string> }[] = [
  {
    ref: 'However, due to the slow communication channels, styles in the west could lag behind by 25 to 30 year.',
    hyp: {
      parakeet: 'However, due to the slow communication channels, styles in the west could lag behind by 25-30 years.',
      smoke: 'However, due to the slow communication channels, styles in the west could lag behind by 25-30 years.',
      plain: 'however due to the slow communication channels styles in the west could lag behind by 25 to 30 years',
    },
  },
  {
    ref: 'All nouns, alongside the word Sie for you, always begin with a capital letter, even in the middle of a sentence.',
    hyp: {
      parakeet: 'All nouns alongside the word say for you always begin with a capital letter even in the middle of a sentence.',
      smoke: 'All nouns alongside the word say for you always begin with a capital letter even in the middle of a sentence.',
      plain: 'all nouns alongside the word sie for you always begin with a capital letter even in the middle of a sentence',
    },
  },
  {
    ref: 'To the north and within easy reach is the romantic and fascinating town of Sintra and which was made famous to foreigners after a glowing account of its splendours recorded by Lord Byron.',
    hyp: {
      parakeet: 'To the north and within easy reach is the romantic and fascinating town of Sintra, and which was made famous to foreigners after a glowing account of its splendours recorded by Lord Byron.',
      smoke: 'To the north and within easy reach is the romantic and fascinating town of Sintra, which was made famous to foreigners, after a glowing account of its splendours recorded by Lord Byron.',
      plain: 'to the north and within easy reach is the romantic and fascinating town of sintra and which was made famous to foreigners after a glowing account of its splendors recorded by lord byron',
    },
  },
]
