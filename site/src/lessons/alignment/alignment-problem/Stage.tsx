import { useEffect, useMemo, useRef, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, FrameStrip, Matrix, PlayButton, Slider, Toggle, TokenRow, usePlayhead, useReducedMotion, FeatureColumns } from '../../../ui'
import { BLANK, fakeProbs, viterbi } from '../_shared/ctc'
import { encoderFrames, LETTER_SPANS, N_FRAMES, oasisSound, SR, TRUTH, WORD } from '../_shared/oasis'
import '../../learning/_shared/learning.css'
import { AlignMachine } from '../_shared/machines'
import '../_shared/alignment.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'predict', 'even', 'check-even', 'tryDraw', 'path', 'count', 'gaps', 'check-blank', 'families', 'forced', 'recap'] as const
type Scene = (typeof SCENES)[number]

const CELL = 16
const SILENCE = -2
const UNSET = -1
/** Which letter of WORD each frame really belongs to, or SILENCE. */
const TRUE_IDX = (() => {
  const out = new Array<number>(N_FRAMES).fill(SILENCE)
  LETTER_SPANS.forEach(([a, b], k) => {
    for (let t = a; t <= b; t++) out[t] = k
  })
  return out
})()
const EVEN_IDX = Array.from({ length: N_FRAMES }, (_, t) => Math.min(WORD.length - 1, Math.floor((t * WORD.length) / N_FRAMES)))
const symOf = (k: number) => (k === SILENCE ? BLANK : k === UNSET ? '' : WORD[k])
const score = (idx: number[]) => idx.filter((k, t) => k === TRUE_IDX[t]).length / N_FRAMES

function rules(idx: number[]) {
  const letters = idx.filter(k => k >= 0)
  const inOrder = letters.every((k, i) => i === 0 || k >= letters[i - 1])
  const allUsed = WORD.every((_, k) => letters.includes(k))
  const allPainted = idx.every(k => k !== UNSET)
  return { inOrder, allUsed, allPainted }
}

