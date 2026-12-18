import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AudioLines, Dices, EyeOff, FileText, Lock, Target } from 'lucide-react'
import type { ReactNode } from 'react'
import { Cite, Controls, Figure, FrameStrip, IsoBadge, IsoBlock, IsoBox, IsoPlatform, Slider, Spectrogram, TokenRow, useReducedMotion, type Token, usePlayhead } from '../../../ui'
import { SR, utterance } from '../../encoders/_shared/sounds'
import { normalizedLogMel, tileData } from '../_shared/augment'
import { FitStage, LineMachine, type Leg, type Station } from '../_shared/line'
import { Piles } from '../../case-studies/_shared/piles'
import { guessFromContext, randomQuantizer, spanMask, stackFrames } from '../_shared/pretrain'
import '../_shared/training.css'
import './pretraining.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'mask', 'targets', 'guess', 'try', 'check-predicts', 'contrast', 'finetune', 'case', 'check-finetune', 'recap'] as const
type Scene = (typeof SCENES)[number]

const CODES = 16
const RANGE: [number, number] = [-2.5, 2.5]

function useData() {
  return useMemo(() => {
    const feats = normalizedLogMel(utterance().samples, SR)
    const stacked = stackFrames(feats, 4)
    const label = randomQuantizer(stacked.data[0].length, 16, CODES)
    const codes = stacked.data.map(f => label(f))
    return { feats, stacked, label, codes }
  }, [])
}

/** Hide masked 40 ms frames in the 10 ms features, for display. */
function maskedFeats(feats: ReturnType<typeof normalizedLogMel>, mask: boolean[]) {
  return { ...feats, data: feats.data.map((col, t) => (mask[Math.floor(t / 4)] ? new Float32Array(col.length) : col)) }
}

export function PretrainingStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const data = useData()
  const [prob, setProb] = useState(8)
  const [span, setSpan] = useState(3)
  const [seed, setSeed] = useState(1)
  const mask = useMemo(() => spanMask(data.codes.length, prob / 100, span, seed), [data, prob, span, seed])
  const guesses = useMemo(() => guessFromContext(data.stacked, mask, data.label), [data, mask])
  const hidden = mask.filter(Boolean).length
  const right = guesses.filter((g, i) => g !== null && g === data.codes[i]).length
  const counts = data.codes.reduce((m, c) => m.set(c, (m.get(c) ?? 0) + 1), new Map<number, number>())
  const common = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  const baseline = mask.filter((m, i) => m && data.codes[i] === common[0]).length

  useEffect(() => {
    if (scene === 'try') setReadouts({ hidden: Math.round((hidden / mask.length) * 100), acc: hidden ? Math.round((right / hidden) * 100) : '—', codes: CODES })
    else setReadouts({ hidden: scene === 'mask' || scene === 'guess' ? Math.round((hidden / mask.length) * 100) : '—', acc: '—', codes: CODES })
  }, [scene, hidden, right, mask.length, setReadouts])

  // The myth leans on the 400 grey squares that have no text.
  const line = { playing, stepKey: stepIndex }
  if (scene === 'problem' || scene === 'myth') return <Problem />
  if (scene === 'mask') return <Mask data={data} {...line} />
  if (scene === 'targets') return <Targets data={data} {...line} />
  if (scene === 'guess')
    return (
      <div className="tr-scene">
        <PretrainLine feats={maskedFeats(data.feats, mask)} stage="predict" tokens={trayOf(data.codes, mask)} note={`${hidden} of ${mask.length} hidden`} {...line} />
        <Figure label={`Features with ${hidden} of ${mask.length} frames hidden · spans of ${span} frames`}>
          <Spectrogram spec={maskedFeats(data.feats, mask)} rows="mel" range={RANGE} height={110} valueUnit="σ" label="Features with masked spans set to the average." />
        </Figure>
        <CodeRow codes={data.codes} mask={mask} />
      </div>
    )
  if (scene === 'try' || scene === 'check-predicts')
    return (
      <div className="tr-scene">
        <PretrainLine feats={maskedFeats(data.feats, mask)} stage="predict" tokens={trayOf(data.codes, mask, guesses)} note={hidden ? `${Math.round((right / hidden) * 100)}% right` : undefined} height={140} {...line} />
        <CodeRow codes={data.codes} mask={mask} guesses={guesses} />
        <ul className="tr-cards">
          <li className="is-active">
            <span className="label">Guess from neighbours</span>
            <span className="num">{hidden ? `${Math.round((right / hidden) * 100)}%` : '—'}</span>
          </li>
          <li>
            <span className="label">Commonest code ({common[0]})</span>
            <span className="num">{hidden ? `${Math.round((baseline / hidden) * 100)}%` : '—'}</span>
          </li>
          <li>
            <span className="label">Random guess</span>
            <span className="num">{Math.round(100 / CODES)}%</span>
          </li>
        </ul>
        <div className="tr-tight">
          <Controls>
            <Slider label="Mask start chance" min={1} max={30} value={prob} onChange={setProb} unit="%" />
            <Slider label={`Span · ${span * 40} ms`} min={1} max={12} value={span} onChange={setSpan} unit="frames" />
            <button type="button" className="kit-btn" onClick={() => setSeed(seed + 1)}>
              New mask
            </button>
          </Controls>
        </div>
      </div>
    )
  if (scene === 'contrast') return <Contrast data={data} {...line} />
  if (scene === 'finetune' || scene === 'check-finetune') return <FineTune {...line} />
  if (scene === 'case') return <Case />
  return <Recap data={data} {...line} />
}


