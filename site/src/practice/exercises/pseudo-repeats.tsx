import { useMemo } from 'react'
import { Cite, Stat, StatRow } from '../../ui'
import { ClipCard } from '../../lessons/data/_shared/ClipCard'
import '../../lessons/data/_shared/shared.css'
import { DEFAULT_FILTERS, makePool, poolStats, rejectReason, type FilterSettings } from '../../lessons/data/_shared/pool'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const BAD = see('data/filtering', 1, 'What bad labels look like')
const RATE = see('data/filtering', 2, 'Characters per second')
const SECOND = see('data/filtering', 6, 'Ask a second model')
const LESS = see('data/filtering', 12, 'Less data, lower WER')
const KEPT = see('data/pseudo-labelling', 9, 'Granary kept 60.7%')
const WORTH = see('data/pseudo-labelling', 11, 'Was it worth throwing data away?')

const OFF: FilterSettings = { ...DEFAULT_FILTERS, hallucination: false, charRate: false, charset: false, agreement: false }
const SETTINGS: Record<string, FilterSettings> = {
  now: OFF,
  halluc: { ...OFF, hallucination: true },
  rate: { ...OFF, charRate: true },
  agree: { ...OFF, agreement: true },
  keep: { ...OFF, lang: false },
}

const pct = (v: number) => `${Math.round(v * 100)}%`

function Fig({ choice }: FigureProps) {
  const pool = useMemo(() => makePool(), [])
  const f = SETTINGS[choice ?? 'now'] ?? OFF
  const s = poolStats(pool, f)
  const badKept = s.kept.filter(c => c.issue === 'loop' || c.issue === 'hallucination').length
  const badAll = pool.filter(c => c.issue === 'loop' || c.issue === 'hallucination').length
  const examples = pool.filter(c => c.issue === 'loop' || c.issue === 'hallucination').slice(0, 3)
  const goodLost = pool.filter(c => c.issue === 'clean' && rejectReason(c, f) !== null).length

  return (
    <>
      <StatRow>
        <Stat value={pct(s.keptSeconds / s.totalSeconds)} label="of the audio kept" />
        <Stat value={pct(s.keptWer)} label="label WER of what you keep" tone={s.keptWer < 0.1 ? 'data' : 'accent'} />
        <Stat value={`${badKept}/${badAll}`} label="looping or invented labels kept" tone={badKept ? 'accent' : 'data'} />
      </StatRow>
      <p className="label">Three labels from the pool, coloured against what was really said</p>
      <ul className="dm-cards pr-clips">
        {examples.map(c => (
          <ClipCard key={c.id} clip={c} reason={rejectReason(c, f)} />
        ))}
      </ul>
      <Result good={choice === 'halluc' ? true : choice === 'agree' || choice === 'rate' ? undefined : choice ? false : undefined}>
        {choice === 'agree'
          ? `Strict, and it works: label WER ${pct(s.keptWer)}. It also throws away ${goodLost} clean clips the teachers worded slightly differently.`
          : `${badKept} bad labels still in the training set${goodLost ? `, ${goodLost} clean clips thrown away` : ''}.`}
      </Result>
      <p className="sx-src">A toy pool of made-up clips from the filtering lesson. Granary’s real numbers: <Cite bare to={['granary:G1', 'granary:G5']} />.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You ran a teacher model over unlabelled audio to make training labels. Spot checks find labels such as “the report the report the report” and “thank you very much” on clips where nobody said it.</p>
      <p>Right now the only check is language ID.</p>
    </>
  ),
  ask: 'Which check do you add?',
  options: [
    {
      id: 'halluc',
      label: 'Flag repeated phrases, very long words and known invented phrases',
      verdict: 'right',
      why: <p>Looping and invented text are the two typical teacher failures, and both are easy to spot from the text alone. Granary flags repeated n-grams, abnormally long words and per-language lists of phrases Whisper is known to invent.</p>,
      see: [BAD, KEPT],
    },
    {
      id: 'agree',
      label: 'Ask a second model and keep only clips where both agree',
      verdict: 'partly',
      why: <p>Two different teachers rarely invent the same text, so agreement is a strong check. It is also strict: it drops good clips where the two models only differ in a word, and it doubles the labelling cost. Granary v2 uses it with a recovery model.</p>,
      see: [SECOND],
    },
    {
      id: 'rate',
      label: 'Drop clips with too many or too few characters per second',
      verdict: 'partly',
      why: <p>A loop crams too much text into its audio, so a character-rate check catches the worst ones. A short invented phrase over a long quiet clip passes, though, so on its own it is not enough.</p>,
      see: [RATE],
    },
    {
      id: 'keep',
      label: 'Keep every label: more data beats cleaner data',
      verdict: 'wrong',
      why: <p>Granary tested this. A model trained on 14k filtered hours matched or beat one trained on 23.5k unfiltered hours, and Granary v2’s high-quality 47% gave lower WER than all of it <Cite to={['granary:G1', 'granary:G5']} />.</p>,
      see: [LESS, WORTH],
    },
  ],
  Figure: Fig,
  takeaway: <p>A teacher model fails in recognisable ways: loops, invented phrases, wrong language, impossible character rates. Cheap text checks remove most of them, and the smaller clean set trains a better model.</p>,
  see: [BAD, KEPT, LESS],
}

export default exercise
