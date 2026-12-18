import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, FrameStrip, IsoBadge, IsoBlock, IsoBounds, IsoStage, Matrix, Segmented, Slider, Toggle, TokenRow, usePlayhead, useReducedMotion, type Token } from '../../../ui'
import { decode, FRAME_S, frameEnergy, languageGuess, N_FRAMES, prompt, type AudioKind, type DecodeStep, type PromptOptions } from './decoder'
import '../../learning/_shared/learning.css'
import { EncDecMachine } from '../_shared/machines'
import '../_shared/alignment.css'
import './encoder-decoder.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'parts', 'myth', 'predict', 'hallucinate', 'check-silence', 'prompt', 'tryDecode', 'cross', 'timestamps', 'window', 'compare', 'check-ways', 'recap'] as const
type Scene = (typeof SCENES)[number]

const CELL = 22
const special = (t: string) => t.startsWith('<') && t.endsWith('>')
const toTokens = (ts: string[], active?: number): Token[] => ts.map((t, i) => ({ text: t.trim() || t, tone: i === active ? 'accent' : special(t) ? 'data' : 'default' }))
const text = (steps: DecodeStep[]) => steps.filter(s => !s.special).map(s => s.token).join('').trim()
const DEFAULTS: PromptOptions = { timestamps: false, task: 'transcribe', noSpeechCheck: false }

function Frames({ kind, attention, label }: { kind: AudioKind; attention?: number[]; label: string }) {
  const energy = frameEnergy(kind)
  const max = attention ? Math.max(...attention) : 1
  return <FrameStrip frames={(attention ?? energy).map(v => ({ value: Math.min(1, v / max) }))} cellWidth={CELL} caption={label} label={attention ? 'Encoder frames shaded by how much the decoder looks at each one.' : 'Encoder frames shaded by loudness.'} />
}

