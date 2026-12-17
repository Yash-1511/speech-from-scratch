import { Cite, Figure, Table } from '../../ui'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const TWO = see('build/evaluate', 1, 'One model, two numbers')
const CORPUS = see('build/evaluate', 3, 'Count over the whole set')
const WINNER = see('build/evaluate', 8, 'Change the normaliser, change the winner')
const FAIR = see('build/evaluate', 11, 'Compare fairly')
const THREE = see('build/evaluate', 10, 'Three clips rank nothing')
const HINDI = see('case-studies/indic', 10, 'The Hindi leaderboard')

interface Row {
  what: string
  yours: string
  board: string
  fair: string
  /** The leaderboard number and yours differ in this respect. */
  differs: boolean
}

const ROWS: Row[] = [
  { what: 'Model', yours: 'sfs-indic', board: 'IndicConformer-600M', fair: 'IndicConformer-600M', differs: false },
  { what: 'Hindi WER', yours: '5.8 (illustrative)', board: '8.78', fair: 'run evaluate.py', differs: false },
  { what: 'Test set', yours: 'FLEURS Hindi test', board: 'Voice Arena Monsoon and Private', fair: 'FLEURS Hindi test', differs: true },
  { what: 'Normaliser', yours: 'sfs.text.normalize_text', board: 'the leaderboard’s own', fair: 'sfs.text.normalize_text', differs: true },
  { what: 'Who ran it', yours: 'you', board: 'the leaderboard', fair: 'you, same clips', differs: true },
]

function Fig({ choice }: FigureProps) {
  const fair = choice === 'same'
  const text = fair
    ? 'Now both numbers come from the same clips, the same normaliser and the same formula. Whichever wins, the gap means something.'
    : choice === 'more'
      ? 'More FLEURS clips make your own number steadier. The leaderboard number is still on different sets.'
      : 'Your number and the leaderboard’s differ in test set, normaliser and who ran them. The 3-point gap can come from any of those.'
  return (
    <>
      <Figure label="What each number belongs to" caption="A WER belongs to a model, a test set, a normaliser and a formula. Entries in accent differ from yours.">
        <Table
          rows={ROWS}
          rowKey={r => r.what}
          label="Your number and the leaderboard number, side by side."
          columns={[
            { key: 'what', label: '', cell: r => r.what },
            { key: 'yours', label: 'Your number', cell: r => r.yours },
            fair ? { key: 'fair', label: 'Fair baseline', cell: r => r.fair } : { key: 'board', label: 'Leaderboard v1.18.2', cell: r => <span className={r.differs ? 'pr-differs' : undefined}>{r.board}</span> },
          ]}
        />
      </Figure>
      <Result good={fair ? true : choice === 'more' ? undefined : false}>{text}</Result>
      <p className="sx-src">8.78 and the Hindi test sets: <Cite bare to={['leaderboard:L1']} />. The sfs-indic number is made up for this scenario.</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your fine-tuned sfs-indic model scores 5.8 WER on FLEURS Hindi test. The Open ASR Leaderboard lists IndicConformer-600M, the best open Hindi model, at 8.78.</p>
      <p>Your team wants to announce that sfs-indic beats it by 3 points.</p>
    </>
  ),
  ask: 'What do you do before anyone writes that sentence?',
  options: [
    {
      id: 'same',
      label: 'Run IndicConformer yourself on the same clips, with the same normaliser and formula',
      verdict: 'right',
      why: (
        <p>
          The leaderboard’s Hindi tab averages Voice Arena Monsoon and Voice Arena Private, not FLEURS. A published number joins your table only with the same test set, normaliser and formula. So <code>evaluate.py</code> runs the
          baselines itself and prints published numbers underneath, as context.
        </p>
      ),
      see: [FAIR, HINDI],
    },
    {
      id: 'more',
      label: 'Score more FLEURS clips first',
      verdict: 'partly',
      why: <p>A good habit: on a small set one word can be the whole gap. But even thousands of FLEURS words give a number on FLEURS, and 8.78 is on other sets.</p>,
      see: [THREE],
    },
    {
      id: 'perclip',
      label: 'Average the WER of each clip, to match the leaderboard',
      verdict: 'wrong',
      why: <p>The course reports corpus WER: sum the errors, sum the words, divide once. Changing the formula is one more way to make the two numbers differ.</p>,
      see: [CORPUS],
    },
    {
      id: 'announce',
      label: 'Announce it: a lower WER is a lower WER',
      verdict: 'wrong',
      why: <p>Parakeet v3 reads 6.34 on its card and 7.04 on the leaderboard with the same weights. Change the test set or the normaliser and the winner can change.</p>,
      see: [TWO, WINNER],
    },
  ],
  Figure: Fig,
  takeaway: <p>Run the baselines yourself on your own clips. Quote other people’s numbers only as context, with their test set and version.</p>,
  see: [TWO, WINNER, FAIR],
}

export default exercise