type Data = ReturnType<typeof useData>

/** Seven codes around the first hidden frame: hidden ones show "?" or the guess. */
function trayOf(codes: number[], mask: boolean[], guesses?: (number | null)[]) {
  const first = Math.max(0, mask.indexOf(true))
  const start = Math.max(0, Math.min(codes.length - 5, first - 1))
  const tokens = codes.slice(start, start + 5).map((c, k) => {
    const i = start + k
    if (!mask[i]) return String(c)
    const g = guesses?.[i]
    return g === undefined || g === null ? '?' : String(g)
  })
  return { tokens, active: first - start }
}

type Stage = 'audio' | 'mask' | 'targets' | 'predict' | 'contrast'

/**
 * BEST-RQ as a machine. The features of an untranscribed clip run either
 * through the mask and the encoder, which guesses a code for each hidden frame,
 * or (targets) through the frozen random projection and the codebook, which
 * give every frame its answer.
 */
function PretrainLine({ feats, stage, tokens, note, height = 160, playing, stepKey }: { feats: Data['feats']; stage: Stage; tokens?: { tokens: string[]; active: number }; note?: string; height?: number; playing: boolean; stepKey: unknown }) {
  const tile = useMemo(() => tileData(feats), [feats])
  const audio: Station = { kind: 'cyl', label: 'audio, no text', tone: 'sand', icon: AudioLines, level: 0.85, w: 1.5, h: 1.2 }
  const spec: Station = { kind: 'spec', label: stage === 'targets' ? 'one frame' : 'features', data: tile, w: 2.2, d: 1.2 }
  const encoder: Station = { kind: 'model', label: 'encoder', tone: 'blue', layers: 4, on: stage !== 'audio', w: 1.7, d: 1.7 }
  const shown = (tokens?.tokens ?? []).map((t, k) => (k === tokens?.active ? `[${t}]` : t)).join(' ')
  const tray: Station = { kind: 'block', label: stage === 'contrast' ? `line-up: ${shown}` : `codes: ${shown}`, tone: 'pink', icon: Target, on: true, badge: stage === 'targets' ? undefined : note, badgeTone: 'green' }
  const stations: Station[] =
    stage === 'targets'
      ? [spec, { kind: 'block', label: 'projection', tone: 'sand', icon: Dices, caption: 'frozen', on: true }, { kind: 'block', label: `1 of ${CODES}`, tone: 'amber', icon: Lock, on: true, badge: note, badgeTone: 'green' }, tray]
      : stage === 'audio' || stage === 'mask'
        ? [audio, spec, { kind: 'block', label: 'mask spans', tone: 'sand', icon: EyeOff, on: stage === 'mask', dim: stage === 'audio', badge: note, badgeTone: 'blue' }, encoder]
        : stage === 'contrast'
          ? [spec, encoder, tray]
          : [audio, spec, encoder, tray]
  const legs: Leg[] = stations.slice(1).map((_, i) => ({ tone: i === stations.length - 2 ? 'pink' : 'blue', packets: 2, shape: i === stations.length - 2 ? 'dot' : 'square' }))
  const step = stage === 'targets' ? 6.6 : 4.9
  const end = (stations.length - 1) * step + 4
  return <LineMachine stations={stations} legs={legs} step={step} unit={12} frame={[[end, -end, 0]]} playing={playing} stepKey={stepKey} height={height} label={`Pretraining machine: ${stations.map(s => s.label).join(', then ')}.`} />
}

