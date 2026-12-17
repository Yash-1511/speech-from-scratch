import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, FrameStrip, IsoArrow, IsoBlock, IsoStage, Matrix, Segmented, Slider, Toggle, TokenRow, usePlayhead, useReducedMotion, type Token, FeatureColumns } from '../../../ui'
import { allPaths, BLANK, collapse, ctcAlpha, ctcLogLikelihood, fakeProbs, mergeRepeats, pathLogProb, viterbi } from '../_shared/ctc'
import { encoderFrames, oasisSound, TRUTH } from '../_shared/oasis'
import '../../learning/_shared/learning.css'
import '../_shared/alignment.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'predict', 'rule', 'check-collapse', 'tryEdit', 'blank', 'many', 'probs', 'check-sum', 'lattice', 'tryLattice', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

const tone = (s: string): Token => ({ text: s, tone: s === BLANK ? 'blank' : 'default' })

/** The small example for the probability steps: 8 frames, the word "cat". */
const VOCAB = [BLANK, 'c', 'a', 't']
const HEARD = [BLANK, 'c', 'c', BLANK, 'a', BLANK, 't', BLANK]
const PROBS = fakeProbs(HEARD, VOCAB, { peak: 0.62, seed: 3, overrides: { 4: { a: 0.48, [BLANK]: 0.3 }, 3: { [BLANK]: 0.5, a: 0.3 } } })
const FRAMES8 = HEARD.map((_, t) => String(t + 1))
const pct = (v: number) => `${Math.round(v * 100)}`

const EDIT_PALETTE = [BLANK, 'h', 'e', 'l', 'o']
const EDIT_START = ['h', 'h', 'e', BLANK, 'l', 'l', 'l', 'l', 'o', 'o', BLANK, BLANK]
const GOALS = ['hello', 'helo', 'hole', 'hell', 'oh']

