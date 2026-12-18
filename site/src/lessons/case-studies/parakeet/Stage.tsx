import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AudioLines, Filter, SkipForward } from 'lucide-react'
import { Cite, Controls, Figure, FrameStrip, Segmented, usePlayhead, useReducedMotion } from '../../../ui'
import { LineMachine, type Leg, type Station } from '../../training/_shared/line'
import '../../training/_shared/training.css'
import { Piles } from '../_shared/piles'
import { Bars, Chips, Scene, Source, Stat, StatRow, Timeline, fmt } from '../_shared/case'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['speed', 'myth', 'errors', 'predict', 'fastconformer', 'tdt', 'check-twist', 'data', 'training', 'check-design', 'tokenizer', 'results', 'recap'] as const
type Scene = (typeof SCENES)[number]

const V3_LANGS = ['bg', 'hr', 'cs', 'da', 'nl', 'en', 'et', 'fi', 'fr', 'de', 'el', 'hu', 'it', 'lv', 'lt', 'mt', 'pl', 'pt', 'ro', 'sk', 'sl', 'es', 'sv', 'ru', 'uk']
const INDIAN = ['hi', 'bn', 'mr', 'ta', 'te', 'kn', 'ml', 'gu', 'pa', 'or', 'as', 'ur']

/** A toy utterance after 8× subsampling: tokens and how many 80 ms frames each lasts. */
const UTT = [
  { tok: '▁the', dur: 3 },
  { tok: '▁cat', dur: 4 },
  { tok: '▁sat', dur: 5 },
  { tok: '▁on', dur: 3 },
  { tok: '▁the', dur: 3 },
  { tok: '▁mat', dur: 6 },
]
const T = UTT.reduce((s, u) => s + u.dur, 0)

/** Decoder steps: RNN-T looks at every frame (a blank moves on, a token stays); TDT jumps by each token's duration. */
function decoderSteps(kind: 'rnnt' | 'tdt') {
  const steps: { frame: number; out: string }[] = []
  let f = 0
  for (const u of UTT) {
    if (kind === 'tdt') {
      steps.push({ frame: f, out: `${u.tok} +${u.dur}` })
      f += u.dur
      continue
    }
    for (let k = 0; k < u.dur; k++) {
      if (k === 0) steps.push({ frame: f, out: u.tok })
      steps.push({ frame: f, out: '∅' })
      f++
    }
  }
  return steps
}