export function AlignmentProblemStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const sound = useMemo(oasisSound, [])
  const feats = useMemo(() => encoderFrames(sound), [sound])
  const [painted, setPainted] = useState<number[]>(() => new Array(N_FRAMES).fill(UNSET))
  const [showTruth, setShowTruth] = useState(false)

  useEffect(() => {
    const base = { frames: N_FRAMES, letters: WORD.length }
    if (scene === 'even' || scene === 'check-even') setReadouts({ ...base, right: Math.round(score(EVEN_IDX) * 100) })
    else if (scene === 'tryDraw' || scene === 'path') setReadouts({ ...base, right: Math.round(score(painted) * 100) })
    else if (scene === 'problem') setReadouts({ frames: 400, letters: 12, right: '—' })
    else if (scene !== 'count') setReadouts({ ...base, right: '—' })
  }, [scene, painted, setReadouts])

  const columns = (active?: number) => <FeatureColumns frames={feats} cellWidth={CELL} active={active} label="Log-mel features of the word oasis, one column per 40 millisecond frame." />

  if (scene === 'problem') return <Problem stepIndex={stepIndex} playing={playing} sound={sound} />

  if (scene === 'myth' || scene === 'predict' || scene === 'even' || scene === 'check-even') {
    const reveal = scene === 'even' || scene === 'check-even'
    return (
      <div className="ln-scene">
        <Figure label={`"oasis" · ${N_FRAMES} frames of 40 ms · 5 letters`}>
          <div className="al-scroll">{columns()}</div>
        </Figure>
        <Figure label={reveal && showTruth ? 'Where the sounds really are' : reveal ? 'Even split · orange wires are wrong' : 'Even split · 6 or 7 frames per letter'}>
          {reveal && showTruth ? (
            <AlignMachine frames={TRUTH} letters={WORD} links={TRUE_IDX.map(k => Math.max(-1, k))} centres={LETTER_SPANS.map(([a, b]) => (a + b) / 2)} right={TRUE_IDX.map(() => true)} playing={playing} stepKey={stepIndex} height={136} label="The real alignment: each frame wired to the letter it holds, silence frames unwired." />
          ) : (
            <AlignMachine frames={reveal ? TRUTH : TRUTH.map(() => '')} letters={WORD} links={EVEN_IDX} right={reveal ? EVEN_IDX.map((k, t) => k === TRUE_IDX[t]) : undefined} active={reveal ? -1 : 0} playing={playing} stepKey={stepIndex} height={136} label="An even split: every frame wired to one of the five letters, 6 or 7 frames each. When revealed, green wires are right and orange wires wrong." />
          )}
        </Figure>
        <Controls>
          {reveal && <Toggle label="Show where the sounds really are" checked={showTruth} onChange={setShowTruth} />}
          <PlayButton samples={sound} sampleRate={SR} label="Play oasis" />
        </Controls>
      </div>
    )
  }

  if (scene === 'tryDraw') return <Paint feats={feats} painted={painted} setPainted={setPainted} sound={sound} playing={playing} stepKey={stepIndex} />

  if (scene === 'path') {
    const idx = painted.some(k => k !== UNSET) ? painted : TRUE_IDX
    const own = idx === painted
    const rows = ['·', ...WORD]
    const data = rows.map((_, r) => idx.map(k => ((r === 0 && k === SILENCE) || k === r - 1 ? 1 : 0)))
    const truthCells = TRUE_IDX.map((k, t) => [k === SILENCE ? 0 : k + 1, t] as [number, number])
    const check = rules(idx)
    return (
      <div className="ln-scene">
        <Figure label={own ? 'Your alignment as a path' : 'The real alignment as a path (paint one in step 6 to see yours)'} caption="Rows are letters, columns are frames. A filled cell says: this frame is this letter. Outlined cells are the real answer.">
          <div className="al-tight-matrix">
            <Matrix data={data} rowLabels={rows} colLabels={Array.from({ length: N_FRAMES }, (_, t) => String(t + 1))} range={[0, 1]} highlight={{ cells: truthCells }} cellSize={17} format={v => (v ? 'yes' : 'no')} label="The alignment drawn as a path through a grid of letters by frames." />
          </div>
        </Figure>
        <ul className="ln-cards">
          <li className={check.inOrder ? '' : 'is-active'}>
            <span className="label">{check.inOrder ? '✓ In order' : '✗ Out of order'}</span>Letters come in the order they are written. The path only goes down or stays.
          </li>
          <li className={check.allUsed ? '' : 'is-active'}>
            <span className="label">{check.allUsed ? '✓ Every letter' : '✗ A letter is missing'}</span>Each letter gets at least one frame.
          </li>
          <li className={check.allPainted ? '' : 'is-active'}>
            <span className="label">{check.allPainted ? '✓ Every frame' : '✗ Some frames are empty'}</span>Each frame is a letter or silence.
          </li>
        </ul>
      </div>
    )
  }

  if (scene === 'count') return <Count />

  if (scene === 'gaps' || scene === 'check-blank') return <Gaps />

  if (scene === 'families') {
    return (
      <div className="ln-scene">
        <Figure label="Three ways out" caption="Each one gets around the missing alignment differently. The next five lessons take them one by one.">
          <ul className="ln-cards">
            <li>
              <span className="label">CTC</span>Give every frame a letter or a blank. Add up the chances of every alignment that spells the text.
            </li>
            <li>
              <span className="label">Transducer</span>Walk a grid of frames and letters. At each point, write the next letter or move to the next frame.
            </li>
            <li>
              <span className="label">Encoder-decoder</span>Write the text like a language model. Attention looks back at the audio. No alignment at all.
            </li>
          </ul>
        </Figure>
        <Figure label="CTC: a letter or a blank for every frame">
          <AlignMachine frames={TRUTH} letters={WORD} links={TRUE_IDX.map(k => Math.max(-1, k))} centres={LETTER_SPANS.map(([a, b]) => (a + b) / 2)} active={2} playing={playing} stepKey={stepIndex} height={112} label="Every frame labelled with a letter or a blank, and wired to its letter." />
        </Figure>
      </div>
    )
  }

  if (scene === 'forced') return <Forced feats={feats} playing={playing} stepKey={stepIndex} />

  return (
    <div className="ln-scene">
      <Figure label="The alignment problem">
        <div className="al-scroll">{columns()}</div>
        <AlignMachine frames={TRUTH} letters={WORD} links={TRUE_IDX.map(k => Math.max(-1, k))} centres={LETTER_SPANS.map(([a, b]) => (a + b) / 2)} right={TRUE_IDX.map(() => true)} playing={playing} stepKey={stepIndex} height={150} label="The real alignment of oasis: each frame wired to its letter, silence unwired." />
      </Figure>
    </div>
  )
}

