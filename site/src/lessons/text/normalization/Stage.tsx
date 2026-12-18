import { useEffect, useState } from 'react'
import { useFitHeight } from '../../../ui/fit'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Figure, Toggle, TokenRow, usePlayhead, useReducedMotion, DiffText, align, corpusWer, pct, words, codePoints, normalizeText } from '../../../ui'
import { EN_RULES, HI_RULES, applyRules, type Rule } from '../_shared/normalize'
import { NormMachine, RULE_SHORT } from '../_shared/Machine'
import '../_shared/text.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'predict', 'apply', 'check-sides', 'sfs', 'hindi', 'nfc', 'too-far', 'check-nukta', 'compare', 'recap'] as const
type Scene = (typeof SCENES)[number]

export const EN_REF = 'Dr. Smith paid $5 on the 3rd of May.'
export const EN_HYPS = ['Doctor Smith paid five dollars on the third of May.', 'dr smith paid $5 on the 3rd of may', 'Dr Smith paid 5 dollars on the 3rd of May', 'Doctor Smith paid $5.00 on May 3rd.']

// The nukta in "बाज़ार" is written as one code point (U+095B) in the reference and as two (U+091C U+093C) in the first hypothesis.
export const HI_REF = 'डॉ. शर्मा ने बाज़ार में ₹5 दिए।'
export const HI_HYPS = ['डॉ शर्मा ने बाज़ार में ₹५ दिए', 'डॉक्टर शर्मा ने बाज़ार में पाँच रुपये दिए।', 'डॉ. शर्मा ने बाजार में 5 रुपये दिए']
const HI_GLOSS = 'Dr. Sharma paid ₹5 in the market.'

const allOf = (rules: Rule[]) => new Set(rules.map(r => r.id))

/** Corpus WER of the hypotheses against the reference, after the same rules on both sides. */
const scoreAll = (ref: string, hyps: string[], rules: Rule[], on: Set<string>) => corpusWer(hyps.map(h => [applyRules(ref, rules, on), applyRules(h, rules, on)]))

export function NormalizationStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [enOn, setEnOn] = useState<Set<string>>(() => new Set())
  const [hiOn, setHiOn] = useState<Set<string>>(() => new Set())

  const activeRules = scene === 'apply' || scene === 'check-sides' ? enOn : scene === 'hindi' ? hiOn : scene === 'problem' || scene === 'myth' || scene === 'predict' ? new Set<string>() : null
  const rate = scene === 'hindi' ? scoreAll(HI_REF, HI_HYPS, HI_RULES, hiOn) : scoreAll(EN_REF, EN_HYPS, EN_RULES, activeRules ?? enOn)

  useEffect(() => {
    setReadouts({
      rules: activeRules ? activeRules.size : '—',
      wer: activeRules ? pct(rate) : '—',
    })
  }, [scene, activeRules?.size, rate, setReadouts])

  if (scene === 'problem' || scene === 'myth') return <TranscriptTable refText={EN_REF} hyps={EN_HYPS} rules={EN_RULES} on={new Set()} />
  if (scene === 'predict') return <PipelineScene stepIndex={stepIndex} playing={playing} />
  if (scene === 'apply' || scene === 'check-sides') return <ApplyScene rules={EN_RULES} on={enOn} setOn={setEnOn} refText={EN_REF} hyps={EN_HYPS} stepIndex={stepIndex} playing={playing} />
  if (scene === 'sfs') return <SfsScene />
  if (scene === 'hindi') return <ApplyScene rules={HI_RULES} on={hiOn} setOn={setHiOn} refText={HI_REF} hyps={HI_HYPS} gloss={HI_GLOSS} stepIndex={stepIndex} playing={playing} />
  if (scene === 'nfc') return <NfcScene />
  if (scene === 'too-far' || scene === 'check-nukta') return <TooFarScene />
  if (scene === 'compare') return <CompareScene />
  return <RecapScene playing={playing} stepIndex={stepIndex} />
}