export function ParakeetStage({ stepIndex, playing }: StageProps) {
  const named: Scene = SCENES[stepIndex] ?? 'speed'
  // The myth sees the speed bars that make it believable. A check shows the figure it asks about once it is answered.
  const scene = named === 'myth' ? 'speed' : named === 'check-twist' ? 'errors' : named === 'check-design' ? 'fastconformer' : named
  const setReadouts = useReadouts()
  const [metric, setMetric] = useState<'rtfx' | 'wer'>('wer')
  const [sub, setSub] = useState<'4' | '8'>('8')
  const [dec, setDec] = useState<'rnnt' | 'tdt'>('tdt')
  const [era, setEra] = useState<'card' | 'board'>('board')
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: `${stepIndex}-${dec}`, playing, duration: 6000, loop: true })

  useEffect(() => {
    if (scene === 'fastconformer' || scene === 'predict') {
      const factor = scene === 'predict' ? 4 : Number(sub)
      const frames = 1000 / factor
      setReadouts({ rate: Math.round((100 / factor) * 10) / 10, frames, pairs: frames * frames })
    } else setReadouts({ rate: '—', frames: '—', pairs: '—' })
  }, [scene, sub, setReadouts])

  if (scene === 'speed' || scene === 'errors') {
    const wer = scene === 'errors' && metric === 'wer'
    const models = [
      { label: 'Parakeet TDT 0.6B v3', rtfx: 6322, wer: 7.04, tone: 'accent' as const },
      { label: 'Parakeet TDT 0.6B v2 · English', rtfx: 6148, wer: 6.93, tone: 'accent' as const },
      { label: 'Canary 1B v2', rtfx: 1854, wer: 8.43, tone: 'data' as const },
      { label: 'Whisper large-v3-turbo', rtfx: 809, wer: 8.75, tone: 'mute' as const },
      { label: 'Whisper large-v3', rtfx: 471, wer: 8.24, tone: 'mute' as const },
    ]
    return (
      <Scene>
        <ParakeetLine badge={wer ? 'English WER 7.04' : 'RTFx 6 322'} playing={playing} stepKey={stepIndex} height={scene === 'speed' ? 104 : 110} />
        <div className="tr-side">
        {wer ? (
          <Figure label="English average WER · lower is better">
            <div className="cs-compact">
            <Bars
              labelWidth={180}
              max={10}
              format={v => v.toFixed(2)}
              items={models.map(m => ({ label: m.label, value: m.wer, tone: m.tone }))}
              label="English WER: Parakeet v3 7.04, v2 6.93, Canary 8.43, Whisper turbo 8.75, Whisper large-v3 8.24."
            />
            </div>
          </Figure>
        ) : (
          <Figure label="RTFx · seconds of audio per second of compute · higher is faster">
            <div className="cs-compact">
            <Bars
              labelWidth={180}
              max={6400}
              items={models.map(m => ({ label: m.label, value: m.rtfx, tone: m.tone }))}
              label="RTFx: Parakeet v3 6322, v2 6148, Canary 1854, Whisper turbo 809, Whisper large-v3 471."
            />
            </div>
          </Figure>
        )}
        {scene === 'errors' && (
          <Controls>
            <Segmented label="Bars show" value={metric} onChange={setMetric} options={[{ value: 'rtfx', label: 'Speed' }, { value: 'wer', label: 'WER' }]} />
          </Controls>
        )}
        </div>
        <Source><Cite bare to={['leaderboard:L1']} />, English tab, v1.18.2. The GPU is not recorded.</Source>
      </Scene>
    )
  }

  if (scene === 'fastconformer' || scene === 'predict') {
    const factor = scene === 'predict' ? 4 : Number(sub)
    const out = 200 / factor
    return (
      <Scene>
        {scene === 'fastconformer' && (
          <Controls>
            <Segmented label="Downsampling at the input" value={sub} onChange={setSub} options={[{ value: '4', label: '4× Conformer' }, { value: '8', label: '8× FastConformer' }]} />
          </Controls>
        )}
        <ParakeetLine focus="sub" factor={factor} playing={playing} stepKey={stepIndex} height={scene === 'predict' ? 330 : 270} />
        <Figure label={`2 s of features, 200 frames of 10 ms · the encoder sees ${out} frames of ${10 * factor} ms`}>
          <FrameStrip frames={Array.from({ length: out }, (_, i) => ({ label: String(i + 1), value: 0.55 }))} cellWidth={factor === 8 ? 20 : 8} label={`${out} encoder frames.`} />
        </Figure>
        <Source><Cite bare to={['models:P6']} /></Source>
      </Scene>
    )
  }

  if (scene === 'tdt') {
    const steps = decoderSteps(dec)
    const k = reduced ? steps.length - 1 : Math.floor(t * steps.length)
    const visited = new Set(steps.slice(0, k + 1).map(s => s.frame))
    let f = 0
    const labels = new Map<number, string>()
    for (const u of UTT) {
      labels.set(f, u.tok)
      f += u.dur
    }
    return (
      <Scene>
        <Controls>
          <Segmented label="Decoder" value={dec} onChange={setDec} options={[{ value: 'rnnt', label: 'RNN-T: every frame' }, { value: 'tdt', label: 'TDT: jump by duration' }]} />
        </Controls>
        <ParakeetLine focus="tdt" badge={`${steps[k].out} · ${steps.length} steps`} playing={playing} stepKey={stepIndex} />
        <Figure label={`${T} encoder frames of 80 ms · decoder step ${k + 1} of ${steps.length}`}>
          <FrameStrip frames={Array.from({ length: T }, (_, i) => ({ label: labels.get(i)?.replace('▁', '') ?? '', value: visited.has(i) ? 0.7 : 0.08 }))} active={steps[k].frame} cellWidth={26} label="Encoder frames. Shaded frames were visited by the decoder." />
        </Figure>
        <ol className="dm-listing" aria-label="The last three decoder outputs">
          {steps.slice(Math.max(0, k - 2), k + 1).map((s, i, shown) => (
            <li key={i} className={i === shown.length - 1 ? 'is-active' : undefined}>
              <span>
                frame {s.frame + 1}: {s.out}
              </span>
            </li>
          ))}
        </ol>
        <Source><Cite bare to={['models:P5']} />. The toy utterance is made up.</Source>
      </Scene>
    )
  }

  if (scene === 'data') {
    return (
      <Scene>
        <div className="tr-split is-even">
        <Piles small={{ hours: 10000, label: 'NeMo · 10K h', tone: 'pink' }} big={{ hours: 660000, label: 'Granary · 660K h', tone: 'blue' }} height={150} />
        <Figure label="Parakeet v3 training data">
          <Bars
            labelWidth={130}
            max={660000}
            items={[
              { label: 'Granary pseudo-labels', note: 'YTC, MOSEL, YODAS', value: 660000, text: '≈660 000 h', tone: 'accent' },
              { label: 'NeMo ASR Set 3.0', note: 'human-transcribed', value: 10000, text: '≈10 000 h', tone: 'data' },
            ]}
            label="About 660 thousand hours of Granary pseudo-labels and 10 thousand hours of human transcripts."
          />
        </Figure>
        </div>
        <p className="dm-card">
          <span className="label">Inside NeMo ASR Set 3.0</span>
          LibriSpeech 960 h, Fisher, NSC Part 1, VCTK, Europarl-ASR, MLS, Mozilla Common Voice v7, AMI.
        </p>
        <p className="kit-hint">The companion paper describes 227k h of NeMo ASR Set inside a larger 1.7M h mixture for all tasks. The two numbers cover different scopes.</p>
        <Source><Cite bare to={['models:P1', 'models:P7']} /> · module 6 lessons 4 and 5 show how Granary was made</Source>
      </Scene>
    )
  }

  if (scene === 'training') {
    return (
      <Scene>
        <StagesLine playing={playing} stepKey={stepIndex} />
        <Timeline
          items={[
            { when: 'Start', title: 'Multilingual CTC checkpoint', text: 'Pretrained on Granary. Parakeet v3 starts from it, not from random weights.' },
            { when: 'Stage 1', title: '150 000 steps', text: '128 A100 GPUs. Languages sampled with temperature 0.5.' },
            { when: 'Stage 2', title: '5 000 steps', text: '4 A100 GPUs, on about 7 500 h of high-quality NeMo ASR Set 3.0.' },
          ]}
        />
        <Source><Cite bare to={['models:P1', 'models:P2', 'models:P7']} /></Source>
      </Scene>
    )
  }

  if (scene === 'tokenizer') {
    return (
      <Scene>
        <TokenizerLine playing={playing} stepKey={stepIndex} />
        <Figure label="One SentencePiece tokenizer · 8 192 tokens · 25 languages">
          <Chips items={V3_LANGS.map(l => ({ text: l, tone: 'data' }))} label="The 25 languages Parakeet v3 covers." />
        </Figure>
        <Figure label="Indian languages in Parakeet v3: none on the model card">
          <Chips items={INDIAN.map(l => ({ text: l, tone: 'error' }))} label="Indian languages, all missing from Parakeet v3." />
        </Figure>
        <p className="kit-hint">Not verified: whether the 8 192 tokens contain any Devanagari or other Indian-script pieces. The language list suggests they do not.</p>
        <Source><Cite bare to={['models:P1', 'models:P7']} /></Source>
      </Scene>
    )
  }

  if (scene === 'results') {
    const card = era === 'card'
    return (
      <Scene>
        <Controls>
          <Segmented label="English average WER from" value={era} onChange={setEra} options={[{ value: 'card', label: 'Model card' }, { value: 'board', label: 'Leaderboard v1.18.2' }]} />
        </Controls>
        <div className="tr-split is-even">
        <Figure label={`English average WER · ${card ? 'model cards' : 'today, 9 test sets'}`}>
          <div className="cs-compact">
          <Bars
            max={8}
            labelWidth={130}
            format={v => v.toFixed(2)}
            items={[
              { label: 'Parakeet TDT 0.6B v3', value: card ? 6.34 : 7.04, tone: 'accent' },
              { label: 'Parakeet TDT 0.6B v2', value: card ? 6.05 : 6.93, tone: 'accent' },
            ]}
            label="English WER of Parakeet v3 and v2."
          />
          </div>
        </Figure>
        <Figure label="Leaderboard · multilingual · v3 WER" caption={<><Cite bare to={['leaderboard:L1']} />. The card reports FLEURS 11.97 over 25 languages <Cite to={['models:P1']} />.</>}>
          <div className="cs-compact">
          <Bars
            max={10}
            labelWidth={70}
            format={v => v.toFixed(2)}
            items={[
              { label: 'Spanish', value: 3.71, tone: 'data' },
              { label: 'German', value: 4.12, tone: 'data' },
              { label: 'Italian', value: 4.73, tone: 'data' },
              { label: 'French', value: 5.4, tone: 'data' },
              { label: 'Dutch', value: 7.53, tone: 'data' },
              { label: 'Hindi', value: null, text: 'not evaluated' },
            ]}
            label="Parakeet v3 WER per language. Hindi is not evaluated."
          />
          </div>
        </Figure>
        </div>
      </Scene>
    )
  }

  return (
    <Scene>
      <ParakeetLine badge="RTFx 6 322" playing={playing} stepKey={stepIndex} />
      <StatRow>
        <Stat value="8×" label="FastConformer downsampling" tone="accent" />
        <Stat value="TDT" label="token and duration, so frames are skipped" tone="data" />
        <Stat value="≈660k h" label="Granary pseudo-labels" />
        <Stat value={fmt(6322)} label="RTFx on the leaderboard" tone="accent" />
      </StatRow>
      <p className="dm-card">
        <span className="label">Long audio</span>
        Up to 24 minutes in one pass with full attention on an A100 80GB, and up to 3 hours with local attention.
      </p>
      <Source><Cite bare to={['models:P1', 'leaderboard:L1']} /></Source>
    </Scene>
  )
}