function Problem({ stepIndex, playing, sound }: { stepIndex: number; playing: boolean; sound: Float32Array }) {
  const reduced = useReducedMotion()
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true }))
  const text = 'speech model'.split('')
  const active = reduced ? 4 : Math.floor(t * text.length)
  const W = 640
  const fx = (f: number) => 10 + (f / 400) * (W - 20)
  const lx = (k: number) => 30 + (k / (text.length - 1)) * (W - 60)
  return (
    <div className="ln-scene">
      <Figure label="4 seconds of speech · 400 frames · 12 characters">
        <svg className="ln-svg" viewBox={`0 0 ${W} 190`} role="img" aria-label="Four hundred thin frame marks across the top, twelve characters along the bottom, and faint lines from one character to every frame it could belong to.">
          {Array.from({ length: 400 }, (_, f) => (
            <rect key={f} x={fx(f)} y={20} width={1.1} height={36} fill="var(--ink-mute)" />
          ))}
          <text x={10} y={12} className="ln-tick">400 frames</text>
          {Array.from({ length: 24 }, (_, k) => {
            const f = Math.round((k / 23) * 399)
            return <line key={k} x1={lx(active)} y1={136} x2={fx(f)} y2={58} stroke="var(--tone-orange-ink)" strokeOpacity={0.45} strokeDasharray="3 3" />
          })}
          {text.map((c, k) => (
            <g key={k}>
              <rect x={lx(k) - 15} y={138} width={30} height={34} rx={7} fill={k === active ? 'var(--tone-green-fill)' : 'var(--bg-raised)'} stroke="var(--stroke)" strokeWidth={1.5} />
              <text x={lx(k)} y={160} textAnchor="middle" className="ln-tick" style={{ fontSize: 14, fill: 'var(--ink)' }}>
                {c === ' ' ? '␣' : c}
              </text>
            </g>
          ))}
          <text x={10} y={186} className="ln-tick">12 characters</text>
        </svg>
      </Figure>
      <Controls>
        <PlayButton samples={sound} sampleRate={SR} label="Play a short word" />
        <p className="kit-hint">This lesson's word: "oasis", 31 frames, 5 letters.</p>
      </Controls>
    </div>
  )
}