export function EncoderDecoderStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [opts, setOpts] = useState<PromptOptions>(DEFAULTS)
  const [kind, setKind] = useState<AudioKind>('speech')
  const [k, setK] = useState(0)
  const silenceScene = scene === 'hallucinate' || scene === 'check-silence'
  const audio: AudioKind = silenceScene ? kind : 'speech'
  const steps = useMemo(() => decode(audio, opts), [audio, opts])
  useEffect(() => setK(0), [audio, opts])

  useEffect(() => {
    if (scene === 'myth' || scene === 'tryDecode' || silenceScene) setReadouts({ step: k, out: `"${text(steps.slice(0, k))}"`, frames: N_FRAMES })
    else setReadouts({ step: '—', out: '—', frames: N_FRAMES })
  }, [scene, k, steps, setReadouts])

  if (scene === 'problem') return <Problem />
  if (scene === 'parts') return <Parts playing={playing} stepKey={stepIndex} />
  if (scene === 'prompt') return <Prompt opts={opts} setOpts={setOpts} />
  if (scene === 'predict') {
    return (
      <div className="ln-scene">
        <Figure label={`${N_FRAMES} encoder frames of silence`}>
          <Frames kind="silence" label={`${N_FRAMES} encoder frames · shade = loudness`} />
        </Figure>
        <EncDecMachine tokens={['?', '?', '?']} written={0} choice="next token?" playing={playing} stepKey={stepIndex} height={170} label="The encoder reads 24 frames of silence; the decoder is about to write its first token." />
      </div>
    )
  }
  if (scene === 'myth' || scene === 'tryDecode' || silenceScene) {
    const p = prompt(opts)
    const written = steps.slice(0, k).map(s => s.token)
    const cur = steps[Math.min(k, steps.length - 1)]
    const finished = k >= steps.length
    return (
      <div className="ln-scene ed-decode">
        <Figure>
          <Frames kind={audio} label={`${N_FRAMES} encoder frames · shade = loudness`} />
          {!finished && <Frames kind={audio} attention={cur.attention} label="Cross-attention for this step · shade = how much it looks there" />}
        </Figure>
        <div className="al-pipeline">
          <span className="label">input so far</span>
          <TokenRow tokens={toTokens([...p, ...written])} label="The decoder's input: the prompt and the tokens written so far." />
          <span className="label">next token</span>
          {finished ? (
            <p className="kit-hint">Done. Text: "{text(steps)}"</p>
          ) : (
            <ul className="al-bars">
              {cur.candidates.slice(0, silenceScene ? 2 : 3).map((c, i) => (
                <li key={c.token} className={i === 0 ? 'is-pick' : ''}>
                  <span>"{c.token}"</span>
                  <span className="bar" style={{ width: `${c.p * 100}%` }} />
                  <span className="num">{Math.round(c.p * 100)}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="ln-buttons">
          <button type="button" className="kit-btn" onClick={() => setK(Math.min(steps.length, k + 1))} disabled={finished}>
            Write the next token
          </button>
          <button type="button" className="kit-btn" onClick={() => setK(Math.max(0, k - 1))} disabled={k === 0}>
            Back
          </button>
          <button type="button" className="kit-btn" onClick={() => setK(steps.length)}>
            Write it all
          </button>
          {scene === 'tryDecode' && <Toggle label="Timestamps" checked={opts.timestamps} onChange={v => setOpts({ ...opts, timestamps: v })} />}
          {silenceScene && <Toggle label="Silence only" checked={kind === 'silence'} onChange={v => setKind(v ? 'silence' : 'speech')} />}
          {silenceScene && <Toggle label="No-speech check" checked={opts.noSpeechCheck} onChange={v => setOpts({ ...opts, noSpeechCheck: v })} />}
        </div>
        {silenceScene && audio === 'silence' && finished && (
          <p className="ln-verdict" aria-live="polite">
            {opts.noSpeechCheck ? 'The decoder said "no speech" and stopped.' : 'No speech, yet a fluent sentence: attention spread flat over empty frames.'}
          </p>
        )}
      </div>
    )
  }
  if (scene === 'cross') return <Cross />
  if (scene === 'timestamps') return <Timestamps />
  if (scene === 'window') return <Windows />
  if (scene === 'compare' || scene === 'check-ways') return <Compare />
  return <Recap stepIndex={stepIndex} playing={playing} />
}

function Problem() {
  const steps = decode('speech', DEFAULTS)
  const frames = ['∅', '∅', '∅', 't', 'h', 'e', '∅', 'c', '∅', 'a', 't', '∅', '∅', 's', 'a', '∅', 't', '∅', '∅', '∅', '∅', '∅', '∅', '∅']
  const tokens = steps.map(s => s.token)
  const P = 1.3
  const Q = 3.3
  const G = 9
  const ROW = 12
  return (
    <IsoStage width={640} height={320} unit={30} fit pad={10} label="Two ways to write the text. A CTC row of 24 frames, drawn in two lines, ties one symbol to every frame; an encoder-decoder writes the text token by token: the, cat, sat, end.">
      <IsoBounds points={[[0, -1.2, 1], [0, 1.6, 0], [(ROW - 1) * P + 1, -(ROW - 1) * P, 1], [G + 3 * Q + 2, G - 3 * Q, 1], [G - 1, G + 2.4, 0]]} pad={8} />
      {frames.map((s, i) => {
        const line = Math.floor(i / ROW)
        const c = i % ROW
        return <IsoBlock key={i} x={line * 3.4 + c * P} y={line * 3.4 - c * P} w={1} d={1} h={s === '∅' ? 0.25 : 0.6} tone={s === '∅' ? 'sand' : 'blue'} label={s} face="top" shadow={false} />
      })}
      <IsoBadge at={[0, 0, 0.6]} dx={84} dy={-34} value="CTC: one symbol per frame" tone="blue" />
      {tokens.map((t, i) => (
        <IsoBlock key={`t${i}`} x={G + i * Q} y={G - i * Q} w={2} d={2} h={0.9} tone={i === tokens.length - 1 ? 'sand' : 'green'} label={t.trim() || t} face="top" />
      ))}
      <IsoBadge at={[G, G, 0.9]} dx={150} dy={-34} value="Encoder-decoder: one token at a time" tone="green" />
    </IsoStage>
  )
}

function Parts({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <div className="ln-scene">
      <Figure label="Encoder and decoder">
        <EncDecMachine tokens={['the', 'cat', 'sat']} written={2} choice={'next: "sat"'} playing={playing} stepKey={stepKey} height={185} label="Audio goes through the encoder; cross-attention carries its frames to the blue decoder, which writes the, cat, and is about to write sat; each token loops back into the decoder." />
      </Figure>
      <ul className="ln-cards">
        <li><span className="label">Encoder</span>Audio frames, as in every model so far.</li>
        <li><span className="label">Decoder</span>A language model: it predicts the next token from the tokens before it.</li>
        <li><span className="label">Cross-attention</span>Each decoder step looks back at every encoder frame.</li>
      </ul>
    </div>
  )
}

function Prompt({ opts, setOpts }: { opts: PromptOptions; setOpts: (o: PromptOptions) => void }) {
  const setReadouts = useReadouts()
  const p = prompt(opts)
  useEffect(() => setReadouts({ step: '—', out: '—', frames: N_FRAMES }), [setReadouts])
  return (
    <div className="ln-scene">
      <Figure label="The prompt: pink special tokens, not words, before any text">
        <TokenRow tokens={toTokens(p)} showIndex label={`The prompt: ${p.join(' ')}.`} />
      </Figure>
      <div className="ln-row">
        <Figure label="Step 1 of decoding: which language?">
          <ul className="al-bars">
            {languageGuess('speech').map((c, i) => (
              <li key={c.token} className={i === 0 ? 'is-pick' : ''}>
                <span>{c.token}</span>
                <span className="bar" style={{ width: `${c.p * 100}%` }} />
                <span className="num">{Math.round(c.p * 100)}%</span>
              </li>
            ))}
          </ul>
        </Figure>
        <ul className="ln-cards">
          <li><span className="label">{'<start>'}</span>A new piece of audio begins.</li>
          <li><span className="label">{'<en>'}</span>The language, predicted or set by you.</li>
          <li><span className="label">{`<${opts.task}>`}</span>{opts.task === 'transcribe' ? 'Write what was said, as said.' : 'Write it in English.'}</li>
          <li><span className="label">{opts.timestamps ? 'timestamps on' : '<no-timestamps>'}</span>{opts.timestamps ? 'Time tokens mark each piece.' : 'Plain text only.'}</li>
        </ul>
      </div>
      <Controls>
        <Segmented
          label="Task"
          value={opts.task}
          onChange={task => setOpts({ ...opts, task })}
          options={[
            { value: 'transcribe', label: 'Transcribe' },
            { value: 'translate', label: 'Translate' },
          ]}
        />
        <Toggle label="Timestamps" checked={opts.timestamps} onChange={v => setOpts({ ...opts, timestamps: v })} />
      </Controls>
    </div>
  )
}

function Cross() {
  const steps = decode('speech', { ...DEFAULTS, timestamps: true })
  const rows = steps.map(s => s.token.trim() || s.token)
  const data = steps.map(s => {
    const m = Math.max(...s.attention)
    return s.attention.map(v => v / m)
  })
  return (
    <div className="ln-scene">
      <Figure label="Cross-attention: one row per token written" caption="Each word looks at the frames where it was spoken. The strongest cells form a staircase: the alignment appears by itself.">
        <div className="al-tight-matrix">
          <Matrix data={data} rowLabels={rows} colLabels={Array.from({ length: N_FRAMES }, (_, t) => String(t + 1))} range={[0, 1]} cellSize={36} format={v => v.toFixed(2)} label="Cross-attention weights: tokens down the side, encoder frames across." />
        </div>
      </Figure>
    </div>
  )
}

function Timestamps() {
  const steps = decode('speech', { ...DEFAULTS, timestamps: true })
  const times = steps.filter(s => s.special && s.token !== '<end>').map(s => Number(s.token.slice(1, -1)))
  const [a, b] = [Math.round(times[0] / FRAME_S), Math.round(times[1] / FRAME_S) - 1]
  return (
    <div className="ln-scene">
      <Figure label="Timestamps on" caption={`The decoder writes time tokens too. Here the speech runs from ${times[0].toFixed(2)} s to ${times[1].toFixed(2)} s.`}>
        <FrameStrip frames={frameEnergy('speech').map(v => ({ value: v }))} range={[a, b]} cellWidth={CELL} caption="Encoder frames, 40 ms each in this toy (Whisper's are 20 ms) · underlined: inside the timestamps" label="Encoder frames with the timestamped span underlined." />
        <TokenRow tokens={toTokens(steps.map(s => s.token))} label="Tokens with timestamps: start time, the, cat, sat, end time, end." />
      </Figure>
      <p className="ln-verdict">Times are tokens like any other. The decoder picks them the same way it picks words.</p>
    </div>
  )
}

function Windows() {
  const [seconds, setSeconds] = useState(75)
  const n = Math.ceil(seconds / 30)
  return (
    <div className="ln-scene">
      <Figure label={`${seconds} s of audio → ${n} window${n === 1 ? '' : 's'} of 30 s`} caption="Whisper reads 30 seconds at a time. Longer audio is cut into windows and decoded one after another.">
        <div className="ed-windows">
          {Array.from({ length: n }, (_, i) => {
            const used = Math.min(30, seconds - i * 30)
            return (
              <div key={i} className="ed-window">
                <div className="ed-fill" style={{ width: `${(used / 30) * 100}%` }} />
                <span>
                  window {i + 1} · {used} s of audio
                </span>
              </div>
            )
          })}
        </div>
      </Figure>
      <Controls>
        <Slider label="Audio length" min={5} max={180} step={5} value={seconds} onChange={setSeconds} unit="s" />
      </Controls>
    </div>
  )
}

const COMPARE = [
  ['', 'CTC', 'RNN-T', 'TDT', 'Encoder-decoder'],
  ['Output tied to frames', 'one symbol per frame', 'path through a grid', 'path with jumps', 'no'],
  ['Remembers its text', 'no', 'yes', 'yes', 'yes'],
  ['Streams', 'can', 'yes', 'yes', 'not as built'],
  ['Decoder steps', 'none: one pass', 'frames + tokens', 'far fewer', 'one per token'],
  ['Example', 'parakeet-ctc', 'parakeet-rnnt', 'parakeet-tdt', 'Whisper, Canary'],
]

function Compare() {
  return (
    <div className="ln-scene">
      <Figure label="Module 04 in one table" caption={<>Example models: <Cite bare to={['models:P4', 'models:P1', 'models:W1', 'models:C1']} />.</>}>
        <table className="al-table is-compact">
          <thead>
            <tr>
              {COMPARE[0].map(h => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARE.slice(1).map(row => (
              <tr key={row[0]}>
                {row.map((c, i) => (i === 0 ? <th key={i}>{c}</th> : <td key={i}>{c}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </Figure>
    </div>
  )
}

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const steps = decode('speech', { ...DEFAULTS, timestamps: true })
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true }))
  const k = reduced ? steps.length - 1 : Math.min(steps.length - 1, Math.floor(t * steps.length))
  return (
    <div className="ln-scene">
      <Figure label={`Writing "${steps[k].token.trim()}"`}>
        <Frames kind="speech" attention={steps[k].attention} label="Where the decoder looks for this token" />
        <TokenRow tokens={toTokens([...prompt({ ...DEFAULTS, timestamps: true }), ...steps.map(s => s.token)], 3 + k)} label="The prompt followed by the written tokens." />
      </Figure>
      <ul className="ln-cards">
        <li><span className="label">Listen</span>The encoder reads the whole window.</li>
        <li><span className="label">Write</span>The decoder writes one token at a time, like a language model.</li>
        <li><span className="label">Look</span>Cross-attention finds the frames for each token.</li>
        <li><span className="label">Careful</span>With no speech, a decoder can still write fluent text.</li>
      </ul>
    </div>
  )
}
