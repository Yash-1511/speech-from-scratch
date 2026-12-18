import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AudioLines, Filter } from 'lucide-react'
import { Cite, Controls, Figure, IsoBadge, IsoCylinder, IsoModel, Segmented, Slider, Toggle, TokenRow, usePlayhead, useReducedMotion, type IsoTone, type Point3 } from '../../../ui'
import { FitStage, LineMachine, type Leg, type Station } from '../../training/_shared/line'
import '../../training/_shared/training.css'
import { Bars, Scene, Source, Stacked, Stat, StatRow, Timeline, fmt } from '../_shared/case'
import { Piles } from '../_shared/piles'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['scale', 'mix', 'cleaning', 'architecture', 'prompt', 'sizes', 'check-prompt', 'training', 'predict', 'results', 'check-turbo', 'recap'] as const
type Scene = (typeof SCENES)[number]

const SIZES = [
  { name: 'tiny', layers: '4', width: 384, heads: 6, params: 39 },
  { name: 'base', layers: '6', width: 512, heads: 8, params: 74 },
  { name: 'small', layers: '12', width: 768, heads: 12, params: 244 },
  { name: 'medium', layers: '24', width: 1024, heads: 16, params: 769 },
  { name: 'large', layers: '32', width: 1280, heads: 20, params: 1550 },
  { name: 'turbo', layers: '32 enc / 4 dec', width: 1280, heads: 20, params: 809 },
]

const WEB = [
  { audio: 'en', text: 'So today, we are going to talk about bread.', step: 0, note: 'kept' },
  { audio: 'en', text: 'TODAY WE ARE GOING TO TALK ABOUT BREAD', step: 2, note: 'all capitals: looks machine-made' },
  { audio: 'en', text: 'today we are going to talk about bread and why it rises', step: 2, note: 'all lower case, no commas: looks machine-made' },
  { audio: 'fr', text: 'Welcome, everyone, to the market.', step: 0, note: 'English text on French audio: kept as translation data' },
  { audio: 'en', text: 'Willkommen, alle zusammen.', step: 3, note: 'audio language and text language disagree' },
  { audio: 'en', text: 'So today, we are going to talk about bread!', step: 4, note: 'near-duplicate of the first transcript' },
  { audio: 'en', text: '(music, no speech)', step: 0, note: 'kept with a "no speech" target' },
  { audio: 'en', text: 'And the next slide shows the results.', step: 6, note: 'from a source with a high error rate, removed by hand' },
  { audio: 'en', text: 'Thank you all for coming to this talk.', step: 7, note: 'overlaps the TED-LIUM 3 test set' },
]

const CLEAN_STEPS = [
  'Collect audio with transcripts from the internet.',
  'Remove transcripts that look machine-generated: all capitals, all lower case, no commas.',
  'Language ID on the audio, compared with the text language. Disagree: drop, unless the text is English (then it is translation data).',
  'Fuzzy-deduplicate transcripts.',
  'Cut into 30 s segments. Keep segments with no speech, with a "no speech" target.',
  'Train a first model, find sources with high error rates, remove them by hand.',
  'Remove overlap with the TED-LIUM 3 test set.',
]

