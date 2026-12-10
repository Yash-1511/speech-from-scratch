import { Bars } from '../../lessons/data/_shared/charts'
import { Figure } from '../../ui'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const CAREFUL = see('case-studies/parakeet', 7, 'Read the results carefully')
const SHARED = see('case-studies/closed-models', 5, 'Closed models on a shared leaderboard')
const TWO_AVG = see('case-studies/closed-models', 3, 'One clip, two averages')
const LIKE = see('text/normalization', 8, 'Compare like with like')

/** docs/research/leaderboard.md: the current English average uses nine sets. */
const SETS = ['AMI-Cleaned', 'Earnings22-Cleaned-AA-chunked', 'Gigaspeech-Cleaned', 'SPGISpeech', 'URGENT24', 'Voice Arena Monsoon', 'Voxpopuli-AA-Cleaned', 'Private (scripted)', 'Private (conversational)']

function Fig({ choice }: FigureProps) {
  const sets = choice === 'sets'
  return (
    <>
      <Figure label="English average WER · model card vs leaderboard v1.18.2" caption="The same weights, two numbers.">
        <Bars
          max={8}
          labelWidth={200}
          format={v => v.toFixed(2)}
          items={[
            { key: 'v2c', label: 'parakeet-tdt-0.6b-v2', note: 'model card', value: 6.05, tone: 'mute' },
            { key: 'v2l', label: 'parakeet-tdt-0.6b-v2', note: 'leaderboard today', value: 6.93, tone: 'data' },
            { key: 'v3c', label: 'parakeet-tdt-0.6b-v3', note: 'model card', value: 6.34, tone: 'mute' },
            { key: 'v3l', label: 'parakeet-tdt-0.6b-v3', note: 'leaderboard today', value: 7.04, tone: 'data' },
          ]}
          label="Card and leaderboard averages for Parakeet v2 and v3."
        />
      </Figure>
      {sets && (
        <Figure label="What today’s English average is made of">
          <ul className="pr-sets">
            {SETS.map(s => (
              <li key={s}>{s}</li>
            ))}
            <li className="pr-struck">LibriSpeech, no longer in the default average</li>
            <li className="pr-struck">TED-LIUM, no longer in the default average</li>
          </ul>
        </Figure>
      )}
      <Result good={sets ? true : choice ? false : undefined}>
        {sets ? 'Different test sets, different average. Both numbers are honest for their own sets.' : choice ? 'Look at what the average is taken over.' : 'Both models score about 0.7 to 0.9 worse on today’s leaderboard than on their own cards.'}
      </Result>
      <p className="sx-src">Source: docs/research/leaderboard.md, “The English test sets changed”.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>You are writing a comparison for your team. Parakeet v3’s model card says its English average WER is 6.34. The Open ASR Leaderboard, version 1.18.2, says 7.04 for the same model.</p>
    </>
  ),
  ask: 'Why do the numbers differ?',
  options: [
    {
      id: 'sets',
      label: 'The leaderboard changed the test sets its average is taken over',
      verdict: 'right',
      why: <p>The current English average uses nine sets, including meetings, earnings calls and conversational speech. LibriSpeech and TED-LIUM are no longer in it. Cards quote the older average, so always name the leaderboard version next to a number.</p>,
      see: [CAREFUL],
    },
    {
      id: 'inflated',
      label: 'NVIDIA inflated the model card',
      verdict: 'wrong',
      why: <p>Parakeet v2 moves by about the same amount, and so do other cards. A shift that hits every model at once points to the yardstick, not the models.</p>,
      see: [SHARED],
    },
    {
      id: 'perclip',
      label: 'One averages per clip, the other over the whole set',
      verdict: 'wrong',
      why: <p>That does make numbers differ, and ElevenLabs reports Scribe v3 per clip. Here, though, both numbers come from the same leaderboard method at different times. The test sets changed.</p>,
      see: [TWO_AVG],
    },
    {
      id: 'worse',
      label: 'The model got worse after an update',
      verdict: 'wrong',
      why: <p>The weights on the card are the weights on the leaderboard. Only the test changed. Compare models on one leaderboard version, with one normaliser.</p>,
      see: [LIKE],
    },
  ],
  Figure: Fig,
  takeaway: <p>A WER is only comparable with another WER from the same test sets, normaliser and averaging. Quote the source and the version with every number.</p>,
  see: [CAREFUL, SHARED, LIKE],
}

export default exercise
