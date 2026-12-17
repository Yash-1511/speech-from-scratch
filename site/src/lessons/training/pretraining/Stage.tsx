import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, FrameStrip, IsoArrow, IsoBlock, IsoLabel, IsoStage, Slider, Spectrogram, TokenRow, useReducedMotion, type Token, usePlayhead, Verdicts } from '../../../ui'
import { SR, utterance } from '../../encoders/_shared/sounds'
import { normalizedLogMel } from '../_shared/augment'
import { guessFromContext, randomQuantizer, spanMask, stackFrames } from '../_shared/pretrain'
import '../../encoders/_shared/figures.css'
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
  if (scene === 'problem' || scene === 'myth') return <Problem />
  if (scene === 'mask') return <Mask data={data} stepIndex={stepIndex} playing={playing} />
  if (scene === 'targets') return <Targets data={data} />
  if (scene === 'guess')
    return (
      <div className="fx-scene">
        <Figure label={`Features with ${hidden} of ${mask.length} frames hidden · spans of ${span} frames`}>
          <Spectrogram spec={maskedFeats(data.feats, mask)} rows="mel" range={RANGE} height={170} valueUnit="σ" label="Features with masked spans set to the average." />
        </Figure>
        <CodeRow codes={data.codes} mask={mask} />
      </div>
    )
  if (scene === 'try' || scene === 'check-predicts')
    return (
      <div className="fx-scene">
        <Figure label={`Features with ${hidden} of ${mask.length} frames hidden`}>
          <Spectrogram spec={maskedFeats(data.feats, mask)} rows="mel" range={RANGE} height={115} valueUnit="σ" label="Features with masked spans set to the average." />
        </Figure>
        <CodeRow codes={data.codes} mask={mask} guesses={guesses} />
        <Verdicts
          items={[
            { label: 'Guess from neighbours', text: <span className="fx-big is-accent">{hidden ? `${Math.round((right / hidden) * 100)}%` : '—'}</span> },
            { label: `Commonest code (${common[0]})`, text: <span className="fx-big">{hidden ? `${Math.round((baseline / hidden) * 100)}%` : '—'}</span> },
            { label: 'Random guess', text: <span className="fx-big">{Math.round(100 / CODES)}%</span> },
          ]}
        />
        <Controls>
          <Slider label="Mask start chance" min={1} max={30} value={prob} onChange={setProb} unit="%" />
          <Slider label={`Span length · ${span * 40} ms`} min={1} max={12} value={span} onChange={setSpan} unit="frames" />
          <button type="button" className="kit-btn" onClick={() => setSeed(seed + 1)}>
            New mask
          </button>
        </Controls>
      </div>
    )
  if (scene === 'contrast') return <Contrast data={data} />
  if (scene === 'finetune' || scene === 'check-finetune') return <FineTune stepIndex={stepIndex} playing={playing} />
  if (scene === 'case') return <Case />
  return <Recap data={data} stepIndex={stepIndex} playing={playing} />
}

function Problem() {
  const labelled = 1.8
  const unlabelled = 400
  return (
    <div className="fx-scene">
      <Figure label="VoxPopuli · one square = 1 000 hours" caption={<>The same European Parliament recordings: a little has transcripts, most has none. Source: <Cite bare to={['datasets:D5']} />.</>}>
        <div className="pt-hours">
          <div>
            <p className="label">With transcripts · 1.8K h</p>
            <div className="pt-squares">
              {Array.from({ length: Math.ceil(labelled) }, (_, i) => (
                <span key={i} className="pt-sq is-accent" style={i === 1 ? { opacity: 0.8 } : undefined} />
              ))}
            </div>
          </div>
          <div>
            <p className="label">Without transcripts · 400K h</p>
            <div className="pt-squares">
              {Array.from({ length: unlabelled }, (_, i) => (
                <span key={i} className="pt-sq" />
              ))}
            </div>
          </div>
        </div>
      </Figure>
      <p className="kit-hint">Can a model learn anything from audio that has no text?</p>
    </div>
  )
}