/**
 * Parakeet as a machine: audio becomes log-mel features, the input block cuts
 * them 8 to 1, the blue FastConformer encoder reads what is left and the
 * pink TDT decoder writes tokens, each with how many frames to skip.
 */
function ParakeetLine({ focus = 'all', factor = 8, badge, playing, stepKey, height = 108, unit = 7 }: { focus?: 'all' | 'sub' | 'tdt'; factor?: number; badge?: string; playing: boolean; stepKey: unknown; height?: number; unit?: number }) {
  const nodes: Station[] = [
    { kind: 'cyl', label: 'audio', tone: 'sand', icon: AudioLines, level: 0.7, w: 1.3, h: 1 },
    ...(focus === 'all' ? [] : [{ kind: 'spec', label: '100 frames/s', w: 1.9, d: 1.1 } as Station]),
    { kind: 'block', label: `${factor}× down`, tone: 'amber', icon: Filter, on: focus === 'sub', badge: focus === 'sub' ? `${100 / factor} frames/s` : undefined, badgeTone: 'amber' },
    { kind: 'model', label: 'FastConformer', tone: 'blue', layers: 4, on: focus !== 'tdt', w: 1.7, d: 1.7, },
    { kind: 'block', label: 'TDT decoder', tone: 'pink', icon: SkipForward, on: focus !== 'sub', badge: focus === 'sub' ? undefined : badge, badgeTone: focus === 'tdt' ? 'pink' : 'blue' },
  ]
  // The input side fills a row of its own; the encoder and decoder get the row below it.
  const GAP = 7.5
  const ROW = 9
  const spot = (i: number): [number, number] => (i < 3 ? [i * GAP, -i * GAP] : [GAP + ROW + (i - 3) * GAP, -GAP + ROW - (i - 3) * GAP])
  const stations = focus === 'sub' ? nodes.map((s, i): Station => ({ ...s, at: spot(i) })) : nodes
  const last = stations.length - 2
  const legs: Leg[] = stations.slice(1).map((_, i) => ({ tone: i === last ? 'pink' : 'blue', packets: focus === 'all' || (focus === 'sub' && (i === 1 || i === 2)) || (focus === 'tdt' && i === last) ? 2 : false, shape: i === last ? 'dot' : 'square', elbow: focus === 'sub' && i === 2 ? ('y' as const) : undefined }))
  return <LineMachine stations={stations} legs={legs} step={focus === 'all' ? 11.5 : 8.5} unit={focus === 'sub' ? 14 : unit} playing={playing} stepKey={stepKey} height={height} label={`Parakeet: audio, features, ${factor} times downsampling, the FastConformer encoder, the TDT decoder, text.`} />
}

