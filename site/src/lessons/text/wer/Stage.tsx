import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, Segmented, TokenRow, usePlayhead, useReducedMotion, AlignView, align, chars, counts, editTable, pct, words, type ErrorCounts, EditGrid } from '../../../ui'
import '../_shared/text.css'
import { WerMachine } from './Machine'
import './wer.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'kinds', 'grid', 'fill', 'check-kinds', 'backtrace', 'myth', 'extra', 'edit', 'check-over', 'cer', 'corpus', 'recap'] as const
type Scene = (typeof SCENES)[number]

export const REF = 'the cat sat on the mat'
export const HYP = 'a big cat sat on mat'
const SHIFTED = 'the cat sat on mat'
const EXTRA = `${REF} and the dog sat on the log too`

const HI_REF = 'मैं घर जा रहा हूँ'
const HI_HYP = 'मै घर जा रहा हु'

export function WerStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [ref, setRef] = useState(REF)
  const [hyp, setHyp] = useState(HYP)
  const [unit, setUnit] = useState<'word' | 'char'>('word')
  const [lang, setLang] = useState<'en' | 'hi'>('hi')

  const pair = scene === 'edit' || scene === 'check-over' ? [ref, hyp] : scene === 'problem' ? [REF, SHIFTED] : scene === 'cer' ? (lang === 'hi' ? [HI_REF, HI_HYP] : [REF, HYP]) : [REF, HYP]
  const split = scene === 'cer' && unit === 'char' ? chars : words
  const c = useMemo(() => counts(align(split(pair[0]), split(pair[1]))), [pair[0], pair[1], split])

  useEffect(() => {
    const show = scene !== 'grid' && scene !== 'extra' && scene !== 'corpus' && scene !== 'recap'
    setReadouts({
      s: show ? c.substitutions : '—',
      d: show ? c.deletions : '—',
      i: show ? c.insertions : '—',
      wer: show ? pct(c.rate) : '—',
    })
  }, [scene, c, setReadouts])

  if (scene === 'problem') return <ProblemScene />
  // The myth step shows the 50% example, where WER still looks like a share of words.
  if (scene === 'kinds' || scene === 'myth') return <KindsScene stepIndex={stepIndex} playing={playing} />
  if (scene === 'grid') return <GridIntro />
  if (scene === 'fill' || scene === 'check-kinds') return <FillScene stepIndex={stepIndex} playing={playing} />
  if (scene === 'backtrace') return <BacktraceScene stepIndex={stepIndex} playing={playing} />
  if (scene === 'extra') return <ExtraScene />
  if (scene === 'edit' || scene === 'check-over') return <EditScene refText={ref} setRef={setRef} hyp={hyp} setHyp={setHyp} c={c} />
  if (scene === 'cer') return <CerScene unit={unit} setUnit={setUnit} lang={lang} setLang={setLang} />
  if (scene === 'corpus') return <CorpusScene />
  return <RecapScene stepIndex={stepIndex} playing={playing} />
}

function ProblemScene() {
  const r = words(REF)
  const h = words(SHIFTED)
  const wrongByPosition = r.filter((w, i) => h[i] !== w).length
  const real = counts(align(r, h))
  return (
    <div className="txt-scene">
      <Figure label="Compare word 1 with word 1, word 2 with word 2…" caption={`The model left out one "the". Every word after it shifts, so position by position ${wrongByPosition} of ${r.length} words look wrong.`}>
        <TokenRow tokens={r.map(w => ({ text: w }))} showIndex label="The reference words." />
        <TokenRow tokens={r.map((_, i) => ({ text: h[i] ?? '·', tone: h[i] === r[i] ? 'default' : 'error' }))} label="The model words at the same positions. Mismatches are struck through." />
      </Figure>
      <div className="txt-cards">
        <div>
          <span className="label">Wrong by position</span>
          <span className="txt-big">{wrongByPosition}</span>
        </div>
        <div className="is-on">
          <span className="label">Mistakes the model made</span>
          <span className="txt-big">{real.errors}</span>
        </div>
      </div>
    </div>
  )
}

function Legend() {
  return (
    <p className="txt-legend">
      <span>
        <b>S</b> substitution: a wrong word
      </span>
      <span>
        <b>D</b> deletion: a word left out
      </span>
      <span>
        <b>I</b> insertion: an extra word
      </span>
    </p>
  )
}

function KindsScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const ops = align(words(REF), words(HYP))
  const c = counts(ops)
  return (
    <div className="txt-scene">
      <WerMachine c={c} n={words(REF).length} playing={playing} stepKey={stepIndex} height={170} label="The teal reference and the blue model output go into the aligner, which drops each mistake into an orange bin: 1 substitution, 1 deletion, 1 insertion. WER 50%." />
      <Figure label="Reference on top, model output below · each column is a match or one of three mistakes">
        <AlignView ops={ops} label="The reference and hypothesis aligned word by word." />
      </Figure>
      <p className="wer-formula">
        WER = (S + D + I) / N = (1 + 1 + 1) / 6 = <b>50%</b>
      </p>
    </div>
  )
}

