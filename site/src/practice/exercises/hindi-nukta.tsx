import { DiffText } from '../../lessons/text/_shared/AlignView'
import { align, chars, counts, words } from '../../lessons/text/_shared/edit'
import { NUKTA } from '../../lessons/text/_shared/normalize'
import '../../lessons/text/_shared/text.css'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const TWO_SPELLINGS = see('text/normalization', 6, 'One letter, two spellings')
const HINDI_RULES = see('text/normalization', 5, 'Hindi needs its own rules')
const TOO_MUCH = see('text/normalization', 7, 'Normalising too much')
const CER_STEP = see('text/wer', 7, 'Count characters instead')

/** Letter + nukta (two code points) to the single precomposed code point, the way some keyboards type it. */
const PRECOMPOSED: Record<string, string> = { क: 'क़', ख: 'ख़', ग: 'ग़', ज: 'ज़', ड: 'ड़', ढ: 'ढ़', फ: 'फ़', य: 'य़' }
const precompose = (s: string) => s.replace(new RegExp(`(.)${NUKTA}`, 'g'), (m, c: string) => PRECOMPOSED[c] ?? m)

/** [what the speaker said, what the model wrote]. Both written with letter + nukta, as the old test set was. */
const PAIRS: [string, string][] = [
  [`मुझे ज${NUKTA}रूरी काग${NUKTA}ज${NUKTA} फ${NUKTA}ौरन चाहिए`, `मुझे ज${NUKTA}रूरी काग${NUKTA}ज${NUKTA} फ${NUKTA}ौरन चाहिए`],
  [`यह राज${NUKTA} किसी को मत बताना`, 'यह राज किसी को मत बताना'],
  [`वह बाज${NUKTA}ार से दूध लाया`, `वह बाज${NUKTA}ार से दूध लाया`],
  ['आज मौसम बहुत अच्छा है', 'आज मौसम बहुत अच्छा था'],
  ['बच्चे स्कूल गए', 'बच्चा स्कूल गया'],
]

const nfc = (s: string) => s.normalize('NFC')
const dropNukta = (s: string) => s.normalize('NFD').replaceAll(NUKTA, '').normalize('NFC')

function score(pairs: [string, string][], unit: 'word' | 'char') {
  let errors = 0
  let n = 0
  const rows = pairs.map(([r, h]) => {
    const split = unit === 'word' ? words : chars
    const ops = align(split(r), split(h))
    const c = counts(ops)
    errors += c.errors
    n += c.refLength
    return { ref: r, hyp: h, ops: unit === 'word' ? ops : align(words(r), words(h)) }
  })
  return { rate: errors / n, rows }
}

const pct = (r: number) => `${(r * 100).toFixed(1)}%`

const FRESH = PAIRS.map(([r, h]) => [precompose(r), h] as [string, string])
const OLD_WER = score(PAIRS, 'word').rate
const NEW_WER = score(FRESH, 'word').rate

function Fig({ choice }: FigureProps) {
  const fresh = FRESH
  const old = OLD_WER
  const view =
    choice === 'nfc'
      ? score(fresh.map(([r, h]) => [nfc(r), nfc(h)]), 'word')
      : choice === 'drop'
        ? score(fresh.map(([r, h]) => [dropNukta(r), dropNukta(h)]), 'word')
        : choice === 'cer'
          ? score(fresh, 'char')
          : score(fresh, 'word')
  const metric = choice === 'cer' ? 'CER' : 'WER'
  const verdict =
    choice === 'nfc'
      ? { good: true, text: `Back to ${pct(view.rate)}, the same as before the refresh. Only real mistakes are left.` }
      : choice === 'drop'
        ? { good: false, text: `${pct(view.rate)}: lower than the truth. राज़ (secret) and राज (rule) now count as the same word, so a real mistake vanished.` }
        : choice === 'cer'
          ? { good: false, text: `CER is ${pct(view.rate)}. Smaller, but the fake errors are still counted, one letter at a time.` }
          : choice === 'retrain'
            ? { good: false, text: `Still ${pct(view.rate)}. The model's output did not change, so neither does the score.` }
            : { good: false, text: `Before the refresh: ${pct(old)}. After: ${pct(view.rate)}.` }

  return (
    <>
      <p className="label">Model output, errors marked against the new transcripts</p>
      <ol className="pr-hindi">
        {view.rows.map((r, i) => (
          <li key={i} lang="hi">
            <DiffText text={r.hyp} ops={r.ops} />
          </li>
        ))}
      </ol>
      <table className="pr-table">
        <tbody>
          <tr>
            <td>ज़ in the old transcripts</td>
            <td className="tabular">U+091C U+093C</td>
            <td>two code points</td>
          </tr>
          <tr className={choice === 'nfc' ? '' : 'is-picked'}>
            <td>ज़ in the new transcripts</td>
            <td className="tabular">U+095B</td>
            <td>one code point</td>
          </tr>
        </tbody>
      </table>
      <Result good={verdict.good}>
        {metric} {pct(view.rate)} · {verdict.text}
      </Result>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>
        Your Hindi model scored {pct(OLD_WER)} WER. The test transcripts were then retyped by a new team, and the same model, on the same audio, now scores {pct(NEW_WER)}. You read the marked words and they
        look identical.
      </p>
      <p>Every marked word has a letter with a nukta, the dot under ज़ or फ़.</p>
    </>
  ),
  ask: 'What do you do?',
  options: [
    {
      id: 'nfc',
      label: 'Apply Unicode NFC to the transcripts and the model output before scoring',
      verdict: 'right',
      why: (
        <p>
          ज़ can be typed as one code point or as ज plus a separate nukta. They look the same and compare as different. <b>NFC</b> rewrites both into one standard sequence, so equal letters compare equal. Normalise
          both sides the same way, every time.
        </p>
      ),
      see: [TWO_SPELLINGS, HINDI_RULES],
    },
    {
      id: 'drop',
      label: 'Remove every nukta from both sides',
      verdict: 'partly',
      why: <p>The fake errors go, but so does a real distinction. राज़ means secret and राज means rule. After dropping the dot, the model's real mistake in sentence 2 counts as correct, and your WER is too good.</p>,
      see: [TOO_MUCH],
    },
    {
      id: 'cer',
      label: 'Report CER instead of WER',
      verdict: 'wrong',
      why: <p>CER counts characters, so each fake error costs less. It still counts them. Changing the metric hides the bug instead of fixing it.</p>,
      see: [CER_STEP],
    },
    {
      id: 'retrain',
      label: 'Fine-tune the model on the new transcripts',
      verdict: 'wrong',
      why: <p>The model did not get worse. Its output is the same, only the way the reference is stored changed. Training on it teaches the model to emit one code sequence instead of the other, which is fragile and costs a training run.</p>,
    },
  ],
  Figure: Fig,
  takeaway: <p>Text that looks the same can be stored differently. Normalise with NFC, then with your language's own rules, and apply the same normaliser to references and outputs.</p>,
  see: [TWO_SPELLINGS, HINDI_RULES, TOO_MUCH],
}

export default exercise