function Problem() {
  // 400 boxes, 1 000 hours each, as a 20 x 20 block on a big platform. The two with transcripts stand on a small platform in front, in blue.
  const P = 0.5
  const side = 20 * P
  const boxes: ReactNode[] = []
  for (let sum = 0; sum < 39; sum++)
    for (let c = 0; c < 20; c++) {
      const r = sum - c
      if (r < 0 || r > 19) continue
      boxes.push(<IsoBox key={`${r}-${c}`} x={0.3 + c * P} y={0.3 + r * P} w={0.4} d={0.4} h={0.3} tone="sand" round={1} shadow={false} edge={false} />)
    }
  const small = { x: 7.4, y: side + 1.9, w: 2.8, d: 1.7 }
  return (
    <div className="tr-scene">
      <Figure label="VoxPopuli · one box = 1 000 hours" caption={<>The same European Parliament recordings: a little has transcripts, most has none. Source: <Cite bare to={['datasets:D5']} />.</>}>
        <FitStage bounds={[[0, 0, 1.6], [side + 0.6, 0, 0], [0, side + 0.6, 0], [side + 0.6, side + 0.6, 0], [small.x, small.y + small.d + 0.4, 0], [small.x + small.w, small.y + small.d + 0.4, 2.4]]} width={640} height={340} unit={24} label="Two blue boxes of transcribed audio on a small platform in front of 400 sand boxes of audio with no text.">
          <IsoPlatform x={0} y={0} w={side + 0.6} d={side + 0.6} h={0.3} tone="sand" />
          {boxes}
          <IsoBadge at={[side / 2 + 0.3, side / 2 + 0.3, 0.6]} dy={-6} value="400K h, no text" size={14} />
          <IsoPlatform {...small} h={0.3} tone="blue" />
          {[0, 1].map(k => (
            <IsoBlock key={k} x={small.x + 0.35 + k * 1.2} y={small.y + 0.35} w={0.95} d={0.95} h={0.9} tone="blue" active />
          ))}
          <IsoBadge at={[small.x + small.w / 2, small.y + small.d / 2, 1.3]} dy={-16} value="1.8K h with text" tone="blue" size={13} />
          <IsoBadge at={[3.2, small.y + small.d / 2, 0.5]} value="220× more without" tone="orange" size={14} />
        </FitStage>
      </Figure>
    </div>
  )
}

function Mask({ data, playing, stepKey }: { data: Data; playing: boolean; stepKey: unknown }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: 6000, loop: true })
  const [extra, setExtra] = useState(0)
  const seed = (reduced ? 3 : 1 + Math.floor(t * 3)) + extra * 3
  const mask = useMemo(() => spanMask(data.codes.length, 0.08, 4, seed), [data, seed])
  const feats = useMemo(() => maskedFeats(data.feats, mask), [data, mask])
  return (
    <div className="tr-scene">
      <PretrainLine feats={feats} stage="mask" note={`${mask.filter(Boolean).length} frames hidden`} playing={playing} stepKey={stepKey} height={150} />
      <Figure label="Hide spans of frames · the encoder sees this">
        <Spectrogram spec={feats} rows="mel" range={RANGE} height={110} valueUnit="σ" label="Features with spans of frames set to the average." />
      </Figure>
      <div className="tr-side">
        <FrameStrip frames={mask.map(m => ({ value: m ? 0.9 : 0.1 }))} caption="Frames, 40 ms each · dark = hidden" cellWidth={9} label="Which frames are hidden." />
        <button type="button" className="kit-btn" onClick={() => setExtra(e => e + 1)}>
          New mask
        </button>
      </div>
    </div>
  )
}