export function CtcStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const sound = useMemo(oasisSound, [])
  const feats = useMemo(() => encoderFrames(sound), [sound])
  const [path, setPath] = useState(EDIT_START)
  const [sel, setSel] = useState(4)

  useEffect(() => {
    if (scene === 'problem' || scene === 'blank' || scene === 'recap') setReadouts({ frames: TRUTH.length, out: collapse(TRUTH).length })
    else if (scene === 'rule' || scene === 'check-collapse') setReadouts({ frames: 12, out: 5 })
    else if (scene === 'myth' || scene === 'predict') setReadouts({ frames: EDIT_START.length })
    else if (scene === 'tryEdit') setReadouts({ frames: path.length, out: collapse(path).length })
    else if (scene === 'lattice') setReadouts({ frames: 8, out: 3, prob: `${(Math.exp(ctcLogLikelihood(PROBS, VOCAB, ['c', 'a', 't'])) * 100).toFixed(2)}%` })
  }, [scene, path, setReadouts])

  if (scene === 'problem' || scene === 'recap') {
    const merged = mergeRepeats(TRUTH)
    return (
      <div className="ln-scene">
        <Figure label={`"oasis" · ${TRUTH.length} frames, one symbol each`} caption={scene === 'problem' ? 'A CTC model writes one symbol for every frame: a letter, or the blank when no letter fits.' : 'Merge repeats, then drop blanks. Thirty-one symbols become five letters.'}>
          <div className="al-scroll">
            <FeatureColumns frames={feats} cellWidth={19} label="Log-mel features of oasis." />
            <FrameStrip frames={TRUTH.map(s => ({ label: s, value: s === BLANK ? 0 : 0.3 }))} cellWidth={19} caption="One symbol per frame" label="One symbol per frame for the word oasis." />
          </div>
        </Figure>
        {scene === 'recap' && (
          <div className="al-pipeline">
            <span className="label">merge repeats</span>
            <TokenRow tokens={merged.map(tone)} label="After merging repeats." />
            <span className="label">drop blanks</span>
            <TokenRow tokens={collapse(TRUTH).map(s => ({ text: s, tone: 'accent' }))} label="After dropping blanks: oasis." />
          </div>
        )}
        {scene === 'problem' && <TokenRow tokens={['o', 'a', 's', 'i', 's']} label="The transcript: five letters." />}
      </div>
    )
  }

  if (scene === 'rule' || scene === 'check-collapse') return <Rule stepIndex={stepIndex} playing={playing} />

  if (scene === 'myth' || scene === 'predict') {
    return (
      <div className="ln-scene">
        <Figure label="Twelve frames with four l's in a row" caption="Four l frames in a row, with no blank between them. How many l's reach the text?">
          <FrameStrip frames={EDIT_START.map(s => ({ label: s, value: s === BLANK ? 0 : 0.3 }))} cellWidth={38} label="Twelve frames: h h e blank l l l l o o blank blank." />
        </Figure>
      </div>
    )
  }

  if (scene === 'tryEdit') {
    const out = collapse(path).join('')
    const setSym = (s: string) => {
      const next = path.slice()
      next[sel] = s
      setPath(next)
      setSel(Math.min(path.length - 1, sel + 1))
    }
    return (
      <div
        className="ln-scene"
        onKeyDown={e => {
          const key = e.key === '0' || e.key === '-' ? BLANK : e.key.toLowerCase()
          if (EDIT_PALETTE.includes(key)) {
            e.preventDefault()
            setSym(key)
          }
        }}
      >
        <Figure label="Edit the frames · click a frame, then pick a symbol" caption="Keys work too: h, e, l, o, and 0 for the blank.">
          <FrameStrip frames={path.map(s => ({ label: s, value: s === BLANK ? 0 : 0.3 }))} active={sel} onSelect={setSel} cellWidth={38} label="Twelve frames, each with one symbol. Select a frame to change it." />
        </Figure>
        <div className="al-palette" role="group" aria-label="Symbols">
          {EDIT_PALETTE.map(s => (
            <button key={s} type="button" className="kit-btn" aria-pressed={path[sel] === s} onClick={() => setSym(s)}>
              {s}
            </button>
          ))}
          <button type="button" className="kit-btn" onClick={() => setPath(EDIT_START)}>
            Reset
          </button>
        </div>
        <div className="al-pipeline">
          <span className="label">merge repeats</span>
          <TokenRow tokens={mergeRepeats(path).map(tone)} label="The frames after merging repeats." />
          <span className="label">drop blanks</span>
          <TokenRow tokens={out ? out.split('').map(s => ({ text: s, tone: 'accent' })) : [{ text: '(nothing)', tone: 'muted' }]} label={`The output: ${out || 'nothing'}.`} />
        </div>
        <ul className="al-paths" aria-label="Goals">
          {GOALS.map(g => (
            <li key={g} className={out === g ? 'is-best' : ''}>
              {out === g ? '✓ ' : ''}make "{g}"
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (scene === 'blank') return <Blank />
  if (scene === 'many') return <Many />
  if (scene === 'probs' || scene === 'check-sum') return <Probs />
  if (scene === 'lattice') return <Lattice stepIndex={stepIndex} playing={playing} />
  if (scene === 'tryLattice') return <TryLattice />
  return <Case />
}

const RULE_PATH = ['h', 'h', 'e', BLANK, 'l', 'l', BLANK, 'l', 'o', 'o', BLANK, BLANK]

function Rule({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true }))
  const stage = reduced ? 2 : Math.min(2, Math.floor(t * 3.4))
  const merged = mergeRepeats(RULE_PATH)
  return (
    <div className="ln-scene">
      <Figure label="The collapse rule, in two moves" caption="Merge runs of the same symbol into one. Then remove every blank.">
        <div className="al-pipeline">
          <span className="label">frames</span>
          <TokenRow tokens={RULE_PATH.map(tone)} showIndex label="The path: h h e blank l l blank l o o blank blank." />
          <span className="label" style={{ opacity: stage >= 1 ? 1 : 0.3 }}>1. merge repeats</span>
          <div style={{ opacity: stage >= 1 ? 1 : 0.15 }}>
            <TokenRow tokens={merged.map(tone)} label="After merging repeats: h e blank l blank l o blank." />
          </div>
          <span className="label" style={{ opacity: stage >= 2 ? 1 : 0.3 }}>2. drop blanks</span>
          <div style={{ opacity: stage >= 2 ? 1 : 0.15 }}>
            <TokenRow tokens={collapse(RULE_PATH).map(s => ({ text: s, tone: 'accent' }))} label="After dropping blanks: hello." />
          </div>
        </div>
      </Figure>
      <p className="ln-verdict">The blank between the two l runs keeps them apart. Without it, "l l l" would merge into one l.</p>
    </div>
  )
}

function Blank() {
  const [peaky, setPeaky] = useState(true)
  const spread = TRUTH
  const spikes = TRUTH.map((s, t) => (s !== BLANK && (t === 0 || TRUTH[t - 1] !== s) ? s : BLANK))
  const p = peaky ? spikes : spread
  return (
    <div className="ln-scene">
      <Figure label={peaky ? 'Each letter on one frame, blanks everywhere else' : 'Each letter held for its whole sound'} caption="Both paths collapse to the same text. The blank lets the model say a letter once and then wait.">
        <FrameStrip frames={p.map(s => ({ label: s, value: s === BLANK ? 0 : 0.6 }))} cellWidth={19} label="One symbol per frame for oasis." />
        <TokenRow tokens={collapse(p).map(s => ({ text: s, tone: 'accent' }))} label="The collapsed text." />
      </Figure>
      <Controls>
        <Toggle label="Letters as short spikes" checked={peaky} onChange={setPeaky} />
      </Controls>
      <ul className="ln-cards">
        <li><span className="label">Job 1</span>Separate double letters: "l ∅ l" is two l's.</li>
        <li><span className="label">Job 2</span>Fill frames that are silence, or between letters.</li>
        <li><span className="label">In practice</span>Trained CTC models put a short spike for each letter and blanks almost everywhere else.</li>
      </ul>
    </div>
  )
}

function Many() {
  const setReadouts = useReadouts()
  const [T, setT] = useState(5)
  const paths = useMemo(() => allPaths(T, VOCAB, ['c', 'a', 't']), [T])
  useEffect(() => setReadouts({ frames: T, out: 3, prob: '—', loss: '—' }), [T, setReadouts])
  return (
    <div className="ln-scene">
      <Figure label={`${paths.length} paths of ${T} frames all spell "cat"`} caption="Every row below is a different alignment. CTC does not pick one. It counts them all.">
        <ul className="al-paths">
          {paths.slice(0, 84).map((p, i) => (
            <li key={i}>{p.join('')}</li>
          ))}
        </ul>
        {paths.length > 84 && <p className="kit-hint">…and {paths.length - 84} more.</p>}
      </Figure>
      <Controls>
        <Slider label="Frames" min={3} max={8} value={T} onChange={setT} hint={`Out of ${(4 ** T).toLocaleString('en-US').replace(/,/g, ' ')} possible paths over ∅, c, a, t.`} />
      </Controls>
    </div>
  )
}

const EXAMPLE_PATHS: Record<string, string[]> = {
  one: [BLANK, 'c', 'c', BLANK, 'a', BLANK, 't', BLANK],
  two: ['c', 'c', 'c', 'a', 'a', 'a', 't', 't'],
  three: [BLANK, BLANK, 'c', 'a', BLANK, BLANK, BLANK, 't'],
}

function Probs() {
  const setReadouts = useReadouts()
  const [which, setWhich] = useState<'one' | 'two' | 'three'>('one')
  const path = EXAMPLE_PATHS[which]
  const lp = pathLogProb(PROBS, VOCAB, path)
  const total = Math.exp(ctcLogLikelihood(PROBS, VOCAB, ['c', 'a', 't']))
  useEffect(() => setReadouts({ frames: 8, out: 3, prob: `${(total * 100).toFixed(2)}%`, loss: '—' }), [total, setReadouts])
  const data = VOCAB.map((_, v) => PROBS.map(row => row[v]))
  const cells = path.map((s, t) => [VOCAB.indexOf(s), t] as [number, number])
  return (
    <div className="ln-scene">
      <Figure label="The model's output: a chance for every symbol at every frame (in %)" caption="Each column adds up to 100. The outlined cells are one path.">
        <Matrix data={data} rowLabels={VOCAB} colLabels={FRAMES8} range={[0, 1]} highlight={{ cells }} showValues format={pct} cellSize={40} label="Probabilities of blank, c, a and t at each of eight frames." />
      </Figure>
      <pre className="ln-eq">
        {`P(path) = ${path.map((s, t) => pct(PROBS[t][VOCAB.indexOf(s)])).join('% × ')}%\n        = `}
        <span className="hot">{(Math.exp(lp) * 100).toFixed(3)}%</span>
        {`\nP("cat") = sum over all paths that spell cat = `}
        <span className="hot">{(total * 100).toFixed(2)}%</span>
      </pre>
      <Controls>
        <Segmented
          label="Path"
          value={which}
          onChange={setWhich}
          options={[
            { value: 'one', label: EXAMPLE_PATHS.one.join('') },
            { value: 'two', label: EXAMPLE_PATHS.two.join('') },
            { value: 'three', label: EXAMPLE_PATHS.three.join('') },
          ]}
        />
      </Controls>
    </div>
  )
}

function alphaDisplay(target: string[], upTo: number) {
  const { alpha, ext } = ctcAlpha(PROBS, VOCAB, target)
  const data = ext.map((_, s) => alpha.map((col, t) => (t > upTo ? 0 : Math.exp(col[s]) / Math.max(...col.map(Math.exp)))))
  return { data, ext, alpha }
}

function Lattice({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 8000 }))
  const upTo = reduced ? 7 : Math.min(7, Math.floor(t * 9))
  const { data, ext } = alphaDisplay(['c', 'a', 't'], upTo)
  return (
    <div className="ln-scene">
      <Figure label={`The CTC lattice for "cat" · frame ${upTo + 1} of 8`} caption="Rows: the target with blanks around each letter. Each cell holds the chance of every path that reaches it. Stronger colour = more likely in its column.">
        <Matrix data={data} rowLabels={ext} colLabels={FRAMES8} range={[0, 1]} highlight={{ col: upTo }} cellSize={30} format={v => v.toFixed(2)} label="The forward lattice for cat filling in one frame at a time." />
      </Figure>
      <ul className="ln-cards">
        <li><span className="label">Stay</span>Repeat the same symbol on the next frame.</li>
        <li><span className="label">Step</span>Move one row down: blank to letter, or letter to blank.</li>
        <li><span className="label">Skip</span>Jump over a blank, but only between two different letters.</li>
      </ul>
    </div>
  )
}