/** Training as a machine: the checkpoint, stage 1 on 128 GPUs, stage 2 on 4, then v3. */
function StagesLine({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <LineMachine
      stations={[
        { kind: 'model', label: 'CTC checkpoint', tone: 'sand', layers: 3, w: 1.5, d: 1.5 },
        { kind: 'gpu', label: 'stage 1', on: true, badge: '128 A100 · 150k steps', badgeTone: 'pink' },
        { kind: 'gpu', label: 'stage 2', on: true, badge: '4 A100 · 5k steps', badgeTone: 'green' },
        { kind: 'model', label: 'Parakeet v3', tone: 'blue', layers: 4, on: true, w: 1.7, d: 1.7, badge: 'GPU-hours ?', badgeTone: 'red' },
      ]}
      legs={[{ tone: 'blue', packets: 2 }, { tone: 'blue', packets: 2 }, { tone: 'blue', packets: 2 }]}
      step={8}
      unit={12}
      playing={playing}
      stepKey={stepKey}
      height={130}
      label="A multilingual CTC checkpoint, stage 1 on 128 A100 GPUs, stage 2 on 4, then Parakeet v3. GPU-hours were not published."
    />
  )
}

/** The tokenizer as a machine: 25 European languages pass through one tray of 8 192 pieces; the Indian scripts have no way in. */
function TokenizerLine({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <LineMachine
      stations={[
        { kind: 'cyl', label: '25 languages', tone: 'pink', level: 0.9, w: 1.4, h: 1.1 },
        { kind: 'block', label: '8 192 pieces', tone: 'pink', icon: Filter, on: true, badge: '0 Indic pieces', badgeTone: 'orange' },
        { kind: 'model', label: 'Parakeet v3', tone: 'blue', layers: 4, on: true, w: 1.7, d: 1.7 },
      ]}
      legs={[{ tone: 'pink', packets: 2 }, { tone: 'pink', packets: 2 }]}
      step={10}
      unit={11}
      playing={playing}
      stepKey={stepKey}
      height={125}
      label="Twenty-five European languages go through one 8 192-piece tokenizer into Parakeet v3. Indian scripts have no pieces and no way in."
    />
  )
}