function CodeRow({ codes, mask, guesses }: { codes: number[]; mask?: boolean[]; guesses?: (number | null)[] }) {
  const tokens: Token[] = codes.map((c, i) => {
    if (!mask?.[i]) return { text: String(c), tone: 'muted' }
    const g = guesses?.[i]
    if (g === undefined || g === null) return { text: '?', tone: 'accent' }
    return { text: String(g), tone: g === c ? 'data' : 'error' }
  })
  return (
    <Figure label={mask ? (guesses ? 'Codes · hidden frames show the guess: pink right, orange wrong' : 'Codes · hidden frames in blue') : 'Targets · one code per 40 ms frame'}>
      <div className="pt-codes">
        <TokenRow tokens={tokens} label="One code per frame. Hidden frames show the guessed code." />
      </div>
    </Figure>
  )
}

function Targets({ data, playing, stepKey }: { data: Data; playing: boolean; stepKey: unknown }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: 7000, loop: true })
  const at = reduced ? 3 : Math.floor(t * 5)
  return (
    <div className="tr-scene">
      <PretrainLine feats={data.feats} stage="targets" tokens={{ tokens: data.codes.slice(0, 5).map(String), active: at }} note={`frame ${at + 1} → code ${data.codes[at]}`} playing={playing} stepKey={stepKey} height={150} />
      <Figure label="The features, 4 frames stacked into one every 40 ms">
        <Spectrogram spec={data.feats} rows="mel" range={RANGE} height={100} valueUnit="σ" label="The features before masking." />
      </Figure>
      <CodeRow codes={data.codes} />
    </div>
  )
}

function Contrast({ data, playing, stepKey }: { data: Data; playing: boolean; stepKey: unknown }) {
  const [pick, setPick] = useState<number | null>(null)
  const t = 20
  const truth = data.codes[t]
  const options = useMemo(() => {
    const others = [...new Set(data.codes)].filter(c => c !== truth).slice(0, 3)
    return [others[0], truth, others[1], others[2]]
  }, [data, truth])
  const mask = data.codes.map((_, i) => i >= t - 1 && i <= t + 1)
  return (
    <div className="tr-scene">
      <PretrainLine feats={maskedFeats(data.feats, mask)} stage="contrast" tokens={{ tokens: options.map(String), active: pick === null ? -1 : options.indexOf(pick) }} note={pick === null ? 'which one was hidden?' : pick === truth ? 'the real one' : 'a fake'} playing={playing} stepKey={stepKey} height={196} />
      <CodeRow codes={data.codes} mask={mask} />
      <div className="tr-buttons" role="group" aria-label="Candidate codes">
        {options.map(o => (
          <button key={o} type="button" className={`kit-btn${pick === o ? (o === truth ? ' tr-right' : ' tr-wrong') : ''}`} onClick={() => setPick(o)}>
            code {o}
          </button>
        ))}
      </div>
      <p className="kit-hint" aria-live="polite">{pick === null ? 'Click the code you think was hidden.' : pick === truth ? 'Right. That is the contrastive game.' : 'Wrong. A model gets a loss and tries again.'}</p>
    </div>
  )
}