const CANDIDATES = ['cat', 'act', 'at', 'ca', 'tac']

function TryLattice() {
  const setReadouts = useReadouts()
  const [target, setTarget] = useState('cat')
  const [showBest, setShowBest] = useState(true)
  const tgt = target.split('')
  const { data, ext } = alphaDisplay(tgt, 7)
  const best = viterbi(PROBS, VOCAB, tgt)
  const lls = CANDIDATES.map(c => ({ c, ll: ctcLogLikelihood(PROBS, VOCAB, c.split('')) }))
  const mine = lls.find(x => x.c === target)!.ll
  useEffect(() => setReadouts({ frames: 8, out: tgt.length, prob: `${(Math.exp(mine) * 100).toFixed(2)}%`, loss: (-mine).toFixed(2) }), [mine, tgt.length, setReadouts])
  const maxLoss = Math.max(...lls.map(x => -x.ll))
  return (
    <div className="ln-scene">
      <div className="ln-row">
        <Figure label={`Lattice for "${target}"`} caption={showBest ? 'Outlined: the single most likely path that spells this text.' : 'The loss adds up every path, not just the best one.'}>
          <Matrix data={data} rowLabels={ext} colLabels={FRAMES8} range={[0, 1]} highlight={showBest ? { cells: best.states.map((s, t) => [s, t] as [number, number]) } : undefined} cellSize={30} format={v => v.toFixed(2)} label={`The CTC lattice for ${target}.`} />
        </Figure>
        <Figure label="CTC loss = −log P(text) · lower is better" caption="The model heard c, a, t. The right text gets the lowest loss.">
          <ul className="al-bars">
            {lls.map(x => (
              <li key={x.c} className={x.c === target ? 'is-pick' : ''}>
                <span>"{x.c}"</span>
                <span className="bar" style={{ width: `${(-x.ll / maxLoss) * 100}%` }} />
                <span className="num">{(-x.ll).toFixed(2)}</span>
              </li>
            ))}
          </ul>
        </Figure>
      </div>
      <Controls>
        <Segmented label="Target text" value={target} onChange={setTarget} options={CANDIDATES.map(c => ({ value: c, label: c }))} />
        <Toggle label="Show the best path" checked={showBest} onChange={setShowBest} />
      </Controls>
    </div>
  )
}