function GridIntro() {
  const r = words(REF)
  const h = words(HYP)
  const D = editTable(r, h)
  return (
    <div className="txt-scene">
      <Figure label="The edit-distance grid" caption="Down the side: the reference. Across the top: the model output. The first row and column count up: turning nothing into 3 words takes 3 insertions.">
        <div className="wer-big">
          <EditGrid refTokens={r} hypTokens={h} D={D} filled={0} active={[2, 2]} label="An empty edit distance grid. Only the first row and column are filled." />
        </div>
      </Figure>
      <p className="kit-hint">The marked cell will hold the fewest edits that turn "the cat" into "a big".</p>
    </div>
  )
}

function FillScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const r = words(REF)
  const h = words(HYP)
  const D = editTable(r, h)
  const total = r.length * h.length
  const t = usePlayhead({ key: stepIndex, playing, duration: total * 650 })
  const filled = reduced ? total : Math.min(total, Math.floor(t * total) + 1)
  const k = filled - 1
  const i = Math.floor(k / h.length) + 1
  const j = (k % h.length) + 1
  const same = r[i - 1] === h[j - 1]
  const options = [
    { label: same ? `Diagonal: "${r[i - 1]}" = "${h[j - 1]}", free` : `Diagonal: swap "${r[i - 1]}" for "${h[j - 1]}"`, value: D[i - 1][j - 1] + (same ? 0 : 1), calc: `${D[i - 1][j - 1]} + ${same ? 0 : 1}` },
    { label: `From above: delete "${r[i - 1]}"`, value: D[i - 1][j] + 1, calc: `${D[i - 1][j]} + 1` },
    { label: `From the left: insert "${h[j - 1]}"`, value: D[i][j - 1] + 1, calc: `${D[i][j - 1]} + 1` },
  ]
  const best = Math.min(...options.map(o => o.value))
  return (
    <div className="txt-scene">
      <Figure label={`Cell ${filled} of ${total} · row "${r[i - 1]}", column "${h[j - 1]}"`}>
        <EditGrid refTokens={r} hypTokens={h} D={D} filled={filled} active={reduced ? undefined : [i, j]} label="The edit distance grid filling one cell at a time." />
      </Figure>
      {!reduced && (
        <div className="wer-calc" aria-live="polite">
          {options.map(o => (
            <div key={o.label} className={o.value === best ? 'is-best' : ''}>
              <span className="label">{o.label}</span>
              {o.calc} = <b>{o.value}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function BacktraceScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const r = words(REF)
  const h = words(HYP)
  const D = editTable(r, h)
  const ops = align(r, h, D)
  const t = usePlayhead({ key: stepIndex, playing, duration: ops.length * 700 })
  // Walk from the bottom-right corner back to the top-left.
  const walked = reduced ? ops.length : Math.min(ops.length, Math.floor(t * ops.length) + 1)
  const shownOps = ops.slice(ops.length - walked)
  return (
    <div className="txt-scene">
      <Figure label={`The answer is in the corner: ${D[r.length][h.length]} edits`}>
        <div className="wer-side">
          <EditGrid refTokens={r} hypTokens={h} D={D} path={shownOps} label="The finished grid with the backtrace path marked from the bottom right corner to the top left." />
          <AlignView ops={ops} active={ops.length - walked} label="The alignment recovered by the backtrace." />
        </div>
      </Figure>
      <Legend />
    </div>
  )
}

/** The predict step: a copy of the reference with words added, and no rate shown yet. */
function ExtraScene() {
  const r = words(REF)
  const h = words(EXTRA)
  return (
    <div className="txt-scene">
      <Figure label={`${r.length} reference words · the model wrote ${h.length}`} caption={`Every reference word is there. Then come ${h.length - r.length} words nobody said.`}>
        <AlignView ops={align(r, h)} label="The reference aligned with an output that copies it and then adds extra words." />
      </Figure>
      <Legend />
    </div>
  )
}

function EditScene({ refText, setRef, hyp, setHyp, c }: { refText: string; setRef: (s: string) => void; hyp: string; setHyp: (s: string) => void; c: ErrorCounts }) {
  const r = words(refText)
  const h = words(hyp)
  const D = editTable(r, h)
  const ops = align(r, h, D)
  const big = r.length * h.length > 150
  return (
    <div className="txt-scene">
      <div className="txt-pair">
        <div>
          <label className="kit-control-label" htmlFor="wer-ref">
            Reference
          </label>
          <input id="wer-ref" className="txt-input" value={refText} onChange={e => setRef(e.target.value)} spellCheck={false} />
        </div>
        <div>
          <label className="kit-control-label" htmlFor="wer-hyp">
            Model output: edit me
          </label>
          <input id="wer-hyp" className="txt-input" value={hyp} onChange={e => setHyp(e.target.value)} spellCheck={false} />
        </div>
      </div>
      <div className={big ? undefined : 'wer-side'}>
        {!big && <EditGrid refTokens={r} hypTokens={h} D={D} path={ops} label="The edit distance grid for your sentences, with the backtrace path." />}
        <AlignView ops={ops} label="Your sentences aligned word by word." />
      </div>
      <Controls>
        <p className="wer-formula" aria-live="polite">
          WER = ({c.substitutions} + {c.deletions} + {c.insertions}) / {c.refLength} = <b>{pct(c.rate)}</b>
        </p>
        <button type="button" className="kit-btn" onClick={() => setHyp(EXTRA)}>
          Add extra words
        </button>
        <button type="button" className="kit-btn" onClick={() => { setRef(REF); setHyp(HYP) }}>
          Reset
        </button>
      </Controls>
    </div>
  )
}

function CerScene({ unit, setUnit, lang, setLang }: { unit: 'word' | 'char'; setUnit: (u: 'word' | 'char') => void; lang: 'en' | 'hi'; setLang: (l: 'en' | 'hi') => void }) {
  const [r, h] = lang === 'hi' ? [HI_REF, HI_HYP] : [REF, HYP]
  const split = unit === 'char' ? chars : words
  const ops = align(split(r), split(h))
  const c = counts(ops)
  const other = counts(align((unit === 'char' ? words : chars)(r), (unit === 'char' ? words : chars)(h)))
  return (
    <div className="txt-scene">
      <Figure label={`${lang === 'hi' ? 'Hindi: "I am going home"' : 'English'} · ${unit === 'word' ? 'words' : 'characters'}`} caption={lang === 'hi' ? 'The model dropped the nasal dot in "मैं" and wrote "हूँ" with a short vowel and no nasal mark. Two words are wrong, but only three characters.' : 'Spaces count as characters too.'}>
        <AlignView ops={ops} label={`The sentences aligned by ${unit}.`} />
      </Figure>
      <div className="txt-cards">
        <div className={unit === 'word' ? 'is-on' : ''}>
          <span className="label">WER · words</span>
          <span className="txt-big">{pct(unit === 'word' ? c.rate : other.rate)}</span>
        </div>
        <div className={unit === 'char' ? 'is-on' : ''}>
          <span className="label">CER · characters</span>
          <span className="txt-big">{pct(unit === 'char' ? c.rate : other.rate)}</span>
        </div>
      </div>
      <Controls>
        <Segmented
          label="Count"
          value={unit}
          onChange={setUnit}
          options={[
            { value: 'word', label: 'Words (WER)' },
            { value: 'char', label: 'Characters (CER)' },
          ]}
        />
        <Segmented
          label="Example"
          value={lang}
          onChange={setLang}
          options={[
            { value: 'hi', label: 'Hindi' },
            { value: 'en', label: 'English' },
          ]}
        />
      </Controls>
    </div>
  )
}

const CORPUS: [string, string][] = [
  ['yes please', 'yes'],
  ['the meeting moved to thursday afternoon because the room on the second floor was booked by another team', 'the meeting moved to thursday afternoon because the room on the second floor was booked by another team'],
  ['send the report to priya before lunch', 'send the report to priya before lunch'],
]

function CorpusScene() {
  const rows = CORPUS.map(([r, h]) => ({ r, h, c: counts(align(words(r), words(h))) }))
  const meanOfRates = rows.reduce((s, x) => s + x.c.rate, 0) / rows.length
  const errors = rows.reduce((s, x) => s + x.c.errors, 0)
  const n = rows.reduce((s, x) => s + x.c.refLength, 0)
  return (
    <div className="txt-scene">
      <Figure label="Three clips from one test set">
        <table className="txt-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th style={{ textAlign: 'right' }}>Words</th>
              <th style={{ textAlign: 'right' }}>Errors</th>
              <th style={{ textAlign: 'right' }}>WER</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x, i) => (
              <tr key={i}>
                <td className="txt-text">{x.r}</td>
                <td className="num">{x.c.refLength}</td>
                <td className="num">{x.c.errors}</td>
                <td className="num">{pct(x.c.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Figure>
      <div className="txt-cards">
        <div>
          <span className="label">Average of the three rates</span>
          <span className="txt-big">{pct(meanOfRates)}</span>
        </div>
        <div className="is-on">
          <span className="label">
            Corpus WER: {errors} errors / {n} words
          </span>
          <span className="txt-big">{pct(errors / n)}</span>
        </div>
      </div>
    </div>
  )
}

function RecapScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const ops = align(words(REF), words(HYP))
  return (
    <div className="txt-scene">
      <WerMachine c={counts(ops)} n={words(REF).length} playing={playing} stepKey={stepIndex} height={138} label="The whole scorer: reference and output into the aligner, one orange bin each for S, D and I, and a WER of 50%." />
      <div className="wer-side">
        <EditGrid refTokens={words(REF)} hypTokens={words(HYP)} D={editTable(words(REF), words(HYP))} path={ops} label="The finished grid with its backtrace." />
        <AlignView ops={ops} label="The alignment." />
      </div>
    </div>
  )
}