/** Stage 1 pretrains on audio alone; stage 2 swaps the code head for a CTC head and trains on transcribed audio. */
function TwoStages({ phase, playing, stepKey, height = 170 }: { phase: number; playing: boolean; stepKey: unknown; height?: number }) {
  const stations: Station[] =
    phase === 0
      ? [
          { kind: 'cyl', label: '400K h, no text', tone: 'sand', icon: AudioLines, level: 0.9, w: 1.5, h: 1.2 },
          { kind: 'model', label: 'encoder · learning', tone: 'blue', layers: 4, on: true, w: 1.7, d: 1.7 },
          { kind: 'block', label: 'code head', tone: 'amber', icon: Target, on: true, badge: 'thrown away later', badgeTone: 'amber' },
        ]
      : [
          { kind: 'cyl', label: '1.8K h + text', tone: 'blue', icon: FileText, level: 0.25, w: 1.5, h: 1.2 },
          { kind: 'model', label: 'encoder · pretrained', tone: 'blue', layers: 4, w: 1.7, d: 1.7 },
          { kind: 'block', label: 'CTC head', tone: 'green', icon: FileText, on: true, badge: 'new, small', badgeTone: 'green' },
          { kind: 'doc', label: 'letters', tone: 'blue', on: true },
        ]
  const legs: Leg[] = stations.slice(1).map(() => ({ tone: phase === 0 ? 'pink' : 'blue', packets: 2 }))
  return <LineMachine stations={stations} legs={legs} step={5.4} unit={16} playing={playing} stepKey={`${String(stepKey)}-${phase}`} height={height} frame={[[0, 0, 0], [13.2, -13.2, 0]]} label={phase === 0 ? 'Stage 1: audio with no text trains the encoder to predict hidden codes.' : 'Stage 2: the pretrained encoder gets a CTC head and trains on transcribed audio.'} />
}

function FineTune({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: 6000, loop: true })
  const phase = reduced ? 1 : t < 0.5 ? 0 : 1
  return (
    <div className="tr-scene">
      <Figure label={phase === 0 ? 'Stage 1 · pretrain on audio alone' : 'Stage 2 · fine-tune with transcripts'} caption="The encoder keeps what it learned. Only a small head is new, and a little labelled data teaches it letters.">
        <TwoStages phase={phase} playing={playing} stepKey={stepKey} height={210} />
      </Figure>
    </div>
  )
}

function Case() {
  return (
    <div className="tr-scene">
      <ul className="tr-cards">
        <li>
          <span className="label">Meta Omnilingual ASR</span>wav2vec 2.0 encoder, up to 7B parameters, 4.3M hours of audio, 1 600+ languages, Apache 2.0.
        </li>
        <li>
          <span className="label">VoxPopuli</span>400K hours of unlabelled parliament audio, CC0, 6.4 TB: anyone can pretrain on it.
        </li>
      </ul>
      <Piles small={{ hours: 400000, label: 'VoxPopuli · 400K h', tone: 'sand' }} big={{ hours: 4300000, label: 'Omnilingual · 4.3M h', tone: 'pink' }} width={640} height={232} />
      <p className="kit-hint">Sources: <Cite bare to={['models:M3', 'datasets:D5']} />.</p>
    </div>
  )
}

const RECAP = [
  { label: 'Label', text: 'A frozen random projection gives every frame a code.' },
  { label: 'Hide', text: 'Spans of frames are masked.' },
  { label: 'Predict', text: 'The encoder guesses the hidden codes.' },
  { label: 'Fine-tune', text: 'A CTC head learns letters from a little labelled data.' },
]

function Recap({ data, playing, stepKey }: { data: Data; playing: boolean; stepKey: unknown }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: 8000, loop: true })
  const phase = reduced ? 3 : Math.min(3, Math.floor(t * 4))
  const mask = useMemo(() => spanMask(data.codes.length, 0.08, 4, 3), [data])
  const guesses = useMemo(() => guessFromContext(data.stacked, mask, data.label), [data, mask])
  const feats = phase >= 1 ? maskedFeats(data.feats, mask) : data.feats
  return (
    <div className="tr-scene">
      {phase === 3 ? (
        <TwoStages phase={1} playing={playing} stepKey={stepKey} height={140} />
      ) : (
        <PretrainLine feats={feats} stage={phase === 0 ? 'targets' : phase === 1 ? 'mask' : 'predict'} tokens={phase === 0 ? { tokens: data.codes.slice(0, 5).map(String), active: -1 } : trayOf(data.codes, mask, guesses)} playing={playing} stepKey={`${String(stepKey)}-${phase}`} height={140} />
      )}
      <CodeRow codes={data.codes} mask={phase >= 1 ? mask : undefined} guesses={phase >= 2 ? guesses : undefined} />
      <ul className="tr-cards">
        {RECAP.map((s, i) => (
          <li key={s.label} className={i === phase ? 'is-active' : ''}>
            <span className="label">{s.label}</span> {s.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