function Case() {
  const blocks = [
    { label: 'Features', sub: '80 × frames' },
    { label: 'Encoder', sub: 'Conformer' },
    { label: 'Linear', sub: 'one layer' },
    { label: 'Per frame', sub: 'letter or ∅' },
  ]
  const GAP = 3.4
  return (
    <div className="ln-scene">
      <Figure label="A CTC speech model" caption="The encoder turns features into frames. One linear layer scores every token plus the blank on every frame. CTC loss trains it.">
        <IsoStage width={680} height={190} unit={22} origin={[62, 70]} grid={0} label="Features flow into an encoder, a linear layer, and per-frame scores.">
          {blocks.slice(1).map((_, i) => (
            <IsoArrow key={i} from={[i * GAP + 2.4, -i * GAP + 0.3, 0.5]} to={[(i + 1) * GAP + 0.3, -(i + 1) * GAP + 2.4, 0.5]} />
          ))}
          {blocks.map((b, i) => (
            <IsoBlock key={b.label} x={i * GAP} y={-i * GAP} w={2.4} d={2.4} h={1} label={b.label} sublabel={b.sub} tone={i === blocks.length - 1 ? 'accent' : 'paper'} />
          ))}
        </IsoStage>
      </Figure>
      <ul className="ln-cards">
        <li><span className="label">NVIDIA Parakeet</span>Comes in CTC versions at 0.6B and 1.1B parameters, for English.</li>
        <li><span className="label">This course</span><code>sfs.models.CTCModel</code>: an encoder plus one linear layer.</li>
        <li><span className="label">Speed</span>Every frame is scored at once, so decoding is fast.</li>
      </ul>
    </div>
  )
}
