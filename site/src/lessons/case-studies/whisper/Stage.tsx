import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, IsoArrow, IsoBlock, IsoStage, Segmented, Slider, Toggle, TokenRow, usePlayhead, useReducedMotion } from '../../../ui'
import { Bars, Scene, Source, Stacked, Stat, StatRow, Timeline, fmt } from '../_shared/case'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['scale', 'mix', 'cleaning', 'architecture', 'prompt', 'sizes', 'training', 'results', 'recap'] as const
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
  const scene: Scene = SCENES[stepIndex] ?? 'scale'
  const setReadouts = useReadouts()
  const [scale, setScale] = useState<'log' | 'linear'>('linear')
  const [cleanUpTo, setCleanUpTo] = useState(1)
  const [size, setSize] = useState(4)
  const [lang, setLang] = useState<'detect' | 'en' | 'hi' | 'fr'>('hi')
  const [task, setTask] = useState<'transcribe' | 'translate'>('transcribe')
  const [stamps, setStamps] = useState(false)
  const [board, setBoard] = useState<'en' | 'hi'>('en')

  useEffect(() => {
    if (scene === 'sizes') setReadouts({ params: SIZES[size].params, layers: SIZES[size].layers, width: SIZES[size].width })
    else if (scene === 'architecture' || scene === 'recap') setReadouts({ params: 1550, layers: '32', width: 1280 })
    else setReadouts({ params: '—', layers: '—', width: '—' })
  }, [scene, size, setReadouts])

  if (scene === 'scale') {
    return (
      <Scene>
        <Figure label="Hours of labelled training audio" caption="Whisper's training set is about 700 times LibriSpeech's 960 training hours.">
          <Bars
            scale={scale}
            min={100}
            max={680000}
            labelWidth={150}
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
        <Source>docs/research/models.md [W1] · docs/research/datasets.md [D1]</Source>
      </Scene>
    )
  }

  if (scene === 'mix') {
    return (
      <Scene>
        <Figure label="Whisper v1 and v2 · 680 000 h by task" caption="English speech recognition is the largest part. Translation pairs are non-English audio with English text.">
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
        <Source>docs/research/models.md, "Training data" [W1][W3]</Source>
      </Scene>
    )
  }

  if (scene === 'cleaning') {
    return (
      <Scene>
        <Controls>
          <Slider label="Apply cleaning steps 1 to" min={1} max={7} value={cleanUpTo} onChange={setCleanUpTo} format={v => `step ${v}`} />
        </Controls>
        <p className="dm-card" aria-live="polite">
          <span className="label">Step {cleanUpTo}</span>
          {CLEAN_STEPS[cleanUpTo - 1]}
        </p>
        <div className="dm-table-wrap">
          <table className="dm-table">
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
                      {(dropped || w.step === 0) && <div className="dm-bar-note">{w.note}</div>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="kit-hint">Example rows are made up. The seven steps are from the Whisper paper, section 2.1.</p>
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
        <Figure label="What the decoder is given before it writes" caption="Special tokens at the start of the decoder's input choose the language, the task and whether to write timestamps.">
          <TokenRow tokens={[...tokens, { text: '…text…', tone: 'default' }]} label="The decoder prompt: start, language, task, timestamps, then the text." />
        </Figure>
        <p className="dm-card" aria-live="polite">
          <span className="label">Result</span>
          {out}
          {stamps && ' Timestamp tokens mark where each phrase starts and ends.'}
        </p>
        <p className="kit-hint">The token names here are simplified. One model does all of these jobs, chosen by the prompt.</p>
        <Source>docs/research/models.md, "Architecture" [W1] §2.3, Fig. 1</Source>
      </Scene>
    )
  }

  if (scene === 'sizes') {
    const s = SIZES[size]
    return (
      <Scene>
        <Controls>
          <Slider label="Model size" min={0} max={SIZES.length - 1} value={size} onChange={setSize} format={i => SIZES[i].name} />
        </Controls>
        <Figure label="Parameters, in millions">
          <Bars max={1550} labelWidth={90} items={SIZES.map((z, i) => ({ key: z.name, label: z.name, value: z.params, text: `${fmt(z.params)}M`, tone: i === size ? 'accent' : 'mute' }))} label="Parameters of each Whisper size from 39 million to 1550 million." />
        </Figure>
        <StatRow>
          <Stat value={s.layers} label="encoder and decoder layers" />
          <Stat value={s.width} label="width of each layer" />
          <Stat value={s.heads} label="attention heads" />
        </StatRow>
        {s.name === 'turbo' && (
          <p className="dm-card" aria-live="polite">
            turbo is large-v3 with the decoder cut from 32 layers to 4, then fine-tuned. It runs about 8 times faster than large in about 6 GB of GPU memory. It was not trained for translation.
          </p>
        )}
        <Source>docs/research/models.md, "Sizes" [W1][W2][W4]</Source>
      </Scene>
    )
  }

  if (scene === 'training') {
    return (
      <Scene>
        <StatRow>
          <Stat value="256" label="30-second segments per batch" />
          <Stat value="2^20" label="updates, about 2 to 3 passes over the data" tone="data" />
          <Stat value="AdamW · FP16" label="optimiser and number format" />
          <Stat value="none" label="data augmentation in the original models" />
        </StatRow>
        <Timeline
          items={[
            { when: '2022', title: 'v1, v2', text: '680 000 h, 80 mel bins, vocabulary of 51 865 tokens.' },
            { when: 'large-v3', title: 'More data', text: '1M h weakly labelled + 4M h pseudo-labelled by large-v2, 2 epochs. 128 mel bins.' },
            { when: 'large-v3', title: 'Claim', text: '"10% to 20% reduction of errors compared to large-v2", per OpenAI.' },
            { when: 'turbo', title: 'Faster', text: 'large-v3 with 4 decoder layers, 809M parameters.' },
          ]}
        />
        <p className="dm-card is-bad">
          <span className="label">Not published</span>
          The GPU type and the GPU-hours used to train Whisper.
        </p>
        <Source>docs/research/models.md, "Training setup", "Mel bins and vocabulary" · docs/research/compute.md</Source>
      </Scene>
    )
  }

  if (scene === 'results') {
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
        <Controls>
          <Segmented label="Leaderboard tab" value={board} onChange={setBoard} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'Hindi' }]} />
        </Controls>
        <Figure label={`Open ASR Leaderboard v1.18.2 · ${board === 'en' ? 'English average WER' : 'Hindi average WER'} · lower is better`}>
          <Bars max={board === 'en' ? 10 : 45} labelWidth={200} format={v => v.toFixed(2)} items={board === 'en' ? en : hi} label="Word error rates on the Open ASR Leaderboard." />
        </Figure>
        <p className="kit-hint">
          {board === 'en'
            ? 'Whisper is no longer near the top in English, but it is still a common baseline.'
            : 'On Hindi, Whisper large-v3 makes more than three times the errors of the best open model. A Whisper turbo fine-tuned by another company scores 8.96.'}
        </p>
        <Source>docs/research/leaderboard.md, version v1.18.2 (9 December 2026)</Source>
      </Scene>
    )
  }

  return (
    <Scene>
      <Architecture stepIndex={stepIndex} playing={playing} />
      <StatRow>
        <Stat value="680k h" label="weakly labelled web audio" tone="accent" />
        <Stat value="1 decoder" label="many tasks, picked by prompt tokens" />
        <Stat value="29.86" label="Hindi WER of large-v3 on the leaderboard" tone="data" />
      </StatRow>
    </Scene>
  )
}

