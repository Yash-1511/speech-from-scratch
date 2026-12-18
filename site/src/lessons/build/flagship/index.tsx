import type { Lesson } from '../../../engine/types'
import { FlagshipStage } from './Stage'

// The order of these steps must match SCENES in Stage.tsx.
// The story beats (mystery, myth, cliffhanger) come from docs/STORY.md, chapter 9.5.
const lesson: Lesson = {
  id: 'm09-l05',
  title: 'The flagship run',
  summary: 'Plan sfs-multilingual, a 36-language model trained from scratch: its data, its size, its cost range and what a sponsor pays for.',
  mystery: 'A 36-language model trained from scratch on 97 474 hours of open data. What would it cost, and how would you know before spending?',
  cliffhanger: 'You have a trained model. But it waits for you to finish talking. Can it write your hello while you are still saying it?',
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
    { id: 'hours', label: 'Training hours', value: '—', tone: 'blue' },
    { id: 'a100', label: 'A100-hours', value: '—', tone: 'green' },
    { id: 'cost', label: 'Cost', value: '—', tone: 'orange' },
  ],
  legend: [
    { label: 'sand · English', tone: 'sand', shape: 'square' },
    { label: 'pink · European', tone: 'pink', shape: 'square' },
    { label: 'blue · Indian, clips in', tone: 'blue' },
    { label: 'green · GPUs, weights', tone: 'green' },
  ],
  Stage: FlagshipStage,
  steps: [
    {
      title: 'Build the strong model',
      short: 'Flagship',
      kind: 'problem',
      body: (
        <>
          <p>sfs-indic adds 11 languages to a model NVIDIA trained. How did NVIDIA build that model in the first place?</p>
          <p>
            <b>sfs-multilingual</b>, on the right in blue, answers by doing it: a FastConformer-TDT trained from random weights on open data, in 36 languages. This lesson is the plan. Nothing has been trained yet.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'Fine-tuning teaches how to adapt a model. Training from scratch teaches how the model is made.' },
      changed: [{ op: '+', text: 'sfs-indic vs sfs-multilingual' }],
    },
    {
      title: '97 474 hours from 11 open sources',
      short: 'Data mix',
      kind: 'try',
      body: (
        <>
          <p>
            Plan B uses 97 474 hours. Each source has its hours, its languages and its <b>licence</b>, the terms under which you can use it. Group the bar by languages, source or licence.
          </p>
          <p>Then switch on plan A, which adds 300 000 hours: about 400 000 in all, still short of the roughly 670 000 Parakeet v3 trained on.</p>
        </>
      ),
      aside: { label: 'So', body: 'Each licence travels with the model. The weights are planned as CC BY 4.0, the strictest licence left in the mix. This is what the licences say, not legal advice.' },
      changed: [
        { op: '-', text: 'Comparison cards' },
        { op: '+', text: 'Hours bar · group by languages, source, licence' },
        { op: '~', text: 'Training hours — → 97 474' },
      ],
    },
    {
      title: 'English is a fifth, not half',
      short: 'Balance',
      kind: 'idea',
      body: (
        <>
          <p>The sand part is English: at least 20% of plan B, where Parakeet v3 used about 40%. The blue part, Indian languages, is about 20% before their Common Voice and FLEURS shares.</p>
          <p>
            Sampling uses a <b>temperature</b> of 0.5 over languages, as Parakeet v3 did, so small languages are seen more often than their share of hours.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'The IndicVoices row is an upper bound: hours per language were not collected. Milestone 0 measures them.' },
      changed: [
        { op: '+', text: 'Shares · English, Indian, European and shared' },
      ],
    },
    {
      title: 'Twice the pieces, a much bigger model, right?',
      short: 'Myth',
      kind: 'myth',
      body: (
        <>
          <p>The config copies Parakeet v3's architecture from its own checkpoint. Only the tokenizer and the data change: 8 192 pieces become 16 384, for 36 languages in 10 more scripts.</p>
          <p>A common belief: twice the pieces makes a much bigger model, and a much bigger bill. The next two steps count it.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Shares bar' },
        { op: '+', text: 'Tokenizer 8 192 → 16 384 · parameters ?' },
        { op: '~', text: 'Training hours 97 474 → —' },
      ],
    },
    {
      title: 'Guess what twice the pieces costs',
      short: 'Predict',
      kind: 'predict',
      body: <p>Parakeet v3 has 627.0 million parameters. How many more does doubling the tokenizer add?</p>,
      choices: ['About twice as many', 'About half as many again', 'Under 2% more'],
    },
    {
      title: 'Twice the pieces, 1.7% more parameters',
      short: 'Model',
      kind: 'idea',
      body: (
        <>
          <p>
            The model is 637.5 million parameters, against Parakeet v3's 627.0 million. The long blue part is the <b>encoder</b>, 24 FastConformer layers and 96% of the model, and it does not change.
          </p>
          <p>The bigger vocabulary grows only the pink decoder and the sand joint.</p>
        </>
      ),
      aside: { label: 'Good to know', body: 'check_configs.py counted both models on a laptop CPU. Parakeet v3’s card rounds its size to 0.6B.' },
      changed: [
        { op: '+', text: 'Parameter bar · encoder, decoder, joint' },
      ],
      code: {
        language: 'text',
        source: `uv run --project recipes/parakeet-indic python recipes/multilingual/check_configs.py
# parameters at 16,384 pieces: encoder 608,879,616 + decoder 17,050,240
#                               + joint 11,572,230 + other 0 = 637,502,086`,
      },
    },
    {
      title: 'Check: twice the pieces',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'twice-the-pieces',
        question: 'A 627-million-parameter speech model doubles its tokenizer from 8 192 to 16 384 pieces. Roughly how much bigger does it get?',
        choices: ['About twice as big', 'About half as big again', 'Under 2% bigger'],
        answer: 2,
        explain: '637.5 million against 627.0 million. Only the decoder and joint grow. The encoder, 96% of the model, does not change.',
      },
    },
    {
      title: 'Some open data stays out',
      short: 'Left out',
      kind: 'idea',
      body: (
        <>
          <p>Back to the data, before any of it costs money. The red drums stay out: too big to store, no audio, a share-alike licence, or terms nobody has checked.</p>
          <p>
            The cards below list overlaps. FLEURS uses the same sentences in every language, so a training sentence can be a test sentence. <b>Milestone 0</b> removes the overlaps.
          </p>
        </>
      ),
      aside: { label: 'Watch out', body: 'A test sentence in the training data makes the test score a lie.' },
      changed: [
        { op: '-', text: 'Parameter bar' },
        { op: '+', text: 'Sources left out · overlaps removed' },
      ],
      legend: [{ label: 'red · left out', tone: 'red', shape: 'square' }],
    },
    {
      title: 'Hours to dollars',
      short: 'Dollars',
      kind: 'try',
      body: (
        <>
          <p>Cost follows one formula: hours × epochs ÷ throughput gives A100-hours, times the price per hour.</p>
          <p>
            <b>Throughput</b>, audio-hours per GPU-hour, is the unknown. The course assumes 200 to 700 for a 0.6B model. Drag the throughput slider from 700 to 200 and watch the cost more than triple.
          </p>
        </>
      ),
      aside: { label: 'So', body: 'An unmeasured throughput makes the cost a range. The rehearsal run narrows it.' },
      changed: [
        { op: '-', text: 'Left-out tables' },
        { op: '+', text: 'Hours, epochs, throughput and cloud controls' },
        { op: '~', text: 'Training hours — → 100 000 · A100-hours — → 1 429 · Cost — → $1 986' },
      ],
      code: {
        language: 'python',
        source: `audio_hours = 100_000 * 10            # hours × epochs
a100_hours = audio_hours / 700        # fast end (assumed): 1 429
cost = a100_hours * 1.39              # Community A100: $1 986`,
      },
    },
    {
      title: 'The budget is $2 650 to $14 200',
      short: 'Budget',
      kind: 'idea',
      body: (
        <>
          <p>The blue block of each tower is the main run, most of the bill. Around it sit a rehearsal run, 20% for restarts, checkpoint evaluation and two to three months of storage.</p>
          <p>The low end assumes fast throughput at Community prices; the high end, slow throughput at Secure prices. Both are estimates.</p>
        </>
      ),
      changed: [
        { op: '-', text: 'Calculator' },
        { op: '+', text: 'Low-end and high-end budget towers' },
      ],
      legend: [
        { label: 'blue · main run $1 986–$10 950', tone: 'blue', shape: 'square' },
        { label: 'amber · rehearsal $20–$110', tone: 'amber', shape: 'square' },
        { label: 'orange · restarts $397–$2 190', tone: 'orange', shape: 'square' },
        { label: 'green · evaluation $50–$200', tone: 'green', shape: 'square' },
        { label: 'sand · storage $200–$750', tone: 'sand', shape: 'square' },
      ],
    },
    {
      title: 'Measure before the big spend',
      short: 'Measure',
      kind: 'try',
      body: (
        <>
          <p>The run moves on only after each milestone's written check passes. Click through them.</p>
          <p>
            <b>M1</b>, the rehearsal, measures real throughput on 5 000 hours. M2 recomputes the budget with that measurement, before the main run spends most of the money.
          </p>
        </>
      ),
      changed: [
        { op: '-', text: 'Budget towers' },
        { op: '+', text: 'Milestone track · M0 to M6' },
      ],
      legend: [
        { label: 'green · passed', tone: 'green', shape: 'square' },
        { label: 'amber · this milestone', tone: 'amber', shape: 'square' },
        { label: 'sand · still ahead', tone: 'sand', shape: 'square' },
      ],
    },
    {
      title: 'Sponsors pay for compute, not a score',
      short: 'Sponsors',
      kind: 'try',
      body: (
        <>
          <p>Sponsors pay for the run. Each tier names exactly what it buys, at December 2026 prices and an assumed speed. Drag the slider.</p>
          <p>
            Sponsors get credit, monthly reports and early checkpoints, but no say over the published results. A <b>cost ledger</b> records each item's estimate, then its real cost when the bill arrives.
          </p>
        </>
      ),
      aside: { label: 'Good to know', body: 'So far the ledger holds only estimates: $0 is spent. Money not spent rolls into the next release.' },
      changed: [
        { op: '-', text: 'Milestones' },
        { op: '+', text: 'Sponsorship slider · tier and what it buys' },
        { op: '+', text: 'Cost ledger drums · estimates, nothing measured yet' },
      ],
      legend: [
        { label: 'green · paid for in full', tone: 'green' },
        { label: 'sand · not yet paid for', tone: 'sand' },
      ],
    },
    {
      title: 'Check: what a sponsor buys',
      short: 'Check',
      kind: 'check',
      check: {
        id: 'sponsor-pays-for',
        question: 'What does a sponsor of the sfs-multilingual flagship run pay for?',
        choices: ['Compute for the run', 'A say over the published results', 'A guaranteed WER'],
        answer: 0,
        explain: 'Each tier names the compute it buys. Sponsors get credit, reports and early checkpoints, and the results are published either way.',
      },
    },
    {
      title: 'A plan you can check line by line',
      short: 'Recap',
      kind: 'recap',
      body: (
        <ul>
          <li>Data: 97 474 hours in 36 languages, English only a fifth, every row with its licence.</li>
          <li>The myth broke: twice the tokenizer added 1.7%; the blue encoder stayed 96% of it.</li>
          <li>Cost: moving throughput from 700 to 200 more than tripled the bill.</li>
          <li>Milestones: M1 measures speed before the big spend.</li>
          <li>Sponsors pay for compute; results are published either way.</li>
        </ul>
      ),
    },
  ],
}

export default lesson
