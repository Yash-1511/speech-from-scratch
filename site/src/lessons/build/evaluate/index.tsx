import type { Lesson } from '../../../engine/types'
import { EvaluateStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm09-l04',
  title: 'Evaluate like a lab',
  summary: 'Score every model on the same clips with the same normaliser and the same formula, per language, and treat published numbers as context.',
  minutes: 15,
  level: 'intermediate',
  notebook: 'notebooks/m09-l04-evaluate.ipynb',
  youWillLearn: [
    'Why the same model can have two different WERs',
    'What normalising the text does to the score',
    'Why corpus WER is not the mean of clip WERs',
    'How the choice of normaliser can reorder models',
    'When a published number can sit next to yours',
  ],
  readouts: [
    { id: 'normaliser', label: 'Normaliser', value: '—' },
    { id: 'best', label: 'Best model', value: '—' },
  ],
  Stage: EvaluateStage,
  steps: [
    {
      title: 'One model, two numbers',
      kind: 'problem',
      body: (
        <>
          <p>
            Parakeet v3's model card gives its English average <b>WER</b>, word error rate, as 6.34. The Open ASR Leaderboard, version 1.18.2, shows 7.04 for the same weights.
          </p>
          <p>Nothing about the model changed. The leaderboard swapped its English test sets. Source: <code>docs/research/leaderboard.md</code>.</p>
        </>
      ),
      keyIdea: 'A WER means something only next to its test set, its normaliser and its formula.',
    },
    {
      title: 'Normalise both sides',
      kind: 'concept',
      body: (
        <>
          <p>
            The reference says “25 to 30 year.” Parakeet wrote “25-30 years.” Compared as raw text, every comma and full stop makes a word wrong.
          </p>
          <p>
            A <b>normaliser</b> rewrites both texts the same way first. <code>sfs.text.normalize_text</code> lowercases and turns punctuation into spaces. Turn it on and watch what is left.
          </p>
        </>
      ),
      keyIdea: 'Normalise to remove differences in writing style, and keep the differences in words.',
      code: {
        language: 'python',
        source: `from sfs.metrics import wer
from sfs.text import normalize_text

refs = [normalize_text(r) for r in refs]
hyps = [normalize_text(h) for h in hyps]
print(wer(refs, hyps))`,
        highlight: [4, 5],
      },
    },
    {
      title: 'Count over the whole set',
      kind: 'concept',
      body: (
        <>
          <p>
            <b>Corpus WER</b> adds up the errors of every clip and divides by all the reference words. It is not the average of each clip's WER.
          </p>
          <p>The two differ when clips have different lengths. Some publishers average per clip, so their numbers are not corpus WER.</p>
        </>
      ),
      keyIdea: 'Sum the errors, sum the words, divide once.',
    },
    {
      title: 'Per language, per test set',
      kind: 'concept',
      body: (
        <>
          <p>
            The recipe reports WER for each language on two sets. <b>FLEURS</b> test has read sentences in all 36 languages. <b>IndicVoices</b> valid covers the 11 Indian ones.
          </p>
          <p>IndicVoices has no public test split. So its valid split is held out, and nothing trains on it. Each model is scored only on languages it supports.</p>
        </>
      ),
      keyIdea: 'One number per language per test set. An average hides the language that failed.',
      code: {
        language: 'text',
        source: `uv run --project recipes/parakeet-indic python recipes/parakeet-indic/evaluate.py \\
    --models sfs-indic=runs/sfs-indic/sfs-indic.nemo parakeet-v3 nemotron indicconformer \\
    --suite indic --out runs/sfs-indic/eval`,
      },
    },
    {
      title: 'Change the normaliser, change the winner',
      kind: 'try',
      body: (
        <>
          <p>Here are three models on the same three clips. Two transcripts are real. Model C is made up: it writes plain lower case with no punctuation.</p>
          <p>Switch the normaliser. With none, Model C comes last. With the full normaliser, it wins.</p>
        </>
      ),
      keyIdea: 'Compare models only under one normaliser, applied to every model and every reference.',
    },
    {
      title: 'Compare fairly',
      kind: 'concept',
      body: (
        <>
          <p>
            A published number joins your table only with the same test set, the same normaliser and the same formula. The Hindi leaderboard uses Voice Arena sets, not FLEURS.
          </p>
          <p>
            So <code>evaluate.py</code> runs IndicConformer and nemotron itself, on the same clips. It prints published numbers underneath, labelled as context.
          </p>
        </>
      ),
      keyIdea: 'Run the baselines yourself. Quote other people’s numbers only as context.',
    },
    {
      title: 'Three clips rank nothing',
      kind: 'case',
      body: (
        <>
          <p>The laptop check scored Parakeet v3 at 4.11 and the 4-step model at 5.48 on three English clips.</p>
          <p>Those clips hold 73 words. 3 errors is 4.11%, 4 errors is 5.48%. The whole gap is one word.</p>
        </>
      ),
      keyIdea: 'A small test set makes small gaps meaningless. Use thousands of words per language.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>A WER belongs to a model, a test set, a normaliser and a formula.</li>
            <li>Normalise reference and hypothesis with the same rules.</li>
            <li>Corpus WER sums errors and words over all clips.</li>
            <li>The normaliser alone can reorder models.</li>
            <li>Run baselines on your own clips. Published numbers are context.</li>
          </ul>
          <p>In the notebook, score the same clips with sfs and flip a ranking yourself.</p>
        </>
      ),
      keyIdea: 'Same clips, same rules, every model, every language.',
    },
  ],
}

export default lesson