const STATIONS = [
  { label: 'Audio', sub: '30 s, 16 kHz' },
  { label: 'Log-mel', sub: '3 000 × 80' },
  { label: 'Conv ×2', sub: 'stride 2' },
  { label: 'Encoder', sub: '1 500 frames' },
  { label: 'Decoder', sub: 'writes tokens' },
]

function Architecture({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000, loop: true })
  const active = reduced ? -1 : Math.floor(t * STATIONS.length)
  const GAP = 3.2
  const SIZE = 2.4
  return (
    <Figure label="Whisper · encoder-decoder Transformer" caption="25 ms windows every 10 ms give 3 000 frames for 30 s. The second convolution has stride 2, so the encoder sees 1 500. large-v3 uses 128 mel bins instead of 80.">
      <IsoStage width={680} height={150} unit={22} origin={[62, 48]} label="Audio, log-mel features, two convolutions, encoder, decoder.">
        {STATIONS.slice(1).map((_, i) => (
          <IsoArrow key={i} from={[i * GAP + SIZE, -i * GAP + 0.3, 0.5]} to={[(i + 1) * GAP + 0.3, -(i + 1) * GAP + SIZE, 0.5]} active={i + 1 === active} />
        ))}
        {STATIONS.map((s, i) => (
          <IsoBlock key={s.label} x={i * GAP} y={-i * GAP} w={SIZE} d={SIZE} h={i >= 3 ? 1.6 : 1} label={s.label} sublabel={s.sub} active={i === active} tone={i === 4 ? 'accent' : i === 3 ? 'data' : 'paper'} />
        ))}
      </IsoStage>
    </Figure>
  )
}