/** With `switches`, the rule switches sit above the table and the WER readout carries the total, so the caption is left out. */
function TranscriptTable({ refText, hyps, rules, on, gloss, switches = false }: { refText: string; hyps: string[]; rules: Rule[]; on: Set<string>; gloss?: string; switches?: boolean }) {
  const r = applyRules(refText, rules, on)
  const rows = hyps.map(h => {
    const n = applyRules(h, rules, on)
    const ops = align(words(r), words(n))
    const errors = ops.filter(o => o.op !== 'ok').length
    return { n, ops, rate: errors / words(r).length }
  })
  const total = corpusWer(rows.map(row => [r, row.n]))
  return (
    <Figure label={switches && !gloss ? undefined : `${hyps.length} correct transcripts of one recording${gloss ? ` · "${gloss}"` : ''}`} caption={switches ? undefined : `Every one of them is a correct transcript. Together they score a word error rate of ${pct(total)}.`}>
      <table className={switches ? 'txt-table' : 'txt-table is-big'}>
        <thead>
          <tr>
            <th>Transcript{on.size ? ', after the rules' : ''}</th>
            <th style={{ textAlign: 'right' }}>WER</th>
          </tr>
        </thead>
        <tbody>
          <tr className="is-ref">
            <td>
              <span className="label" style={{ marginRight: 10 }}>Reference</span><span className="txt-text">{r}</span>
            </td>
            <td className="num">—</td>
          </tr>
          {rows.map((row, i) => (
            <tr key={i}>
              <td>
                <DiffText text={row.n} ops={row.ops} />
              </td>
              <td className={`num${row.rate === 0 ? ' is-zero' : ''}`}>{pct(row.rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
  )
}

function ApplyScene({ rules, on, setOn, refText, hyps, gloss, stepIndex, playing }: { rules: Rule[]; on: Set<string>; setOn: (s: Set<string>) => void; refText: string; hyps: string[]; gloss?: string; stepIndex: number; playing: boolean }) {
  const flip = (id: string) => {
    const next = new Set(on)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setOn(next)
  }
  const wer = pct(scoreAll(refText, hyps, rules, on))
  return (
    <div className="txt-scene">
      <NormMachine rules={rules} on={on} wer={wer} onToggle={flip} playing={playing} stepKey={stepIndex} height={94} label={`The reference and the transcripts run through ${rules.length} rule gates; ${on.size} are on. Press a gate to switch it. The scorer reads a word error rate of ${wer}.`} />
      <TranscriptTable refText={refText} hyps={hyps} rules={rules} on={on} gloss={gloss} switches />
      <div className="txt-buttons">
        <span className="kit-hint">Press a gate to switch its rule.</span>
        <button type="button" className="kit-btn" onClick={() => setOn(new Set())}>
          All off
        </button>
        <button type="button" className="kit-btn" onClick={() => setOn(new Set(rules.filter(r => !r.risky).map(r => r.id)))}>
          All safe rules on
        </button>
      </div>
    </div>
  )
}

/** The reference sentence passing through the English rules, one rule at a time. */
function PipelineScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000 })
  const stages = [{ label: 'Written by a person', text: EN_REF }]
  const on = new Set<string>()
  for (const r of EN_RULES) {
    on.add(r.id)
    stages.push({ label: RULE_SHORT[r.id] ?? r.label, text: applyRules(EN_REF, EN_RULES, on) })
  }
  const shown = reduced ? stages.length : Math.min(stages.length, 1 + Math.floor(t * stages.length))
  const lit = new Set(EN_RULES.slice(0, shown - 1).map(r => r.id))
  return (
    <div className="txt-scene">
    <NormMachine rules={EN_RULES} on={lit} wer="?" playing={playing} stepKey={stepIndex} height={108} label={`The gates switch on one at a time: ${lit.size} of ${EN_RULES.length} are on. What the scorer will read is the question.`} />
    <Figure>
      <table className="txt-table">
        <tbody>
          {stages.map((s, i) => (
            <tr key={i} style={{ opacity: i < shown ? 1 : 0.15 }}>
              <td style={{ width: '10em' }}>
                <span className="label">{i === 0 ? s.label : `${i}. ${s.label}`}</span>
              </td>
              <td>
                <span className="txt-text">{s.text}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
    </div>
  )
}

function SfsScene() {
  const [text, setText] = useState("Don't stop—it's Dr. Smith's $5, OK?")
  const out = normalizeText(text)
  return (
    <div className="txt-scene">
      <label className="kit-control-label" htmlFor="norm-in">
        Type any text
      </label>
      <input id="norm-in" className="txt-input" value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
      <Figure label="normalize_text(text)" caption="Case and punctuation are gone. The apostrophes inside words stay. Numbers, symbols and abbreviations are left as they were.">
        <TokenRow tokens={words(out)} showIndex label="The words after sfs normalisation." />
      </Figure>
      <div className="txt-cards">
        <div>
          <span className="label">Words before</span>
          <span className="txt-big">{words(text).length}</span>
        </div>
        <div>
          <span className="label">Words after</span>
          <span className="txt-big">{words(out).length}</span>
        </div>
      </div>
    </div>
  )
}

function NfcScene() {
  const [nfc, setNfc] = useState(false)
  const a = 'बाज़ार'
  const b = 'बाज़ार'
  const show = (s: string) => (nfc ? s.normalize('NFC') : s)
  const same = show(a) === show(b)
  return (
    <div className="txt-scene">
      <div className="txt-pair">
        {[
          { s: a, how: 'Typed with the single letter ज़' },
          { s: b, how: 'Typed as ज, then the nukta dot' },
        ].map(({ s, how }) => (
          <Figure key={how} label={how}>
            <p className="txt-big" lang="hi" style={{ margin: 0, fontSize: '2rem' }}>
              {show(s)}
            </p>
            <TokenRow tokens={codePoints(show(s)).map((c, i) => ({ text: `${Array.from(show(s))[i]} ${c}`, tone: c === 'U+093C' || c === 'U+095B' ? ('accent' as const) : ('default' as const) }))} label={`The code points of ${how}.`} />
          </Figure>
        ))}
      </div>
      <div className="txt-cards">
        <div className={same ? 'is-on' : ''}>
          <span className="label">Does the computer see the same word?</span>
          <span className="txt-big">{same ? 'Yes' : 'No: a substitution'}</span>
        </div>
      </div>
      <Toggle label="Apply Unicode NFC to both" checked={nfc} onChange={setNfc} />
    </div>
  )
}

const MERGES = [
  { a: 'ज़रा', b: 'जरा', meanA: '"a little"', meanB: '"old age"', rule: 'Drop the nukta dot', apply: (s: string) => s.normalize('NFD').replaceAll('़', '').normalize('NFC') },
  { a: "we'll", b: 'well', meanA: '"we will"', meanB: '"in a good way"', rule: 'Remove every apostrophe', apply: (s: string) => s.replace(/'/g, '') },
  { a: 'US', b: 'us', meanA: '"the United States"', meanB: '"we"', rule: 'Lowercase', apply: (s: string) => s.toLowerCase() },
]

function TooFarScene() {
  const [on, setOn] = useState<boolean[]>(MERGES.map(() => false))
  return (
    <div className="txt-scene">
      {MERGES.map((m, i) => {
        const x = on[i] ? m.apply(m.a) : m.a
        const y = on[i] ? m.apply(m.b) : m.b
        const merged = x === y
        return (
          <div key={i} className="txt-cards">
            <div>
              <span className="label">{m.meanA}</span>
              <span className="txt-big">{x}</span>
            </div>
            <div>
              <span className="label">{m.meanB}</span>
              <span className="txt-big">{y}</span>
            </div>
            <div className={merged ? 'is-on' : ''}>
              <Toggle label={m.rule} checked={on[i]} onChange={v => setOn(on.map((o, j) => (j === i ? v : o)))} />
              <p className="kit-hint">{merged ? 'Now equal. A model that wrote the wrong word gets no error.' : 'Different words, kept apart.'}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

const NORMALISERS = [
  { name: 'Lowercase and punctuation only', rules: new Set(['lower', 'punct']) },
  { name: 'All four English rules', rules: allOf(EN_RULES) },
]

function CompareScene() {
  return (
    <div className="txt-scene">
      <Figure label="The same four transcripts, two normalisers" caption="Nothing about the transcripts changed. Only the normaliser did.">
        <div className="txt-cards is-big">
          {NORMALISERS.map(n => {
            const r = scoreAll(EN_REF, EN_HYPS, EN_RULES, n.rules)
            return (
              <div key={n.name}>
                <span className="label">{n.name}</span>
                <span className="txt-big">{pct(r)}</span>
                <br />
                <span className="kit-hint">word error rate</span>
              </div>
            )
          })}
        </div>
      </Figure>
    </div>
  )
}

function RecapScene({ playing, stepIndex }: { playing: boolean; stepIndex: number }) {
  const height = useFitHeight(250)
  return (
    <Figure label="Before you compute an error rate">
      <NormMachine rules={EN_RULES} on={new Set(EN_RULES.map(r => r.id))} wer="7.5%" playing={playing} stepKey={stepIndex} height={height} label="The reference and the four transcripts run through the same four rule gates, all on, and the scorer reads a WER of 7.5 percent." />
      <ol className="txt-align" aria-label="The normalisation steps in order.">
        {['NFC', 'abbreviations', 'numbers', 'lowercase', 'punctuation', 'spaces'].map((s, i) => (
          <li key={s} className="op-ok" style={{ minWidth: 110 }}>
            <span className="ref">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <p className="kit-fig-caption">Run the same rules on the reference and on the model output. Write down which rules you used.</p>
    </Figure>
  )
}