function Mask({ data, stepIndex, playing }: { data: ReturnType<typeof useData>; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const [extra, setExtra] = useState(0)
  const seed = (reduced ? 3 : 1 + Math.floor(t * 3)) + extra * 3
  const mask = useMemo(() => spanMask(data.codes.length, 0.08, 4, seed), [data, seed])
  return (
    <div className="fx-scene">
      <Figure label="Hide spans of frames · the model sees this" caption="Whole spans are hidden, not single frames. One frame could be copied from its neighbours. A span has to be understood.">
        <Spectrogram spec={maskedFeats(data.feats, mask)} rows="mel" range={RANGE} height={170} valueUnit="σ" label="Features with spans of frames set to the average." />
      </Figure>
      <FrameStrip frames={mask.map(m => ({ value: m ? 0.9 : 0.1 }))} caption="Frames, 40 ms each · dark = hidden" cellWidth={10} label="Which frames are hidden." />
      <Controls>
        <button type="button" className="kit-btn" onClick={() => setExtra(e => e + 1)}>
          New mask
        </button>
      </Controls>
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
    <Figure label={mask ? 'Targets · hidden frames show the guess: right, wrong' : 'Targets · one code per 40 ms frame'}>
      <div className="pt-codes">
        <TokenRow tokens={tokens} label="One code per frame. Hidden frames show the guessed code." />
      </div>
    </Figure>
  )
}

function Targets({ data }: { data: ReturnType<typeof useData> }) {
  return (
    <div className="fx-scene">
      <Figure label="The features, 4 frames stacked into one every 40 ms">
        <Spectrogram spec={data.feats} rows="mel" range={RANGE} height={130} valueUnit="σ" label="The features before masking." />
      </Figure>
      <IsoStage width={680} height={150} unit={18} origin={[70, 80]} label="A frame goes through a frozen random projection and is matched to the nearest of 16 random codebook vectors.">
        <IsoArrow from={[2.6, 0.4, 0.5]} to={[3.7, -1.9, 0.5]} />
        <IsoArrow from={[6.3, -2.9, 0.5]} to={[7.4, -5.2, 0.5]} />
        <IsoBlock x={0} y={0} w={2.4} d={2.4} label="Frame" sublabel="320 numbers" tone="data" />
        <IsoBlock x={3.6} y={-3.6} w={2.4} d={2.4} label="Project" sublabel="random, frozen" />
        <IsoBlock x={7.2} y={-7.2} w={2.4} d={2.4} label="Nearest" sublabel={`of ${CODES} codes`} tone="accent" />
        <IsoLabel at={[12, -9.5, 1]}>never trained</IsoLabel>
      </IsoStage>
      <CodeRow codes={data.codes} />
    </div>
  )
}

function Contrast({ data }: { data: ReturnType<typeof useData> }) {
  const [pick, setPick] = useState<number | null>(null)
  const t = 20
  const truth = data.codes[t]
  const options = useMemo(() => {
    const others = [...new Set(data.codes)].filter(c => c !== truth).slice(0, 3)
    return [others[0], truth, others[1], others[2]]
  }, [data, truth])
  return (
    <div className="fx-scene">
      <Figure label={`Frame ${t + 1} is hidden · which of these was there?`}>
        <CodeRow codes={data.codes} mask={data.codes.map((_, i) => i >= t - 1 && i <= t + 1)} />
      </Figure>
      <div className="fx-buttons" role="group" aria-label="Candidate codes">
        {options.map(o => (
          <button key={o} type="button" className={`kit-btn${pick === o ? (o === truth ? ' pt-right' : ' pt-wrong') : ''}`} onClick={() => setPick(o)}>
            code {o}
          </button>
        ))}
      </div>
      <Verdicts
        items={[
          { label: 'BEST-RQ', text: 'Predict the code of each hidden frame from a fixed, random codebook.' },
          { label: 'wav2vec 2.0', text: 'Learn the codebook too, and pick the true hidden piece out of a line-up of fakes from the same clip.' },
          { label: 'Your pick', text: pick === null ? 'Click a code.' : pick === truth ? 'Right. That is the contrastive game.' : 'Wrong. A model gets a loss and tries again.' },
        ]}
      />
    </div>
  )
}

function FineTune({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const phase = reduced ? 1 : t < 0.5 ? 0 : 1
  return (
    <div className="fx-scene">
      <Figure label={phase === 0 ? 'Stage 1 · pretrain on audio alone' : 'Stage 2 · fine-tune with transcripts'} caption="The encoder keeps what it learned. Only a small head is new, and a little labelled data teaches it letters.">
        <IsoStage width={680} height={220} unit={20} origin={[80, 120]} label="An encoder first trained to predict hidden codes, then given a CTC head and trained on transcribed audio.">
          <IsoArrow from={[2.6, 0.4, 0.6]} to={[3.7, -1.9, 0.6]} active />
          <IsoArrow from={[6.5, -3.1, 0.6]} to={[7.6, -5.4, 0.6]} active />
          <IsoBlock x={0} y={0} w={2.4} d={2.4} label="Audio" sublabel={phase === 0 ? '400K h, no text' : '1.8K h + text'} tone="data" />
          <IsoBlock x={3.6} y={-3.6} w={3} d={3} h={1.6} label="Encoder" sublabel={phase === 0 ? 'learning' : 'pretrained'} active={phase === 0} />
          <IsoBlock x={7.8} y={-7.8} w={2.4} d={2.4} label={phase === 0 ? 'Codes' : 'CTC head'} sublabel={phase === 0 ? 'thrown away later' : 'letters'} tone="accent" active={phase === 1} />
        </IsoStage>
      </Figure>
    </div>
  )
}

function Case() {
  return (
    <div className="fx-scene">
      <div className="fx-panel">
        <h3>Meta Omnilingual ASR</h3>
        <p>A wav2vec 2.0 self-supervised encoder, up to 7B parameters, pretrained on 4.3M hours of audio. It covers more than 1 600 languages and is released under Apache 2.0.</p>
      </div>
      <div className="fx-panel">
        <h3>VoxPopuli</h3>
        <p>400K hours of unlabelled parliament audio, released as CC0, so anyone can pretrain on it. The full set is 6.4 TB.</p>
      </div>
      <p className="kit-hint">Sources: <Cite bare to={['models:M3', 'datasets:D5']} />.</p>
    </div>
  )
}

function Recap({ data, stepIndex, playing }: { data: ReturnType<typeof useData>; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 8000, loop: true })
  const phase = reduced ? 3 : Math.floor(t * 4)
  const mask = useMemo(() => spanMask(data.codes.length, 0.08, 4, 3), [data])
  const guesses = useMemo(() => guessFromContext(data.stacked, mask, data.label), [data, mask])
  const steps = [
    { label: 'Label', text: 'A frozen random projection gives every frame a code.' },
    { label: 'Hide', text: 'Spans of frames are masked.' },
    { label: 'Predict', text: 'The encoder guesses the hidden codes.' },
    { label: 'Fine-tune', text: 'Add a CTC head and train on a little labelled data.' },
  ]
  return (
    <div className="fx-scene">
      <Figure label="Self-supervised pretraining">
        <Spectrogram spec={phase >= 1 ? maskedFeats(data.feats, mask) : data.feats} rows="mel" range={RANGE} height={150} valueUnit="σ" label="Features, masked from the second phase on." />
      </Figure>
      <CodeRow codes={data.codes} mask={phase >= 1 ? mask : undefined} guesses={phase >= 2 ? guesses : undefined} />
      <ol className="fx-steps">
        {steps.map((s, i) => (
          <li key={s.label} className={i === phase ? 'is-active' : ''}>
            <span className="label">{s.label}</span> {s.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
