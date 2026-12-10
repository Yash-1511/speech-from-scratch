import type { Lesson } from '../../../engine/types'
import { FlagshipStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
const lesson: Lesson = {
  id: 'm09-l05',
  title: 'The flagship run',
  summary: 'Plan sfs-multilingual, a 36-language model trained from scratch: its data, its size, its cost range and what a sponsor pays for.',
  minutes: 20,
  level: 'advanced',
  notebook: 'notebooks/m09-l05-flagship.ipynb',
  youWillLearn: [
    'How the 97 474 training hours are chosen and balanced',
    'How big the model is, and where the parameters sit',
    'How to turn hours into GPU-hours and dollars',
    'How milestones protect the budget',
    'What sponsors pay for and how the ledger records it',
  ],
  readouts: [
    { id: 'hours', label: 'Training hours', value: '—' },
    { id: 'a100', label: 'A100-hours', value: '—' },
    { id: 'cost', label: 'Cost', value: '—' },
  ],
  Stage: FlagshipStage,
  steps: [
    {
      title: 'Build the strong model',
      kind: 'problem',
      body: (
        <>
          <p>sfs-indic adds languages to a model NVIDIA trained. How did NVIDIA build that model in the first place?</p>
          <p>
            <b>sfs-multilingual</b> answers by doing it: a FastConformer-TDT trained from random weights on open data, in Parakeet v3's 25 European languages plus 11 Indian ones. This lesson is the plan. Nothing has been trained yet.
          </p>
        </>
      ),
      keyIdea: 'Fine-tuning teaches how to adapt a model. Training from scratch teaches how the model is made.',
    },
    {
      title: 'The data mix',
      kind: 'try',
      body: (
        <>
          <p>
            Plan B uses 97 474 hours from 11 open sources. Each source has its hours, its languages and its <b>licence</b>, the terms under which you can use it.
          </p>
          <p>Group the hours by languages, source or licence. Then switch on plan A, which adds 300 000 hours. That is about 400 000 in all, still short of the roughly 670 000 Parakeet v3 trained on.</p>
        </>
      ),
      keyIdea: 'Every hour in the mix is listed with its source and its licence.',
    },
    {
      title: 'Balance the languages',
      kind: 'concept',
      body: (
        <>
          <p>English is at least 20% of plan B. Parakeet v3 used about 40%. Indian languages are about 20% before their Common Voice and FLEURS shares.</p>
          <p>
            Sampling uses a <b>temperature</b> of 0.5 over languages, as Parakeet v3 did. Small languages are seen more often than their share of hours.
          </p>
        </>
      ),
      keyIdea: 'Hours decide what the model can learn. Sampling decides how often it sees each language.',
    },
    {
      title: 'What is left out',
      kind: 'concept',
      body: (
        <>
          <p>Some open data stays out: too big to store, audio not included, a share-alike licence, or terms nobody has checked.</p>
          <p>
            Some sources overlap. VoxPopuli appears twice, LibriLight and LibriSpeech are both audiobook sets that may share books (not yet checked), and FLEURS uses the same sentences in every language. <b>Milestone 0</b> removes the overlaps, so no test sentence leaks into training.
          </p>
        </>
      ),
      keyIdea: 'A test sentence in the training data makes the test score a lie.',
    },
    {
      title: 'The model',
      kind: 'concept',
      body: (
        <>
          <p>The config copies Parakeet v3's architecture from its own checkpoint. Only the tokenizer and the data change.</p>
          <p>
            The tokenizer grows to 16 384 pieces for 36 languages in 10 more scripts. That makes the model 637.5 million parameters, against Parakeet v3's 627.0 million (its card rounds that to 0.6B). <code>check_configs.py</code> counted both on a laptop.
          </p>
        </>
      ),
      keyIdea: 'The encoder is 96% of the model. The bigger vocabulary only grows the decoder and joint.',
      code: {
        language: 'text',
        source: `uv run --project recipes/parakeet-indic python recipes/multilingual/check_configs.py
# parameters at 16,384 pieces: encoder 608,879,616 + decoder 17,050,240
#                               + joint 11,572,230 + other 0 = 637,502,086`,
      },
    },
    {
      title: 'Hours to dollars',
      kind: 'try',
      body: (
        <>
          <p>The cost follows one formula: hours × epochs ÷ throughput gives A100-hours. Multiply by the price per hour.</p>
          <p>
            <b>Throughput</b>, audio-hours per GPU-hour, is the unknown. <code>docs/research/compute.md</code> assumes 200 to 700 for a 0.6B model. Move the sliders and watch the range.
          </p>
        </>
      ),
      keyIdea: 'An unmeasured throughput makes the cost a range. The rehearsal run narrows it.',
      code: {
        language: 'python',
        source: `audio_hours = 100_000 * 10            # hours × epochs
a100_hours = audio_hours / 700        # fast end (assumed): 1 429
cost = a100_hours * 1.39              # Community A100: $1 986`,
      },
    },
    {
      title: 'The whole budget',
      kind: 'concept',
      body: (
        <>
          <p>The main run is most of the bill. Around it sit a rehearsal run, 20% for restarts, checkpoint evaluation and two to three months of storage.</p>
          <p>The total is about $2 650 at the low end and about $14 200 at the high end. Both are estimates. The low end assumes the fast throughput at Community prices, the high end the slow throughput at Secure prices.</p>
        </>
      ),
      keyIdea: 'Budget for the run you will do, not only the run you hope for.',
    },
    {
      title: 'Milestones',
      kind: 'concept',
      body: (
        <>
          <p>The run moves on only after each milestone's written check passes.</p>
          <p>
            <b>M1</b>, the rehearsal, measures real throughput on 5 000 hours. <b>M2</b> recomputes the budget with that measurement, before the big spend. Click through the milestones.
          </p>
        </>
      ),
      keyIdea: 'Spend a little to measure, then decide how to spend the rest.',
    },
    {
      title: 'What a sponsor pays for',
      kind: 'try',
      body: (
        <>
          <p>The run is paid for by sponsors. Each tier names exactly what it buys, at December 2026 prices and an assumed speed.</p>
          <p>Drag the slider. Sponsors get credit, monthly reports and early checkpoints. They get no say over the published results.</p>
        </>
      ),
      keyIdea: 'Sponsors pay for GPU time and storage, not for a good score.',
    },
    {
      title: 'The cost ledger',
      kind: 'concept',
      body: (
        <>
          <p>
            The <b>cost ledger</b> records every dollar: what each item was estimated to cost, and what it really cost when the bill arrived.
          </p>
          <p>So far it holds only estimates. Money not spent rolls into the next release, and the ledger shows that too.</p>
        </>
      ),
      keyIdea: 'Write the estimate down first. Then write the real number next to it.',
    },
    {
      title: 'Licences decide the release',
      kind: 'case',
      body: (
        <>
          <p>Each dataset's licence travels with the model. CC BY 4.0 asks for credit. OpenMDW-1.1 asks you to keep its text if you republish the labels.</p>
          <p>The weights are planned as CC BY 4.0, the strictest licence left. The model card lists every source. This is what the licences say, not legal advice.</p>
        </>
      ),
      keyIdea: 'Choose the data with the release licence in mind.',
    },
    {
      title: 'Recap',
      kind: 'recap',
      body: (
        <>
          <ul>
            <li>Plan B: 97 474 hours in 36 languages, every source listed with its licence.</li>
            <li>The model copies Parakeet v3's shape with a 16 384-piece tokenizer: 637.5M parameters.</li>
            <li>Cost is hours × epochs ÷ throughput × price. Throughput is assumed until M1.</li>
            <li>Milestones re-plan before the big spend. The ledger records estimate and real cost.</li>
            <li>Sponsors pay for compute. Results are published either way.</li>
          </ul>
          <p>The notebook checks the data mix, counts the decoder and joint from the config and builds the budget. No GPU needed.</p>
        </>
      ),
      keyIdea: 'A plan you can check line by line is what makes a sponsored run trustworthy.',
    },
  ],
}

export default lesson
