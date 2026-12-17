import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { ArrowRight, GitBranch } from 'lucide-react'
import { Controls, Figure, Matrix, Segmented, Slider, TokenRow, usePlayhead, useReducedMotion } from '../../../ui'
import { argmaxRow, BLANK, collapse, fakeProbs, greedy, logAdd, prefixBeamSearch, type Beam } from '../_shared/ctc'
import '../../learning/_shared/learning.css'
import { DecoderMachine } from '../_shared/machines'
import '../_shared/alignment.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'predictGreedy', 'greedy', 'check-greedy', 'beam', 'tryBeam', 'check-width1', 'nearMiss', 'predictLM', 'tryLM', 'cost', 'recap'] as const
type Scene = (typeof SCENES)[number]

const pct = (v: number) => `${Math.round(v * 100)}`
const show = (s: string) => (s === '' ? '(nothing)' : `"${s}"`)

/** Two frames, each 60% blank and 40% "a". */
const TINY_V = [BLANK, 'a']
const TINY = [
  [0.6, 0.4],
  [0.6, 0.4],
]

/** Six frames where the "a" is split over two frames, so greedy drops it. */
const SMALL_V = [BLANK, 'c', 'a', 't']
const SMALL = [
  [0.07, 0.85, 0.04, 0.04],
  [0.55, 0.03, 0.4, 0.02],
  [0.55, 0.02, 0.4, 0.03],
  [0.06, 0.04, 0.05, 0.85],
  [0.9, 0.03, 0.03, 0.04],
  [0.9, 0.04, 0.03, 0.03],
]

/** "the cat sat": the c is a little like an h, and the t of "sat" sounds a little more like a d. */
const SENT_V = [BLANK, ' ', 'a', 'c', 'd', 'e', 'h', 'm', 's', 't']
const SENT_TEXT = 'the cat sat'
const HEARD = [BLANK, ...SENT_TEXT.split('').flatMap(c => [c, BLANK])]
const C_FRAME = 1 + 2 * SENT_TEXT.indexOf('c')
const T_FRAME = 1 + 2 * SENT_TEXT.lastIndexOf('t')
const SENT = fakeProbs(HEARD, SENT_V, { peak: 0.85, seed: 4, overrides: { [C_FRAME]: { c: 0.55, h: 0.35 }, [T_FRAME]: { d: 0.5, t: 0.4 } } })

/** A tiny word bigram language model: P(word | previous word). */
const BIGRAM: Record<string, Record<string, number>> = {
  '<s>': { the: 0.9 },
  the: { cat: 0.3, hat: 0.5, mat: 0.2 },
  cat: { sat: 0.6, sad: 0.05 },
  hat: { sat: 0.6, sad: 0.05 },
}
const UNKNOWN = 0.01
function wordScore(prefix: string) {
  const words = prefix.trim().split(' ')
  const w = words[words.length - 1]
  const prev = words.length > 1 ? words[words.length - 2] : '<s>'
  return Math.log(BIGRAM[prev]?.[w] ?? UNKNOWN)
}
/** Called for every new character. Only a space or the end of the sentence finishes a word, so only those get a score. */
const wordLm = (prefix: string, next: string) => (next === ' ' || next === '</s>' ? wordScore(prefix) : 0)
const lmTotal = (text: string) => {
  let total = 0
  for (let i = 0; i < text.length; i++) if (text[i] === ' ') total += wordScore(text.slice(0, i))
  return total + wordScore(text)
}

export function CtcDecodingStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  useEffect(() => {
    if (scene === 'problem') setReadouts({ greedy: show(collapse(greedy(TINY, TINY_V).path).join('')), best: '"a"', beam: '—', lm: '—' })
    if (scene === 'recap') setReadouts({ greedy: '—', best: '—', beam: '—', lm: '—' })
  }, [scene, setReadouts])

  if (scene === 'problem') return <Tiny playing={playing} stepKey={stepIndex} />
  if (scene === 'myth' || scene === 'predictGreedy') {
    return (
      <div className="ln-scene">
        <Figure label="Six frames · chance of each symbol (%)" caption="Take the top symbol of each column, then collapse. What text comes out?">
          <Matrix data={SMALL_V.map((_, v) => SMALL.map(r => r[v]))} rowLabels={SMALL_V} colLabels={SMALL.map((_, i) => String(i + 1))} range={[0, 1]} showValues format={pct} cellSize={44} label="Six frames of probabilities for blank, c, a and t." />
        </Figure>
      </div>
    )
  }
  if (scene === 'greedy' || scene === 'check-greedy') return <Greedy stepIndex={stepIndex} playing={playing} />
  if (scene === 'beam' || scene === 'tryBeam' || scene === 'check-width1') return <BeamView interactive={scene !== 'beam'} stepIndex={stepIndex} playing={playing} />
  if (scene === 'nearMiss' || scene === 'predictLM') return <NearMiss />
  if (scene === 'tryLM') return <TryLm playing={playing} stepKey={stepIndex} />
  if (scene === 'cost') return <Cost />
  return <Recap playing={playing} stepKey={stepIndex} />
}