function Paint({ feats, painted, setPainted, sound, playing, stepKey }: { feats: number[][]; painted: number[]; setPainted: (p: number[]) => void; sound: Float32Array; playing: boolean; stepKey: unknown }) {
  const [brush, setBrush] = useState(0)
  const [active, setActive] = useState<number | undefined>(undefined)
  const dragging = useRef(false)
  useEffect(() => {
    const stop = () => (dragging.current = false)
    window.addEventListener('pointerup', stop)
    return () => window.removeEventListener('pointerup', stop)
  }, [])
  const paint = (t: number) => {
    if (painted[t] === brush) return
    const next = painted.slice()
    next[t] = brush
    setPainted(next)
  }
  const brushes = [{ k: SILENCE, label: '· silence' }, ...WORD.map((c, k) => ({ k, label: `${c}${WORD.filter((x, j) => x === c && j < k).length ? ' (2nd)' : ''}` }))]
  return (
    <div className="ln-scene">
      <Figure label="Draw the alignment · pick a letter, then click or drag across frames">
        <div className="al-scroll">
          <FeatureColumns frames={feats} cellWidth={CELL} active={active} label="Log-mel features of oasis, one column per frame." />
          <div className="kit-frames-row" role="group" aria-label="Your alignment. Each cell is one frame." style={{ touchAction: 'none' }}>
            {painted.map((k, t) => (
              <button
                key={t}
                type="button"
                className={`kit-frame${k === UNSET ? '' : ' al-painted'}`}
                style={{ width: CELL }}
                aria-label={`Frame ${t + 1}: ${k === UNSET ? 'empty' : symOf(k)}`}
                onPointerDown={e => {
                  e.currentTarget.releasePointerCapture(e.pointerId)
                  dragging.current = true
                  paint(t)
                }}
                onPointerEnter={() => {
                  setActive(t)
                  if (dragging.current) paint(t)
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    paint(t)
                  }
                }}
              >
                {k === UNSET ? '' : k === SILENCE ? '·' : WORD[k]}
              </button>
            ))}
          </div>
        </div>
      </Figure>
      <div className="al-palette" role="radiogroup" aria-label="Brush">
        {brushes.map(b => (
          <button key={b.k} type="button" role="radio" aria-checked={brush === b.k} aria-pressed={brush === b.k} className="kit-btn" onClick={() => setBrush(b.k)}>
            {b.label}
          </button>
        ))}
        <button type="button" className="kit-btn" onClick={() => setPainted(new Array(N_FRAMES).fill(UNSET))}>
          Clear
        </button>
        <button type="button" className="kit-btn" onClick={() => setPainted(TRUE_IDX.slice())}>
          Show the answer
        </button>
        <PlayButton samples={sound} sampleRate={SR} label="Play" />
      </div>
      <AlignMachine frames={painted.map(k => (k === UNSET ? '' : symOf(k)))} letters={WORD} links={painted.map(k => (k >= 0 ? k : -1))} right={painted.map((k, t) => k === TRUE_IDX[t])} centres={LETTER_SPANS.map(([a, b]) => (a + b) / 2)} playing={playing} stepKey={stepKey} height={90} label="Your alignment as wires from frames to letters: green wires agree with the real sounds, orange ones do not." />
    </div>
  )
}

function binomial(n: number, k: number) {
  if (k < 0 || k > n) return 0n
  let r = 1n
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i)
  return r
}

function bigText(v: bigint) {
  const s = v.toString()
  if (s.length <= 9) return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `about ${s[0]}.${s[1]} × 10^${s.length - 1}`
}

function Count() {
  const setReadouts = useReadouts()
  const [T, setT] = useState(6)
  const [L, setL] = useState(3)
  const n = binomial(T - 1, L - 1)
  useEffect(() => setReadouts({ frames: T, letters: L, right: '—' }), [T, L, setReadouts])
  const word = Array.from('speech model').slice(0, L).map(c => (c === ' ' ? '␣' : c))
  const listed = n <= 36n ? enumerate(T, L) : []
  return (
    <div className="ln-scene">
      <Figure label={`${T} frames, ${L} letters → ${bigText(n)} ways`} caption="Each way splits the frames into runs, one run per letter, in order. The count is the number of places to put the cuts.">
        {listed.length > 0 ? (
          <ul className="al-paths">
            {listed.map((runs, i) => (
              <li key={i}>{runs.map(k => word[k]).join('')}</li>
            ))}
          </ul>
        ) : (
          <pre className="ln-eq">
            {'ways = choose(frames − 1, letters − 1)\n     = choose('}
            {T - 1}, {L - 1}
            {')\n     = '}
            <span className="hot">{bigText(n)}</span>
          </pre>
        )}
      </Figure>
      <Controls>
        <Slider label="Frames" min={2} max={400} value={T} onChange={v => setT(Math.max(v, L))} />
        <Slider label="Letters" min={1} max={12} value={L} onChange={v => setL(Math.min(v, T))} />
      </Controls>
      <p className="kit-hint">Try 400 frames and 12 letters. That count does not even allow for silence yet.</p>
    </div>
  )
}

