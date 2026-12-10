import { DiffText } from '../../lessons/text/_shared/AlignView'
import { align, chars, counts, words } from '../../lessons/text/_shared/edit'
import { EN_RULES, applyRules } from '../../lessons/text/_shared/normalize'
import '../../lessons/text/_shared/text.css'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const FOUR = see('text/normalization', 1, 'Four right answers')
const RULES = see('text/normalization', 3, 'Apply the rules')
const LIKE = see('text/normalization', 8, 'Compare like with like')
const ADD_UP = see('text/wer', 8, 'Add up before you divide')
const CER_STEP = see('text/wer', 7, 'Count characters instead')

/** [human transcript, model output] */
const PAIRS: [string, string][] = [
  ['Dr. Smith paid $5 for the tickets.', 'doctor smith paid five dollars for the tickets'],
  ['The meeting starts at 3 today.', 'the meeting starts at three today'],
  ['Thank you, everyone!', 'thank you everyone'],
  ['Yes.', 'yes'],
  ["We'll meet on the 2nd floor.", "we'll meet on the second floor"],
  ['Please call Mr. Rao back.', 'please call mister rao back'],
  ['The report was published last week.', 'the report was polished last week'],
]

const ALL = new Set(EN_RULES.map(r => r.id))
const SIMPLE = new Set(['lower', 'punct'])

function scored(on: Set<string> | null, unit: 'word' | 'char' = 'word') {
  const split = unit === 'word' ? words : chars
  let errors = 0
  let n = 0
  const perClip: number[] = []
  const rows = PAIRS.map(([r0, h0]) => {
    const r = on ? applyRules(r0, EN_RULES, on) : r0
    const h = on ? applyRules(h0, EN_RULES, on) : h0
    const c = counts(align(split(r), split(h)))
    errors += c.errors
    n += c.refLength
    perClip.push(c.rate)
    return { r, h, ops: align(words(r), words(h)) }
  })
  return { corpus: errors / n, mean: perClip.reduce((a, b) => a + b, 0) / perClip.length, rows }
}

const pct = (r: number) => `${(r * 100).toFixed(1)}%`
const TRUE_WER = scored(ALL).corpus

function Fig({ choice }: FigureProps) {
  const s = choice === 'all' ? scored(ALL) : choice === 'simple' ? scored(SIMPLE) : choice === 'cer' ? scored(null, 'char') : scored(null)
  const value = choice === 'mean' ? s.mean : s.corpus
  const name = choice === 'cer' ? 'CER, raw text' : choice === 'mean' ? 'Mean of per-clip WER, raw text' : choice === 'all' ? 'WER, both sides normalised' : choice === 'simple' ? 'WER, lowercase and punctuation only' : 'WER, raw text'

  return (
    <>
      <p className="label">Model output, words counted as errors marked</p>
      <ol className="pr-lines">
        {s.rows.map((r, i) => (
          <li key={i}>
            <span className="pr-ref">{r.r}</span>
            <DiffText text={r.h} ops={r.ops} />
          </li>
        ))}
      </ol>
      <div className="pr-bigrow">
        <div>
          <span className="pr-big tabular">{pct(value)}</span>
          <span className="label">{name}</span>
        </div>
        <div>
          <span className="pr-big tabular is-data">{pct(TRUE_WER)}</span>
          <span className="label">Vendor, normalised</span>
        </div>
      </div>
      <Result good={choice === 'all'}>
        {choice === 'all'
          ? 'Same number as the vendor. One real mistake is left: “polished” for “published”.'
          : choice
            ? 'Still far from the vendor. Most of the marked words are the same words written another way.'
            : 'Every marked word except one is a formatting difference, not a recognition error.'}
      </Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>A vendor reports {pct(TRUE_WER)} WER for their model. You run it on the same clips and compare its output with the human transcripts. You get {pct(scored(null).corpus)}.</p>
      <p>The transcripts have capitals, punctuation, digits and “Dr.”. The model writes everything in lowercase words.</p>
    </>
  ),
  ask: 'How do you get a fair number?',
  options: [
    {
      id: 'all',
      label: 'Normalise both sides the same way: abbreviations, numbers, case, punctuation',
      verdict: 'right',
      why: <p>“$5” and “five dollars” are both correct. WER counts them as different words unless one written form is chosen first. Run the same normaliser on the transcript and on the output, then score.</p>,
      see: [RULES, LIKE],
    },
    {
      id: 'simple',
      label: 'Lowercase both sides and strip punctuation, nothing more',
      verdict: 'partly',
      why: <p>Closer, but “3” and “three” still differ, and so do “Dr.” and “doctor”. Your normaliser has to make the same choices as the one behind the number you compare against.</p>,
      see: [FOUR, RULES],
    },
    {
      id: 'mean',
      label: 'Average the WER of each clip instead of the whole set',
      verdict: 'wrong',
      why: <p>That changes the arithmetic, not the text. It also lets a one-word clip such as “Yes.” weigh as much as a long one. Corpus WER adds all errors and all words first, then divides once.</p>,
      see: [ADD_UP],
    },
    {
      id: 'cer',
      label: 'Use CER, which is less strict about word boundaries',
      verdict: 'wrong',
      why: <p>CER still compares “Dr.” with “doctor”, letter by letter. A different metric cannot fix two different written forms.</p>,
      see: [CER_STEP],
    },
  ],
  Figure: Fig,
  takeaway: <p>A WER number means nothing without its normaliser. Normalise reference and output the same way, add up errors over the whole set, and only then compare with someone else's number.</p>,
  see: [FOUR, LIKE, ADD_UP],
}

export default exercise