function Tiny({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const paths = [
    [BLANK, BLANK],
    ['a', BLANK],
    [BLANK, 'a'],
    ['a', 'a'],
  ]
  const p = (path: string[]) => path.reduce((s, sym, t) => s * TINY[t][TINY_V.indexOf(sym)], 1)
  const pA = paths.filter(x => collapse(x).join('') === 'a').reduce((s, x) => s + p(x), 0)
  return (
    <div className="ln-scene">
      <div className="ln-row">
        <Figure label="Two frames · chance of each symbol (%)">
          <Matrix data={TINY_V.map((_, v) => TINY.map(r => r[v]))} rowLabels={TINY_V} colLabels={['1', '2']} range={[0, 1]} showValues format={pct} cellSize={46} highlight={{ cells: [[0, 0], [0, 1]] }} label="Two frames. Blank 60 percent, a 40 percent, on each." />
        </Figure>
        <Figure label="All four paths, grouped by the text they spell">
          <ul className="al-bars">
            {paths.map(x => (
              <li key={x.join('')} className={collapse(x).join('') === 'a' ? 'is-pick' : ''}>
                <span>
                  {x.join(' ')} → {show(collapse(x).join(''))}
                </span>
                <span className="bar" style={{ width: `${p(x) * 200}%` }} />
                <span className="num">{pct(p(x))}%</span>
              </li>
            ))}
          </ul>
        </Figure>
      </div>
      <DecoderMachine probs={TINY} name="decode" icon={ArrowRight} lanes={[{ text: 'best path: nothing · 36%', tone: 'orange' }, { text: `best text: "a" · ${pct(pA)}%`, tone: 'green' }]} playing={playing} stepKey={stepKey} height={96} label={`Two frames of chances go into the decoder. Two lanes come out: the best single path spells nothing at 36 percent; the best text is "a" at ${pct(pA)} percent.`} />
    </div>
  )
}

function Greedy({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const setReadouts = useReadouts()
  const reduced = useReducedMotion()
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 6000 }))
  const upTo = reduced ? SMALL.length - 1 : Math.min(SMALL.length - 1, Math.floor(t * (SMALL.length + 1)))
  const path = SMALL.slice(0, upTo + 1).map(r => SMALL_V[argmaxRow(r)])
  const text = collapse(path).join('')
  useEffect(() => setReadouts({ greedy: show(text), best: '—', beam: '—', lm: '—' }), [text, setReadouts])
  return (
    <div className="ln-scene">
      <Figure label={`Greedy decoding · frame ${upTo + 1} of ${SMALL.length}`}>
        <Matrix data={SMALL_V.map((_, v) => SMALL.map(r => r[v]))} rowLabels={SMALL_V} colLabels={SMALL.map((_, i) => String(i + 1))} range={[0, 1]} showValues format={pct} cellSize={34} highlight={{ cells: path.map((s, i) => [SMALL_V.indexOf(s), i] as [number, number]) }} label="Six frames of probabilities for blank, c, a and t, with the best symbol of each frame outlined." />
      </Figure>
      <DecoderMachine probs={SMALL} name="greedy" icon={ArrowRight} lanes={[{ text: `top per frame: ${path.join(' ')}`, tone: 'sand' }, { text: `collapsed: ${show(text)}`, tone: upTo === SMALL.length - 1 ? 'orange' : 'blue' }]} playing={playing} stepKey={stepIndex} height={110} label={`Greedy decoding: the top symbol of each frame, ${path.join(' ')}, collapses to ${show(text)}.`} />
    </div>
  )
}

