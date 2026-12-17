import { useMemo } from 'react'
import { Bars, Figure } from '../../ui'
import { LANGS, fineTune, makeData, pretrain, type FineTuneOptions } from '../../lessons/training/_shared/finetune'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const FORGET = see('training/fine-tuning', 5, 'Fine-tune on D alone')
const WHY = see('training/fine-tuning', 6, 'Why it forgets')
const REPLAY = see('training/fine-tuning', 8, 'Fix 1: mix in old data')
const SMALLER = see('training/fine-tuning', 9, 'Fix 2: smaller steps')
const FREEZE = see('training/fine-tuning', 10, 'Fix 3: freeze the encoder')
const RECIPE = see('build/finetune-parakeet', 11, 'Mix in the old languages')
const UNFREEZE = see('build/finetune-parakeet', 10, 'Freeze, then unfreeze')

/** The fine-tuning lesson's toy and settings. Its languages A, B and C stand in for English, Spanish and French, and D for Hindi. */
const NAMES = ['English', 'Spanish', 'French', 'Hindi']
const STEPS = 300
const HIGH = 2
const LOW = 0.2
const NAIVE: FineTuneOptions = { replay: 0, lr: HIGH, freezeEncoder: false, steps: STEPS }

const OPTIONS: Record<string, FineTuneOptions> = {
  replay: { ...NAIVE, replay: 0.5 },
  freeze: { ...NAIVE, freezeEncoder: true },
  lower: { ...NAIVE, lr: LOW },
  longer: { ...NAIVE, steps: 3 * STEPS },
}

let world: { train: ReturnType<typeof makeData>; test: ReturnType<typeof makeData>; base: ReturnType<typeof pretrain> } | null = null
const runs = new Map<string, number[][]>()

/** Accuracy of each language before and after fine-tuning. Trained live, once per option. */
function result(key: string) {
  if (!world) {
    const train = makeData(120, 1)
    world = { train, test: makeData(150, 7), base: pretrain(train) }
  }
  if (!runs.has(key)) {
    const opts = OPTIONS[key] ?? NAIVE
    const h = fineTune(world.base, world.train, world.test, opts, opts.steps).history
    runs.set(key, [h[0].acc, h[h.length - 1].acc])
  }
  return runs.get(key)!
}

const pct = (v: number) => `${Math.round(v * 100)}%`

function Fig({ choice }: FigureProps) {
  const key = choice && choice in OPTIONS ? choice : 'naive'
  const [before, after] = useMemo(() => result(key), [key])
  const naive = useMemo(() => result('naive')[1], [])
  const spanish = after[1]
  const items = LANGS.flatMap((_, l) => [
    { key: `${l}b`, label: NAMES[l], note: 'before', value: before[l], tone: 'mute' as const },
    { key: `${l}a`, label: '', note: 'after', value: after[l], tone: l === 3 ? ('data' as const) : after[l] < before[l] - 0.05 ? ('error' as const) : ('ink' as const) },
  ])
  const text =
    key === 'naive'
      ? `Hindi rises to ${pct(after[3])}. Spanish falls from ${pct(before[1])} to ${pct(spanish)}.`
      : key === 'longer'
        ? `More steps on Hindi alone. Spanish ends at ${pct(spanish)}, no better than the ${pct(naive[1])} you had.`
        : key === 'freeze'
          ? `Spanish stays at ${pct(spanish)} and Hindi reaches ${pct(after[3])}. In this toy the old features happen to suit the new language.`
          : `Spanish ends at ${pct(spanish)}, Hindi at ${pct(after[3])}.`
  return (
    <>
      <Figure label={`Accuracy before and after ${OPTIONS[key]?.steps ?? STEPS} fine-tuning steps`} caption="The fine-tuning lesson’s toy, trained live in your browser. Its three old languages stand in for English, Spanish and French.">
        <Bars max={1} labelWidth={110} format={pct} items={items} label={`Accuracy per language before and after. ${text}`} />
      </Figure>
      <Result good={key === 'replay' ? true : key === 'freeze' || key === 'lower' ? undefined : false}>{text}</Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your model writes English, Spanish and French well. You fine-tune it on Hindi only, with the learning rate you used for pretraining.</p>
      <p>Hindi works. Spanish, which you did not touch, is now much worse.</p>
    </>
  ),
  ask: 'What should the next run change?',
  options: [
    {
      id: 'replay',
      label: 'Mix old-language audio into every batch',
      verdict: 'right',
      why: (
        <p>
          The encoder is shared, so training on Hindi alone moves it away from what Spanish needs. With old data in every batch, all four languages stay in the loss. The sfs-indic recipe makes 15% of each batch FLEURS speech in Parakeet’s
          25 languages for this reason. The cost is extra compute per step.
        </p>
      ),
      see: [REPLAY, RECIPE],
    },
    {
      id: 'freeze',
      label: 'Freeze the encoder for the whole run',
      verdict: 'partly',
      why: (
        <p>
          A frozen encoder cannot forget, and in this toy it does well. But it cannot adapt either, and a language with new sounds and a new script needs new features. The sfs-indic recipe freezes only for the first 2&nbsp;000 steps, then
          unfreezes with a lower rate.
        </p>
      ),
      see: [FREEZE, UNFREEZE],
    },
    {
      id: 'lower',
      label: 'Use a learning rate ten times smaller',
      verdict: 'partly',
      why: <p>Smaller steps move the encoder less, so Spanish slips less. Nothing in the loss asks the model to keep Spanish, though, and Hindi needs more steps to learn.</p>,
      see: [SMALLER],
    },
    {
      id: 'longer',
      label: 'Train three times longer on Hindi',
      verdict: 'wrong',
      why: <p>More steps on Hindi alone pull the shared weights further toward Hindi. The old languages’ heads still read the encoder the old way, so they do not recover.</p>,
      see: [FORGET, WHY],
    },
  ],
  Figure: Fig,
  takeaway: <p>A model only keeps what its loss keeps asking for. When you add a language, keep showing it the old ones.</p>,
  see: [WHY, REPLAY, RECIPE],
}

export default exercise