export function WhisperStage({ stepIndex, playing }: StageProps) {
  const named: Scene = SCENES[stepIndex] ?? 'scale'
  // A check shows the figure it asks about once it is answered.
  const scene = named === 'check-prompt' ? 'prompt' : named === 'check-turbo' ? 'sizes' : named
  const setReadouts = useReadouts()
  const [scale, setScale] = useState<'log' | 'linear'>('linear')
  const [cleanUpTo, setCleanUpTo] = useState(1)
  const [size, setSize] = useState(4)
  const [lang, setLang] = useState<'detect' | 'en' | 'hi' | 'fr'>('hi')
  const [task, setTask] = useState<'transcribe' | 'translate'>('transcribe')
  const [stamps, setStamps] = useState(false)
  const [board, setBoard] = useState<'en' | 'hi'>('hi')

  useEffect(() => {
    if (scene === 'sizes') setReadouts({ params: SIZES[size].params, layers: SIZES[size].layers, width: SIZES[size].width })
    else if (scene === 'architecture' || scene === 'recap') setReadouts({ params: 1550, layers: '32', width: 1280 })
    else setReadouts({ params: '—', layers: '—', width: '—' })
  }, [scene, size, setReadouts])

  if (scene === 'scale') {
    return (
      <Scene>
        <Piles small={{ hours: 960, label: 'LibriSpeech · 960 h', tone: 'pink' }} big={{ hours: 680000, label: 'Whisper · 680 000 h', tone: 'blue' }} width={640} height={230} />
        <Figure label="Hours of labelled training audio">
          <Bars
            scale={scale}
            min={100}
            max={680000}
            labelWidth={110}
            items={[
              { label: 'LibriSpeech', note: 'train 960 h', value: 960, text: '960 h', tone: 'data' },
              { label: 'Whisper (2022)', note: 'web audio + transcripts', value: 680000, text: '680 000 h', tone: 'accent' },
            ]}
            label="LibriSpeech 960 hours against Whisper's 680 thousand hours."
          />
        </Figure>
        <Controls>
          <Segmented label="Axis" value={scale} onChange={setScale} options={[{ value: 'linear', label: 'Linear' }, { value: 'log', label: 'Log' }]} />
        </Controls>
        <Source><Cite bare to={['models:W1', 'datasets:D1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'mix') {
    return (
      <Scene>
        <div className="tr-split is-wide-right">
        <MixPile />
        <div>
        <Figure label="Whisper v1 and v2 · 680 000 h by task">
          <Stacked
            parts={[
              { label: 'English ASR', value: 438000, tone: 'ink', text: '≈438 000 h (by subtraction)' },
              { label: 'Non-English ASR', value: 117000, tone: 'data', text: '117 000 h, 96 languages' },
              { label: 'Translation to English', value: 125000, tone: 'accent', text: '125 000 h' },
            ]}
            label="680 thousand hours split into English ASR, non-English ASR and translation."
          />
        </Figure>
        <Figure label="large-v3 · a bigger, mostly machine-labelled mix">
          <Stacked
            parts={[
              { label: 'Weakly labelled', value: 1, tone: 'data', text: '1M h' },
              { label: 'Pseudo-labelled by large-v2', value: 4, tone: 'accent', text: '4M h' },
            ]}
            label="large-v3 trained on 1 million weakly labelled hours and 4 million pseudo-labelled hours."
          />
        </Figure>
        </div>
        </div>
        <Source><Cite bare to={['models:W1', 'models:W3']} /></Source>
      </Scene>
    )
  }

  if (scene === 'cleaning') {
    return (
      <Scene>
        <CleanLine upTo={cleanUpTo} kept={WEB.filter(w => !(w.step > 0 && w.step <= cleanUpTo)).length} playing={playing} stepKey={stepIndex} />
        <div className="tr-split is-even">
          <Controls>
            <Slider label="Apply cleaning steps 1 to" min={1} max={7} value={cleanUpTo} onChange={setCleanUpTo} format={v => `step ${v}`} />
          </Controls>
          <p className="kit-hint" aria-live="polite">
            <b>Step {cleanUpTo}:</b> {CLEAN_STEPS[cleanUpTo - 1]}
          </p>
        </div>
        <div className="dm-table-wrap cs-dense">
          <table className="dm-table cs-tight">
            <thead>
              <tr>
                <th>Audio</th>
                <th>Transcript found online</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {WEB.map(w => {
                const dropped = w.step > 0 && w.step <= cleanUpTo
                return (
                  <tr key={w.text} className={w.step === cleanUpTo ? 'is-active' : undefined}>
                    <td>{w.audio}</td>
                    <td className="dm-card-text" style={dropped ? { textDecoration: 'line-through', color: 'var(--ink-mute)' } : undefined}>
                      {w.text}
                    </td>
                    <td>
                      <span className={`dm-mark ${dropped ? 'is-no' : 'is-yes'}`}>{dropped ? `drop · ${w.step}` : 'keep'}</span>
                      {w.step === cleanUpTo && <div className="dm-bar-note">{w.note}</div>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Scene>
    )
  }

  if (scene === 'architecture') return <Architecture stepIndex={stepIndex} playing={playing} />

  if (scene === 'prompt') {
    const tokens = [
      { text: 'start', tone: 'muted' as const },
      lang === 'detect' ? { text: 'language: ?', tone: 'blank' as const } : { text: `language: ${lang}`, tone: 'accent' as const },
      { text: task, tone: 'data' as const },
      { text: stamps ? 'timestamps' : 'no timestamps', tone: 'muted' as const },
    ]
    const out =
      task === 'translate'
        ? lang === 'en'
          ? 'English audio needs no translation: the text is the transcript.'
          : 'The decoder writes English text, whatever language is spoken.'
        : lang === 'detect'
          ? 'The decoder first writes the language token itself, then the text in that language.'
          : `The decoder writes text in ${lang === 'hi' ? 'Hindi' : lang === 'fr' ? 'French' : 'English'}.`
    return (
      <Scene>
        <Controls>
          <Segmented label="Language token" value={lang} onChange={setLang} options={[{ value: 'detect', label: 'Let it detect' }, { value: 'en', label: 'en' }, { value: 'hi', label: 'hi' }, { value: 'fr', label: 'fr' }]} />
          <Segmented label="Task token" value={task} onChange={setTask} options={[{ value: 'transcribe', label: 'Transcribe' }, { value: 'translate', label: 'Translate' }]} />
          <Toggle label="Timestamps" checked={stamps} onChange={setStamps} />
        </Controls>
        <WhisperLine active={4} prompt={`${lang === 'detect' ? '?' : lang} · ${task}`} playing={playing} stepKey={stepIndex} height={250} />
        <TokenRow tokens={[...tokens, { text: '…text…', tone: 'default' }]} label="The decoder prompt: start, language, task, timestamps, then the text." />
        <p className="kit-hint" aria-live="polite">
          <b>Result:</b> {out}
          {stamps && ' Timestamp tokens mark where each phrase starts and ends.'}
        </p>
        <Source><Cite bare to={['models:W1']} /> §2.3, Fig. 1</Source>
      </Scene>
    )
  }

  if (scene === 'sizes') {
    const s = SIZES[size]
    return (
      <Scene>
        <div className="tr-split is-even">
          <div>
            <SizeShelf pick={size} />
            <Controls>
              <Slider label={`Model size · ${s.heads} heads`} min={0} max={SIZES.length - 1} value={size} onChange={setSize} format={i => SIZES[i].name} />
            </Controls>
          </div>
          <Figure label="Parameters, in millions">
            <div className="cs-compact">
              <Bars max={1550} labelWidth={60} items={SIZES.map((z, i) => ({ key: z.name, label: z.name, value: z.params, text: `${fmt(z.params)}M`, tone: i === size ? 'accent' : 'mute' }))} label="Parameters of each Whisper size from 39 million to 1550 million." />
            </div>
          </Figure>
        </div>
        {s.name === 'turbo' && (
          <p className="dm-card" aria-live="polite">
            turbo is large-v3 with the decoder cut from 32 layers to 4, then fine-tuned. It runs about 8 times faster than large in about 6 GB of GPU memory. It was not trained for translation.
          </p>
        )}
        <Source><Cite bare to={['models:W1', 'models:W2', 'models:W4']} /></Source>
      </Scene>
    )
  }

  if (scene === 'training') {
    return (
      <Scene>
        <TrainLine playing={playing} stepKey={stepIndex} />
        <StatRow>
          <Stat value="2^20" label="updates, about 2 to 3 passes over the data" tone="data" />
          <Stat value="none" label="data augmentation in the original models" />
        </StatRow>
        <Timeline
          items={[
            { when: '2022', title: 'v1, v2', text: '680 000 h, 80 mel bins, vocabulary of 51 865 tokens.' },
            { when: 'large-v3', title: 'More data', text: '1M h weakly labelled + 4M h pseudo-labelled by large-v2, 2 epochs. 128 mel bins.' },
            { when: 'turbo', title: 'Faster', text: 'large-v3 with 4 decoder layers, 809M parameters.' },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'results' || scene === 'predict') {
    const tab = scene === 'predict' ? 'en' : board
    const en = [
      { label: 'Cohere Transcribe 2.0', note: 'best open model · rank 4', value: 4.97, tone: 'data' as const },
      { label: 'Parakeet TDT 0.6B v3', note: 'rank 51', value: 7.04, tone: 'data' as const },
      { label: 'Whisper large-v3', note: 'rank 63 of 79', value: 8.24, tone: 'accent' as const },
      { label: 'Whisper large-v3-turbo', note: 'rank 67', value: 8.75, tone: 'accent' as const },
    ]
    const hi = [
      { label: 'IndicConformer 600M', note: 'best open model · rank 6', value: 8.78, tone: 'data' as const },
      { label: 'thewhisper-large-v3-turbo', note: 'TheStageAI · rank 7', value: 8.96, tone: 'data' as const },
      { label: 'Whisper large-v3', note: 'rank 38 of 42', value: 29.86, tone: 'accent' as const },
      { label: 'Whisper large-v3-turbo', note: 'rank 41', value: 41.55, tone: 'accent' as const },
    ]
    return (
      <Scene>
        {scene === 'results' && (
          <Controls>
            <Segmented label="Leaderboard tab" value={board} onChange={setBoard} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'Hindi' }]} />
          </Controls>
        )}
        <Figure label={`Open ASR Leaderboard v1.18.2 · ${tab === 'en' ? 'English average WER' : 'Hindi average WER'} · lower is better`}>
          <div className="cs-compact">
            <Bars max={tab === 'en' ? 10 : 45} labelWidth={200} format={v => v.toFixed(2)} items={tab === 'en' ? en : hi} label="Word error rates on the Open ASR Leaderboard." />
          </div>
        </Figure>
        <p className="kit-hint">
          {tab === 'en'
            ? 'Whisper is no longer near the top in English, but it is still a common baseline.'
            : 'On Hindi, Whisper large-v3 makes more than three times the errors of the best open model. Another company’s Whisper turbo build scores 8.96.'}
        </p>
        <Source><Cite bare to={['leaderboard:L1']} />, version v1.18.2 (9 December 2026)</Source>
      </Scene>
    )
  }

  return (
    <Scene>
      <Architecture stepIndex={stepIndex} playing={playing} height={250} />
      <StatRow>
        <Stat value="680k h" label="weakly labelled web audio" tone="accent" />
        <Stat value="1 decoder" label="many tasks, picked by prompt tokens" />
        <Stat value="29.86" label="Hindi WER of large-v3 on the leaderboard" tone="data" />
      </StatRow>
    </Scene>
  )
}

const STATIONS = ['audio', 'log-mel', 'conv', 'encoder', 'decoder', 'text'] as const

/**
 * Whisper as a machine: 30 s of audio becomes log-mel features, two
 * convolutions halve the frames, the pink encoder reads them and the blue
 * decoder writes tokens, starting from its prompt.
 */
function WhisperLine({ active = -1, prompt, playing, stepKey, height = 300 }: { active?: number; prompt?: string; playing: boolean; stepKey: unknown; height?: number }) {
  const on = (i: number) => active < 0 || i === active
  // Two rows: the audio side in front of the stage's back wall, the model side below it.
  const GAP = 4.8
  const ROW = 11
  const at = (i: number): [number, number] => (i < 3 ? [i * GAP, -i * GAP] : [ROW + (i - 3) * GAP, ROW - (i - 3) * GAP])
  const nodes: Station[] = [
    { kind: 'cyl', label: '30 s', tone: 'sand', icon: AudioLines, level: 0.7, w: 1.4, h: 1.1 },
    { kind: 'spec', label: '3000×80', w: 2, d: 1.2 },
    { kind: 'block', label: 'conv ×2', tone: 'amber', icon: Filter, on: active === 2, badge: active === 2 ? 'stride 2' : undefined, badgeTone: 'amber' },
    { kind: 'model', label: 'encoder', tone: 'pink', layers: 4, on: on(3), w: 1.8, d: 1.8, badge: active === 3 ? '1 500 frames' : undefined, badgeTone: 'pink' },
    { kind: 'model', label: 'decoder', tone: 'blue', layers: 4, on: on(4), w: 1.8, d: 1.8, badge: prompt, badgeTone: 'blue' },
    { kind: 'doc', label: 'text', tone: 'blue', on: on(5) },
  ]
  const stations = nodes.map((s, i): Station => ({ ...s, at: at(i) }))
  const legs: Leg[] = stations.slice(1).map((_, k) => ({ tone: k >= 3 ? 'blue' : 'pink', packets: active < 0 || k + 1 === active ? 2 : false, shape: k >= 3 ? 'dot' : 'square', elbow: k === 2 ? ('y' as const) : undefined }))
  return <LineMachine stations={stations} legs={legs} unit={12} playing={playing} stepKey={stepKey} height={height} label="Whisper: audio, log-mel features and two convolutions on the top row, then the pink encoder, the blue decoder and the text on the bottom row." />
}

function Architecture({ stepIndex, playing, height = 340 }: { stepIndex: number; playing: boolean; height?: number }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const active = reduced ? -1 : Math.min(STATIONS.length - 1, Math.floor(t * STATIONS.length))
  return (
    <Figure label={`Whisper · encoder-decoder Transformer${active >= 0 ? ` · ${STATIONS[active]}` : ''}`} caption="25 ms windows every 10 ms give 3 000 frames for 30 s. The second convolution has stride 2, so the encoder sees 1 500. large-v3 uses 128 mel bins instead of 80.">
      <WhisperLine active={active} playing={playing} stepKey={stepIndex} height={height} />
    </Figure>
  )
}

/** The 680 000 hours as one pile in three bands, heights to scale. */
function MixPile() {
  const bands: { h: number; tone: IsoTone }[] = [
    { h: 438, tone: 'sand' },
    { h: 117, tone: 'pink' },
    { h: 125, tone: 'blue' },
  ]
  const k = 2.4 / 680
  let z = 0
  return (
    <FitStage bounds={[[-1.6, 1.6, 0], [-1.6, -1.6, 3.2], [1.6, -1.6, 3.2], [1.6, 1.6, 0]]} width={300} height={330} unit={14} label="One pile of 680 thousand hours in three bands: English transcription, other languages, translation.">
      {bands.map(b => {
        const at = z
        z += b.h * k
        return <IsoCylinder key={b.tone} x={0} y={0} z={at} r={1.5} h={b.h * k} tone={b.tone} level={1} shadow={at === 0} />
      })}
      <IsoBadge at={[0, 0, 2.4]} dy={-18} value="680 000 h" tone="blue" />
    </FitStage>
  )
}

/** The cleaning pipeline: the web pile, seven filters, and the clean pile. Filters past the slider are off. */
function CleanLine({ upTo, kept, playing, stepKey }: { upTo: number; kept: number; playing: boolean; stepKey: unknown }) {
  const stations: Station[] = [
    { kind: 'cyl', label: 'web', tone: 'sand', level: 0.9, w: 1.2, h: 1 },
    ...Array.from({ length: 7 }, (_, i): Station => ({ kind: 'block', label: String(i + 1), tone: i + 1 <= upTo ? 'green' : 'sand', dim: i + 1 > upTo, on: i + 1 === upTo, w: 1, d: 1, h: 0.6 })),
    { kind: 'cyl', label: `${kept} of ${WEB.length} kept`, tone: 'blue', level: kept / WEB.length, w: 1.2, h: 1 },
  ]
  const legs: Leg[] = stations.slice(1).map((_, i) => ({ tone: i < upTo ? 'blue' : undefined, packets: i === upTo - 1 || i === upTo ? 1 : false }))
  return <LineMachine stations={stations} legs={legs} step={3.9} width={640} height={96} unit={7} playing={playing} stepKey={stepKey} label={`Web transcripts pass cleaning filters 1 to ${upTo}; ${kept} of ${WEB.length} examples are kept.`} />
}

/** The six sizes on two shelves of three: one slab per four layers, wider for a wider model. */
function SizeShelf({ pick }: { pick: number }) {
  const GAP = 4.4
  const SHELF = 7.2
  const LAYER = 0.5
  const spot = (i: number) => (i < 3 ? { x: i * GAP, y: -i * GAP } : { x: SHELF + (i - 3) * GAP, y: SHELF - (i - 3) * GAP })
  const width = (i: number) => 1 + (SIZES[i].width / 1280) * 1.5
  const layers = (i: number) => Math.max(1, Math.round(parseInt(SIZES[i].layers, 10) / 4))
  const top = (i: number) => layers(i) * LAYER
  const corners = SIZES.flatMap((_, i): Point3[] => {
    const { x, y } = spot(i)
    const w = width(i)
    return [[x, y + w, 0], [x + w, y, top(i) + 0.8], [x + w, y + w, 0], [x, y, top(i) + 0.8]]
  })
  return (
    <FitStage bounds={corners} width={380} height={380} unit={12} label={`Six Whisper sizes as stacks of layers; ${SIZES[pick].name} is picked.`}>
      {SIZES.map((z, i) => (
        <g key={z.name} opacity={i === pick ? 1 : 0.55}>
          <IsoModel {...spot(i)} w={width(i)} d={width(i)} layers={layers(i)} layerH={0.4} gap={0.1} tone={i === pick ? 'blue' : 'sand'} active={i === pick ? layers(i) - 1 : -1} />
        </g>
      ))}
      <IsoBadge at={[spot(pick).x + width(pick), spot(pick).y + width(pick), 0]} dy={20} value={`${SIZES[pick].name} · ${fmt(SIZES[pick].params)}M`} tone="blue" size={14} />
    </FitStage>
  )
}

/** Training: the web pile feeds the GPUs, which train the model. What the GPUs cost was never published. */
function TrainLine({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <LineMachine
      stations={[
        { kind: 'cyl', label: '680 000 h', tone: 'blue', icon: AudioLines, level: 0.9, w: 1.5, h: 1.2, badge: '256 × 30 s per batch', badgeTone: 'blue' },
        { kind: 'gpu', label: 'GPUs', on: true, badge: 'GPU-hours: not published', badgeTone: 'red' },
        { kind: 'model', label: 'Whisper', tone: 'pink', layers: 4, on: true, w: 1.8, d: 1.8, badge: 'AdamW · FP16', badgeTone: 'pink' },
      ]}
      legs={[{ tone: 'blue', packets: 3, shape: 'square' }, { tone: 'pink', packets: 2 }]}
      step={8.5}
      unit={12}
      playing={playing}
      stepKey={stepKey}
      height={130}
      label="680 thousand hours feed GPUs in batches of 256 thirty-second segments; the GPU-hours were not published."
    />
  )
}