function BeamTable({ beams, kept, letters = true }: { beams: Beam[]; kept: number; letters?: boolean }) {
  return (
    <table className="al-table">
      <thead>
        <tr>
          <th>prefix</th>
          {letters && <th className="num">ends in ∅</th>}
          {letters && <th className="num">ends in letter</th>}
          <th className="num">total</th>
          <th>kept?</th>
        </tr>
      </thead>
      <tbody>
        {beams.map((b, i) => (
          <tr key={b.prefix} className={i === 0 ? 'is-best' : ''} style={{ opacity: i < kept ? 1 : 0.45 }}>
            <td>{show(b.prefix)}</td>
            {letters && <td className="num">{pct(Math.exp(b.pBlank))}%</td>}
            {letters && <td className="num">{pct(Math.exp(b.pLetter))}%</td>}
            <td className="num">{(Math.exp(logAdd(b.pBlank, b.pLetter)) * 100).toFixed(1)}%</td>
            <td>{i < kept ? 'yes' : 'dropped'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function BeamView({ interactive, stepIndex, playing }: { interactive: boolean; stepIndex: number; playing: boolean }) {
  const setReadouts = useReadouts()
  const reduced = useReducedMotion()
  const auto = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 9000, loop: true }))
  const [width, setWidth] = useState<'1' | '2' | '3'>('2')
  const [tSel, setTSel] = useState(SMALL.length - 1)
  const B = interactive ? Number(width) : 2
  const t = interactive ? tSel : reduced ? SMALL.length - 1 : Math.min(SMALL.length - 1, Math.floor(auto * (SMALL.length + 1)))
  const run = useMemo(() => prefixBeamSearch(SMALL, SMALL_V, B), [B])
  const best = run.final[0].prefix
  const g = greedy(SMALL, SMALL_V).text.join('')
  useEffect(() => setReadouts({ greedy: show(g), beam: show(best), best: '"cat"', lm: '—' }), [g, best, setReadouts])
  return (
    <div className="ln-scene">
      <div className="ln-row ln-row-wide">
        <div className="ln-scene">
          <Figure label="The same six frames (%)">
            <Matrix data={SMALL_V.map((_, v) => SMALL.map(r => r[v]))} rowLabels={SMALL_V} colLabels={SMALL.map((_, i) => String(i + 1))} range={[0, 1]} showValues format={pct} cellSize={26} highlight={{ col: t }} label="Six frames of probabilities." />
          </Figure>
          <DecoderMachine
            probs={SMALL}
            name={`beam · width ${B}`}
            icon={GitBranch}
            lanes={run.steps[t].slice(0, Math.max(3, B + 1)).map((b, i) => ({ text: show(b.prefix), tone: i === 0 ? 'green' : 'sand', dim: i >= B }))}
            playing={playing}
            stepKey={`${stepIndex}-${B}`}
            width={320}
            height={112}
            label={`Beam search with width ${B} after frame ${t + 1}: it keeps ${B} prefixes and drops the rest. Greedy says ${show(g)}; beam search ends with ${show(best)}.`}
          />
        </div>
        <Figure label={`After frame ${t + 1} · beam width ${B}`}>
          <BeamTable beams={run.steps[t].slice(0, Math.max(4, B + 2))} kept={B} />
        </Figure>
      </div>
      {interactive && (
        <Controls>
          <Slider label="After frame" min={0} max={SMALL.length - 1} value={tSel} onChange={setTSel} format={v => String(v + 1)} />
          <Segmented
            label="Beam width"
            value={width}
            onChange={setWidth}
            options={[
              { value: '1', label: '1' },
              { value: '2', label: '2' },
              { value: '3', label: '3' },
            ]}
          />
        </Controls>
      )}
    </div>
  )
}

function NearMiss() {
  const setReadouts = useReadouts()
  const g = greedy(SENT, SENT_V).text.join('')
  useEffect(() => setReadouts({ greedy: show(g), best: '"the cat sat"', beam: '—', lm: '—' }), [g, setReadouts])
  const words = g.split(' ')
  const truth = SENT_TEXT.split(' ')
  return (
    <div className="ln-scene">
      <Figure label={`"the cat sat" · ${SENT.length} frames · chance of each symbol`}>
        <Matrix data={SENT_V.map((_, v) => SENT.map(r => r[v]))} rowLabels={SENT_V.map(s => (s === ' ' ? '␣' : s))} colLabels={SENT.map((_, i) => String(i + 1))} range={[0, 1]} cellSize={13} format={pct} highlight={{ cells: [[SENT_V.indexOf('c'), C_FRAME], [SENT_V.indexOf('h'), C_FRAME], [SENT_V.indexOf('t'), T_FRAME], [SENT_V.indexOf('d'), T_FRAME]] }} label="Probabilities over 23 frames for the sentence the cat sat." />
      </Figure>
      <div className="al-pipeline">
        <span className="label">greedy</span>
        <TokenRow tokens={words.map((w, i) => ({ text: w, tone: w === truth[i] ? 'default' : 'error' }))} label={`Greedy output: ${g}.`} />
      </div>
    </div>
  )
}

function TryLm({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const setReadouts = useReadouts()
  const [weight, setWeight] = useState(0)
  const run = useMemo(() => prefixBeamSearch(SENT, SENT_V, 8, wordLm, weight), [weight])
  const top = run.final.slice(0, 3)
  const best = top[0].prefix
  useEffect(() => setReadouts({ greedy: '"the cat sad"', beam: show(best), best: '—', lm: weight.toFixed(2) }), [best, weight, setReadouts])
  return (
    <div className="ln-scene">
      <Figure label={`Beam search, width 8, with a word language model at weight ${weight.toFixed(2)}`}>
        <table className="al-table">
          <thead>
            <tr>
              <th>text</th>
              <th className="num">sound</th>
              <th className="num">language</th>
              <th className="num">total</th>
            </tr>
          </thead>
          <tbody>
            {top.map((b, i) => (
              <tr key={b.prefix} className={i === 0 ? 'is-best' : ''}>
                <td>{show(b.prefix)}</td>
                <td className="num">{logAdd(b.pBlank, b.pLetter).toFixed(2)}</td>
                <td className="num">{lmTotal(b.prefix).toFixed(2)}</td>
                <td className="num">{b.total.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Figure>
      <DecoderMachine probs={SENT} name="beam · width 8" icon={GitBranch} lm={`word LM × ${weight.toFixed(2)}`} lanes={top.slice(0, 3).map((b, i) => ({ text: show(b.prefix), tone: i === 0 ? (b.prefix === SENT_TEXT ? 'green' : 'orange') : 'sand' }))} playing={playing} stepKey={stepKey} height={112} label={`Beam search with a word language model at weight ${weight.toFixed(2)}. The top text is ${show(best)}.`} />
      <Controls>
        <Slider label="Language model weight" min={0} max={2} step={0.05} value={weight} onChange={setWeight} format={v => v.toFixed(2)} />
      </Controls>
    </div>
  )
}

const WIDTHS = [1, 2, 4, 8, 16, 32]

function Cost() {
  const setReadouts = useReadouts()
  const rows = useMemo(() => WIDTHS.map(B => ({ B, text: prefixBeamSearch(SENT, SENT_V, B, wordLm, 0.5).final[0].prefix, work: SENT.length * B * SENT_V.length })), [])
  useEffect(() => setReadouts({ greedy: '—', best: '"the cat sat"', beam: '—', lm: 0.5 }), [setReadouts])
  const max = rows[rows.length - 1].work
  return (
    <div className="ln-scene">
      <Figure label="Beam width against work · language model weight 0.5" caption="Work = frames × beam width × symbols: how many extensions get scored.">
        <ul className="al-bars al-bars-wide">
          {rows.map(r => (
            <li key={r.B} className={r.text === SENT_TEXT ? 'is-pick' : ''}>
              <span>
                width {r.B} · {show(r.text)}
              </span>
              <span className="bar" style={{ width: `${(r.work / max) * 100}%` }} />
              <span className="num">{r.work}</span>
            </li>
          ))}
        </ul>
      </Figure>
    </div>
  )
}

function Recap({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <div className="ln-scene">
      <DecoderMachine probs={SENT} name="beam + LM" icon={GitBranch} lm="word LM × 0.5" lanes={[{ text: '"the cat sat"', tone: 'green' }, { text: '"the hat sat"', tone: 'sand' }, { text: '"the cat sad"', tone: 'sand', dim: true }]} playing={playing} stepKey={stepKey} height={170} label="The full decoder: chances go into beam search, a word language model feeds in from behind, and the best text, the cat sat, comes out on the green lane." />
      <ul className="ln-cards">
        <li>
          <span className="label">Greedy</span>Best symbol per frame, then collapse. Fast. Misses text whose chance is split across paths.
        </li>
        <li>
          <span className="label">Prefix beam search</span>Keep the best few prefixes. Merge paths that spell the same prefix.
        </li>
        <li>
          <span className="label">+ language model</span>Add a weighted score for likely word sequences. Too much weight overrules the sound.
        </li>
      </ul>
    </div>
  )
}
