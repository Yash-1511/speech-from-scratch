import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, FrameStrip, Segmented, usePlayhead, useReducedMotion } from '../../../ui'
import { Bars, Chips, Scene, Source, Stat, StatRow, Timeline, fmt } from '../_shared/case'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['speed', 'fastconformer', 'tdt', 'data', 'training', 'tokenizer', 'results', 'recap'] as const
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
  const scene: Scene = SCENES[stepIndex] ?? 'speed'
  const setReadouts = useReadouts()
  const [sub, setSub] = useState<'4' | '8'>('8')
  const [dec, setDec] = useState<'rnnt' | 'tdt'>('tdt')
  const [era, setEra] = useState<'card' | 'board'>('board')
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: `${stepIndex}-${dec}`, playing, duration: 6000, loop: true })

  useEffect(() => {
    if (scene === 'fastconformer') {
      const frames = 1000 / Number(sub)
      setReadouts({ rate: Math.round((100 / Number(sub)) * 10) / 10, frames, pairs: frames * frames })
    } else setReadouts({ rate: '—', frames: '—', pairs: '—' })
  }, [scene, sub, setReadouts])

  if (scene === 'speed') {
    return (
      <Scene>
        <Figure label="RTFx · seconds of audio transcribed per second of compute · higher is faster" caption="Parakeet v3 runs about 13 times faster than Whisper large-v3 on the leaderboard's hardware, at a lower English WER.">
          <Bars
            labelWidth={210}
            max={6400}
            items={[
              { label: 'Parakeet TDT 0.6B v3', note: 'English WER 7.04', value: 6322, tone: 'accent' },
              { label: 'Parakeet TDT 0.6B v2', note: 'English only · WER 6.93', value: 6148, tone: 'accent' },
              { label: 'Canary 1B v2', note: 'WER 8.43', value: 1854, tone: 'data' },
              { label: 'Whisper large-v3-turbo', note: 'WER 8.75', value: 809, tone: 'mute' },
              { label: 'Whisper large-v3', note: 'WER 8.24', value: 471, tone: 'mute' },
            ]}
            label="RTFx: Parakeet v3 6322, v2 6148, Canary 1854, Whisper turbo 809, Whisper large-v3 471."
          />
        </Figure>
        <Source>docs/research/leaderboard.md, English tab, v1.18.2. The GPU behind these RTFx numbers is not recorded.</Source>
      </Scene>
    )
  }

  if (scene === 'fastconformer') {
    const factor = Number(sub)
    const out = 200 / factor
    return (
      <Scene>
        <Controls>
          <Segmented label="Downsampling at the input" value={sub} onChange={setSub} options={[{ value: '4', label: '4× Conformer' }, { value: '8', label: '8× FastConformer' }]} />
        </Controls>
        <Figure label="2 seconds of log-mel features · 200 frames of 10 ms">
          <FrameStrip frames={Array.from({ length: 200 }, (_, i) => ({ value: 0.25 + 0.2 * Math.sin(i / 7) }))} cellWidth={3} label="200 input frames." />
        </Figure>
        <Figure label={`What the encoder sees · ${out} frames of ${10 * factor} ms`} caption="Attention compares every frame with every other frame. Half the frames means a quarter of the comparisons.">
          <FrameStrip frames={Array.from({ length: out }, (_, i) => ({ label: String(i + 1), value: 0.55 }))} cellWidth={factor === 8 ? 24 : 12} label={`${out} encoder frames.`} />
        </Figure>
        <StatRow>
          <Stat value="2.8×" label="faster than Conformer, as reported in the FastConformer paper" tone="accent" />
          <Stat value="2.9×" label="fewer multiply-adds in the encoder" tone="data" />
        </StatRow>
        <Source>docs/research/models.md, "Building blocks" [P6]</Source>
      </Scene>
    )
  }

  if (scene === 'tdt') {
    const steps = decoderSteps(dec)
    const k = reduced ? steps.length - 1 : Math.min(steps.length - 1, Math.max(0, Math.floor(t * steps.length)))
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
        <Figure label={`${T} encoder frames of 80 ms · decoder step ${k + 1} of ${steps.length}`} caption={dec === 'tdt' ? 'Each step writes a token and how many frames it lasts, then jumps ahead.' : 'Each step either writes a token or writes a blank (∅) to move to the next frame.'}>
          <FrameStrip frames={Array.from({ length: T }, (_, i) => ({ label: labels.get(i)?.replace('▁', '') ?? '', value: visited.has(i) ? 0.7 : 0.08 }))} active={steps[k].frame} cellWidth={26} label="Encoder frames. Shaded frames were visited by the decoder." />
        </Figure>
        <ol className="dm-listing" aria-label="Decoder outputs so far">
          {steps.slice(0, k + 1).map((s, i) => (
            <li key={i} className={i === k ? 'is-active' : undefined}>
              <span>
                frame {s.frame + 1}: {s.out}
              </span>
            </li>
          ))}
        </ol>
        <StatRow>
          <Stat value={steps.length} label={`decoder steps for ${UTT.length} tokens in this toy`} tone={dec === 'tdt' ? 'accent' : 'ink'} />
          <Stat value="2.82×" label="faster inference than a standard transducer, at best, in the TDT paper" tone="data" />
        </StatRow>
        <Source>docs/research/models.md, "Building blocks" [P5]. The toy utterance is made up.</Source>
      </Scene>
    )
  }

  if (scene === 'data') {
    return (
      <Scene>
        <Figure label="Parakeet v3 training data" caption="About 98.5% of the hours are pseudo-labels. The human-transcribed set is small but clean.">
          <Bars
            labelWidth={200}
            max={660000}
            items={[
              { label: 'Granary pseudo-labels', note: 'YTC, MOSEL, YODAS', value: 660000, text: '≈660 000 h', tone: 'accent' },
              { label: 'NeMo ASR Set 3.0', note: 'human-transcribed', value: 10000, text: '≈10 000 h', tone: 'data' },
            ]}
            label="About 660 thousand hours of Granary pseudo-labels and 10 thousand hours of human transcripts."
          />
        </Figure>
        <p className="dm-card">
          <span className="label">Inside NeMo ASR Set 3.0</span>
          LibriSpeech 960 h, Fisher, NSC Part 1, VCTK, Europarl-ASR, MLS, Mozilla Common Voice v7, AMI.
        </p>
        <p className="kit-hint">The companion paper describes 227k h of NeMo ASR Set inside a larger 1.7M h mixture for all tasks. The two numbers cover different scopes.</p>
        <Source>docs/research/models.md, "parakeet-tdt-0.6b-v3 in detail" [P1][P7] · module 6 lessons 4 and 5 show how Granary was made</Source>
      </Scene>
    )
  }

  if (scene === 'training') {
    return (
      <Scene>
        <Timeline
          items={[
            { when: 'Start', title: 'Multilingual CTC checkpoint', text: 'Pretrained on Granary. Parakeet v3 starts from it, not from random weights.' },
            { when: 'Stage 1', title: '150 000 steps', text: '128 A100 GPUs. Languages sampled with temperature 0.5.' },
            { when: 'Stage 2', title: '5 000 steps', text: '4 A100 GPUs, on about 7 500 h of high-quality NeMo ASR Set 3.0.' },
          ]}
        />
        <Figure label="Parakeet v2, the English-only model, for comparison">
          <Timeline
            items={[
              { when: 'Data', title: '≈120 000 h English', text: '10k h human-transcribed + 110k h of Granary English.' },
              { when: 'Stage 1', title: '150 000 steps', text: '64 A100 GPUs.' },
              { when: 'Stage 2', title: '2 500 steps', text: '4 A100 GPUs, about 500 h human-transcribed.' },
            ]}
          />
        </Figure>
        <p className="dm-card is-bad">
          <span className="label">Not published</span>
          Wall-clock training time and GPU-hours, for any Parakeet model.
        </p>
        <Source>docs/research/models.md [P1][P2][P7]</Source>
      </Scene>
    )
  }

  if (scene === 'tokenizer') {
    return (
      <Scene>
        <Figure label="One SentencePiece tokenizer · 8 192 tokens · 25 languages">
          <Chips items={V3_LANGS.map(l => ({ text: l, tone: 'data' }))} label="The 25 languages Parakeet v3 covers." />
        </Figure>
        <Figure label="Indian languages in Parakeet v3" caption="None. Not one Indian language is on the model card.">
          <Chips items={INDIAN.map(l => ({ text: l, tone: 'error' }))} label="Indian languages, all missing from Parakeet v3." />
        </Figure>
        <p className="kit-hint">Not verified: whether the 8 192 tokens contain any Devanagari or other Indian-script pieces. The language list suggests they do not.</p>
        <Source>docs/research/models.md, "parakeet-tdt-0.6b-v3 in detail" [P1][P7]</Source>
      </Scene>
    )
  }

  if (scene === 'results') {
    const card = era === 'card'
    return (
      <Scene>
        <Controls>
          <Segmented label="English average WER from" value={era} onChange={setEra} options={[{ value: 'card', label: 'Model card (older test sets)' }, { value: 'board', label: 'Leaderboard v1.18.2' }]} />
        </Controls>
        <Figure label={`English average WER · ${card ? 'as printed on each model card' : 'today, 9 test sets'}`} caption="Same models, different test sets. Always name the leaderboard version next to a number.">
          <Bars
            max={8}
            labelWidth={200}
            format={v => v.toFixed(2)}
            items={[
              { label: 'Parakeet TDT 0.6B v3', value: card ? 6.34 : 7.04, tone: 'accent' },
              { label: 'Parakeet TDT 0.6B v2', value: card ? 6.05 : 6.93, tone: 'accent' },
            ]}
            label="English WER of Parakeet v3 and v2."
          />
        </Figure>
        <Figure label="Leaderboard v1.18.2 · multilingual tab · Parakeet v3 WER">
          <Bars
            max={10}
            labelWidth={120}
            format={v => v.toFixed(2)}
            items={[
              { label: 'Spanish', value: 3.71, tone: 'data' },
              { label: 'German', value: 4.12, tone: 'data' },
              { label: 'Italian', value: 4.73, tone: 'data' },
              { label: 'French', value: 5.4, tone: 'data' },
              { label: 'Portuguese', value: 6.08, tone: 'data' },
              { label: 'Dutch', value: 7.53, tone: 'data' },
              { label: 'Hindi', value: null, text: 'not evaluated' },
            ]}
            label="Parakeet v3 WER per language. Hindi is not evaluated."
          />
        </Figure>
        <Source>docs/research/leaderboard.md · docs/research/models.md (card: FLEURS 11.97 over 25 languages)</Source>
      </Scene>
    )
  }

  return (
    <Scene>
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
      <Source>docs/research/models.md, docs/research/leaderboard.md</Source>
    </Scene>
  )
}