function enumerate(T: number, L: number) {
  const out: number[][] = []
  const walk = (path: number[]) => {
    if (path.length === T) {
      if (path[T - 1] === L - 1) out.push(path)
      return
    }
    const last = path[path.length - 1]
    walk([...path, last])
    if (last + 1 < L) walk([...path, last + 1])
  }
  walk([0])
  return out
}

function Gaps() {
  const [blank, setBlank] = useState(false)
  const frames = blank ? ['t', 't', 'o', 'o', BLANK, 'o', 'o', BLANK] : ['t', 't', 't', 'o', 'o', 'o', 'o', 'o']
  return (
    <div className="ln-scene">
      <Figure label={`"too" · 8 frames`} caption={blank ? 'With a "nothing" symbol between them, the two o sounds are clearly two letters.' : 'Five o frames in a row. Is that one o or two? Nothing in the labels says where one ends.'}>
        <FrameStrip frames={frames.map(s => ({ label: s, value: s === BLANK ? 0 : 0.35 }))} cellWidth={36} label="Eight frames labelled with the letters of too." />
        <TokenRow tokens={blank ? ['t', 'o', 'o'] : ['t', 'o']} label="What the labels spell." />
      </Figure>
      <Controls>
        <Toggle label={`Add a "nothing here" symbol (${BLANK})`} checked={blank} onChange={setBlank} />
      </Controls>
      <ul className="ln-cards">
        <li><span className="label">Silence</span>Frames before and after speech, and pauses, belong to no letter.</li>
        <li><span className="label">Double letters</span>Two equal letters in a row need something between them.</li>
        <li><span className="label">The fix</span>A symbol for "no letter here": the <b>blank</b>. CTC is built on it.</li>
      </ul>
    </div>
  )
}

function Forced({ feats, playing, stepKey }: { feats: number[][]; playing: boolean; stepKey: unknown }) {
  const vocab = [BLANK, 'o', 'a', 's', 'i']
  const probs = useMemo(() => fakeProbs(TRUTH, vocab, { peak: 0.55, seed: 7 }), [])
  const best = useMemo(() => viterbi(probs, vocab, WORD), [probs])
  const agree = best.path.filter((s, t) => s === TRUTH[t]).length
  const [showTruth, setShowTruth] = useState(false)
  // Odd states of the blank-extended target are the letters: state 2k + 1 is letter k.
  const links = best.states.map(st => (st % 2 ? (st - 1) / 2 : -1))
  return (
    <div className="ln-scene">
      <Figure label={`Forced alignment · the best path that spells "oasis" · ${agree} of ${N_FRAMES} frames agree`}>
        <div className="al-scroll">
          <FeatureColumns frames={feats} cellWidth={CELL} label="Log-mel features of oasis." />
          <FrameStrip frames={best.path.map((s, t) => ({ label: s, value: probs[t][vocab.indexOf(s)] }))} cellWidth={CELL} caption="Best path · shade = the model's confidence" label="The most likely path that spells oasis, one symbol per frame." />
        </div>
        <AlignMachine frames={best.path} letters={WORD} links={links} right={showTruth ? best.path.map((s, t) => s === TRUTH[t]) : undefined} centres={LETTER_SPANS.map(([a, b]) => (a + b) / 2)} active={showTruth ? -1 : 2} playing={playing} stepKey={stepKey} height={98} label="The best path as wires from frames to letters. With the comparison on, green wires agree with the true sounds and orange ones do not." />
      </Figure>
      <Controls>
        <Toggle label="Compare with the true sounds" checked={showTruth} onChange={setShowTruth} />
      </Controls>
    </div>
  )
}
