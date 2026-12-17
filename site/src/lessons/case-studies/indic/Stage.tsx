import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Toggle, TokenRow, type TokenTone } from '../../../ui'
import { Bars, Chips, Scene, Source, Stat, StatRow } from '../_shared/case'
import './indic.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['scripts', 'gap', 'data', 'indicconformer', 'check-data', 'predict', 'nemotron', 'sarvam', 'check-nemotron', 'leaderboard', 'sfs-indic', 'recap'] as const
type Scene = (typeof SCENES)[number]

/** Unicode blocks. Each Indic block puts the letter "ka" at offset 0x15. */
const SCRIPTS = [
  { name: 'Devanagari', from: 0x0900, langs: 'Hindi, Marathi', ka: 0x0915 },
  { name: 'Bengali', from: 0x0980, langs: 'Bengali, Assamese', ka: 0x0995 },
  { name: 'Gurmukhi', from: 0x0a00, langs: 'Punjabi', ka: 0x0a15 },
  { name: 'Gujarati', from: 0x0a80, langs: 'Gujarati', ka: 0x0a95 },
  { name: 'Odia', from: 0x0b00, langs: 'Odia', ka: 0x0b15 },
  { name: 'Tamil', from: 0x0b80, langs: 'Tamil', ka: 0x0b95 },
  { name: 'Telugu', from: 0x0c00, langs: 'Telugu', ka: 0x0c15 },
  { name: 'Kannada', from: 0x0c80, langs: 'Kannada', ka: 0x0c95 },
  { name: 'Malayalam', from: 0x0d00, langs: 'Malayalam', ka: 0x0d15 },
  { name: 'Perso-Arabic', from: 0x0600, langs: 'Urdu', ka: 0x06a9 },
]

function scriptOf(word: string) {
  const c = word.codePointAt(0) ?? 0
  if (/[a-z]/i.test(word[0] ?? '')) return 'Latin'
  return SCRIPTS.find(s => c >= s.from && c < s.from + 0x80)?.name ?? 'other'
}

const TONE: Record<string, TokenTone> = { Latin: 'data', Devanagari: 'accent', other: 'muted' }

const HINDI_BOARD = [
  { label: 'fonada/kapture-v3', value: 6.54, open: false },
  { label: 'meta/muse-voice-transcribe', value: 7.16, open: false },
  { label: 'elevenlabs/scribe_v2', value: 8.45, open: false },
  { label: 'openai/gpt-transcribe', value: 8.59, open: false },
  { label: 'ai4bharat/indic-conformer-600m', value: 8.78, open: true },
  { label: 'TheStageAI/thewhisper-large-v3-turbo', value: 8.96, open: true },
  { label: 'nvidia/Nemotron-3.5-Transcribe-30B-A4B', value: 9.6, open: true },
  { label: 'ARTPARK-IISc/SraVaani-1.0', value: 11.38, open: true },
  { label: 'Qwen/Qwen3-ASR-1.7B', value: 12.74, open: true },
  { label: 'nvidia/nemotron-3.5-asr-streaming-0.6b', value: 14.18, open: true },
  { label: 'hf-audio/omniasr-llm-7b-v2', value: 14.8, open: true },
  { label: 'bharatgenai/Shrutam-2', value: 18.92, open: true },
  { label: 'openai/whisper-large-v3', value: 29.86, open: true },
  { label: 'openai/whisper-large-v3-turbo', value: 41.55, open: true },
]

const NEMOTRON = { given: { low: 8.13, high: 6.81 }, detected: { low: 11.47, high: 8.23 } }

export function IndicStage({ stepIndex }: StageProps) {
  const named: Scene = SCENES[stepIndex] ?? 'scripts'
  // A check shows the figure it asks about once it is answered.
  const scene = named === 'check-nemotron' ? 'nemotron' : named === 'check-data' ? 'data' : named
  const setReadouts = useReadouts()
  const [text, setText] = useState('मेरा laptop बहुत slow है')
  const [lid, setLid] = useState<'given' | 'detected'>('given')
  const [latency, setLatency] = useState<'low' | 'high'>('low')
  const [openOnly, setOpenOnly] = useState(false)
  const [scale, setScale] = useState<'log' | 'linear'>('log')

  useEffect(() => {
    if (scene === 'nemotron') setReadouts({ wer: NEMOTRON[lid][latency], latency: latency === 'low' ? 80 : 1120 })
    else setReadouts({ wer: '—', latency: '—' })
  }, [scene, lid, latency, setReadouts])

  if (scene === 'scripts') {
    const words = text.split(/\s+/).filter(Boolean)
    const scripts = [...new Set(words.map(scriptOf))]
    return (
      <Scene>
        <ul className="ic-scripts" aria-label="Ten scripts used by twelve Indian languages, with the letter ka in each.">
          {SCRIPTS.map(s => (
            <li key={s.name}>
              <span className="ic-ka" lang="und">
                {String.fromCodePoint(s.ka)}
              </span>
              <span>
                <b>{s.name}</b>
                <span className="dm-bar-note">{s.langs}</span>
              </span>
            </li>
          ))}
        </ul>
        <label className="ic-input">
          <span className="kit-control-label">Type a sentence · each word is tagged with its script</span>
          <input value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
        </label>
        <TokenRow tokens={words.map(w => ({ text: w, tone: TONE[scriptOf(w)] ?? 'default' }))} label="The words of the sentence, coloured by script." />
        <p className="kit-hint" aria-live="polite">
          {scripts.length > 1 ? `${scripts.length} scripts in one sentence: ${scripts.join(' and ')}. This is code-switching.` : `One script: ${scripts[0] ?? 'none'}.`}
        </p>
      </Scene>
    )
  }

  if (scene === 'gap') {
    return (
      <Scene>
        <Figure label="Parakeet v3 covers 25 European languages">
          <Chips items={['bg', 'hr', 'cs', 'da', 'nl', 'en', 'et', 'fi', 'fr', 'de', 'el', 'hu', 'it', 'lv', 'lt', 'mt', 'pl', 'pt', 'ro', 'sk', 'sl', 'es', 'sv', 'ru', 'uk'].map(l => ({ text: l, tone: 'data' }))} label="Parakeet v3 languages." />
        </Figure>
        <Figure label="Indian languages in Parakeet v3: none">
          <Chips items={['hi', 'bn', 'mr', 'ta', 'te', 'kn', 'ml', 'gu', 'pa', 'or', 'as', 'ur'].map(l => ({ text: l, tone: 'error' }))} label="Twelve Indian languages, none covered by Parakeet v3." />
        </Figure>
        <Figure label="Open ASR Leaderboard v1.18.2 · Hindi average WER">
          <Bars
            max={45}
            labelWidth={200}
            format={v => v.toFixed(2)}
            items={[
              { label: 'Parakeet TDT 0.6B v3', value: null, text: 'not evaluated' },
              { label: 'Whisper large-v3', value: 29.86, tone: 'accent' },
              { label: 'Whisper large-v3-turbo', value: 41.55, tone: 'accent' },
            ]}
            label="Parakeet v3 has no Hindi score. Whisper large-v3 scores 29.86, turbo 41.55."
          />
        </Figure>
        <Source><Cite bare to={['models:P1', 'leaderboard:L1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'data') {
    return (
      <Scene>
        <Figure label="Labelled hours of Indian-language speech" caption="The volunteer and pseudo-labelled sets hold a few hours of Hindi. AI4Bharat's sets hold thousands of hours across many languages. From datasets.md and granary.md.">
          <Bars
            scale={scale}
            min={1}
            max={11200}
            labelWidth={190}
            items={[
              { label: 'Granary v2, Hindi', note: 'public release', value: 12.3, text: '12.3 h', tone: 'mute' },
              { label: 'Common Voice 27, Hindi', note: 'validated', value: 15.7, text: '15.7 h', tone: 'mute' },
              { label: 'Kathbath', note: '12 languages', value: 1684, text: '1 684 h', tone: 'data' },
              { label: 'Shrutilipi', note: '12 languages', value: 6400, text: '6 400+ h', tone: 'data' },
              { label: 'IndicVoices', note: '22 languages', value: 11200, text: '11.2K h', tone: 'data' },
            ]}
            label="Granary v2 Hindi 12.3 hours, Common Voice Hindi 15.7, Kathbath 1684, Shrutilipi 6400, IndicVoices 11200."
          />
        </Figure>
        <Controls>
          <Segmented label="Axis" value={scale} onChange={setScale} options={[{ value: 'log', label: 'Log' }, { value: 'linear', label: 'Linear' }]} />
          <span className="kit-hint">Hindi's share of IndicVoices and Shrutilipi was not collected for the research file.</span>
        </Controls>
      </Scene>
    )
  }

  if (scene === 'indicconformer') {
    return (
      <Scene>
        <div className="dm-split">
          <div className="dm-card is-good">
            <span className="label">AI4Bharat IndicConformer-600M</span>
            <p>Hybrid CTC and RNN-T Conformer, 600M parameters.</p>
            <p>All 22 scheduled Indian languages. MIT licence.</p>
            <p>
              Hindi leaderboard: <b>8.78 WER</b>, rank 6 of 42, the best open-weights model.
            </p>
          </div>
          <div className="dm-card">
            <span className="label">Bodhan AI Indic-Transcribe-core</span>
            <p>Canary-1b-v2 architecture, 1.2B parameters. 25 languages: the 22 scheduled ones, Indian English, Bhojpuri and Bhili.</p>
            <p>Custom Indic Open Model License. Granary v2 uses it as the first labelling model for Indian languages.</p>
          </div>
        </div>
        <Figure label="'Voice of India' benchmark, average OIWER · Bodhan AI's own numbers" caption="The company whose model leads it ran it. No independent replication was found. models.md [A1][A3].">
          <Bars
            max={45}
            labelWidth={190}
            format={v => v.toFixed(1)}
            items={[
              { label: 'Indic-Transcribe-core', value: 8.7, tone: 'accent' },
              { label: 'Sarvam Saaras V3', value: 10.7, tone: 'mute' },
              { label: 'IndicConformer', value: 17.8, tone: 'data' },
              { label: 'Gemini 3 Pro', value: 21.1, tone: 'mute' },
              { label: 'OmniASR LLM 7B', value: 44.5, tone: 'mute' },
            ]}
            label="Voice of India OIWER as published by Bodhan AI."
          />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'predict') {
    return (
      <Scene>
        <Figure label="nemotron-3.5-asr-streaming-0.6b · FLEURS Hindi WER · NVIDIA's numbers">
          <Bars
            max={12}
            labelWidth={190}
            items={(['given', 'detected'] as const).flatMap(l =>
              (['low', 'high'] as const).map(lt => ({
                key: `${l}-${lt}`,
                label: `${l === 'given' ? 'Told' : 'Detects'} · ${lt === 'low' ? '80 ms' : '1.12 s'}`,
                value: null,
                text: '?',
              })),
            )}
            label="The four settings, with their scores hidden."
          />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'nemotron') {
    return (
      <Scene>
        <Controls>
          <Segmented label="Language" value={lid} onChange={setLid} options={[{ value: 'given', label: 'Told it is Hindi' }, { value: 'detected', label: 'Detects it itself' }]} />
          <Segmented label="Streaming chunk" value={latency} onChange={setLatency} options={[{ value: 'low', label: '80 ms' }, { value: 'high', label: '1.12 s' }]} />
        </Controls>
        <Figure label="nemotron-3.5-asr-streaming-0.6b · FLEURS Hindi WER · NVIDIA's numbers">
          <Bars
            max={12}
            labelWidth={190}
            format={v => v.toFixed(2)}
            items={(['given', 'detected'] as const).flatMap(l =>
              (['low', 'high'] as const).map(lt => ({
                key: `${l}-${lt}`,
                label: `${l === 'given' ? 'Told' : 'Detects'} · ${lt === 'low' ? '80 ms' : '1.12 s'}`,
                value: NEMOTRON[l][lt],
                tone: l === lid && lt === latency ? ('accent' as const) : ('mute' as const),
              })),
            )}
            label="Hindi WER for the four settings."
          />
        </Figure>
        <StatRow>
          <Stat value="June 2026" label="first open NVIDIA ASR model that transcribes Hindi · OpenMDW licence" tone="data" />
          <Stat value="9.60" label="Nemotron-3.5-Transcribe-30B-A4B on the Hindi leaderboard · Hindi rated Leading" tone="accent" />
        </StatRow>
        <p className="kit-hint">The 30B model rates Bengali, Marathi, Tamil and Telugu as Supported. The 0.6B streaming model lists no Indian language besides Hindi.</p>
        <Source><Cite bare to={['models:N1', 'models:N2', 'leaderboard:L1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'sarvam') {
    return (
      <Scene>
        <div className="dm-split">
          <div className="dm-card">
            <span className="label">Saaras v3 · February 2026</span>
            <p>Trained on more than 1M hours, in three phases: pretraining, supervised fine-tuning, reinforcement learning.</p>
            <p>
              IndicVoices, 10 languages: <b>19.31% WER</b>. Saaras v2.5 scored about 22%.
            </p>
          </div>
          <div className="dm-card">
            <span className="label">Saaras v4 · September 2026</span>
            <p>22 Indian languages plus English.</p>
            <p>An audio encoder, a downsampling adapter, and a 3B state-space language-model decoder trained in-house.</p>
            <p>Language-ID error 5.22% across all 22 languages.</p>
          </div>
        </div>
        <ul className="dm-cards">
          <li className="dm-card is-bad">
            <span className="label">Not public</span>
            <p>The weights of every current Saarika and Saaras model, and the architecture details.</p>
          </li>
          <li className="dm-card is-bad">
            <span className="label">Not on the leaderboard</span>
            <p>Sarvam's models do not appear on the Open ASR Leaderboard, so they cannot be compared there.</p>
          </li>
        </ul>
        <Source><Cite bare to={['models:S1', 'models:S2', 'leaderboard:L1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'leaderboard') {
    const rows = HINDI_BOARD.filter(r => !openOnly || r.open)
    return (
      <Scene>
        <Controls>
          <Toggle label="Open weights only" checked={openOnly} onChange={setOpenOnly} />
        </Controls>
        <Figure label="Open ASR Leaderboard v1.18.2 · Hindi · mean of two Voice Arena test sets" caption="Violet: open weights. Grey: API only. Blue: IndicConformer, the best open model.">
          <div className="cs-compact">
            <Bars max={42} labelWidth={300} format={v => v.toFixed(2)} items={rows.map(r => ({ key: r.label, label: r.label, value: r.value, tone: r.label.includes('indic-conformer') ? 'accent' : r.open ? 'data' : 'mute' }))} label="Hindi WER of models on the leaderboard." />
          </div>
        </Figure>
      </Scene>
    )
  }

  if (scene === 'sfs-indic') {
    return (
      <Scene>
        <ul className="dm-stations">
          {[
            ['Start', 'Parakeet v3, a strong 25-language model.'],
            ['Tokenizer', 'Add Indian-script pieces. Parakeet v3’s tokenizer has none: the course scanned every piece.'],
            ['Data', 'IndicVoices, Shrutilipi, Kathbath: about 19.3K labelled hours.'],
            ['Evaluate', 'Vistaar, FLEURS test, Lahaja. Never train on them.'],
            ['Compare', 'Report WER next to IndicConformer and Nemotron on the same tests.'],
          ].map(([a, b]) => (
            <li key={a}>
              <span className="label">{a}</span>
              {b}
            </li>
          ))}
        </ul>
        <p className="dm-card">
          <span className="label">Why fine-tune Parakeet, if IndicConformer already exists?</span>
          The course teaches how to add languages to a strong model. The sfs-indic model must report its WER honestly next to the open models that already cover Hindi.
        </p>
        <Source>the course’s sfs-indic plan · <Cite bare to={['datasets:D12', 'datasets:D16', 'datasets:D14', 'datasets:D15', 'datasets:D17']} /></Source>
      </Scene>
    )
  }

  return (
    <Scene>
      <StatRow>
        <Stat value="0" label="Indian languages in Parakeet v3" />
        <Stat value="8.78" label="IndicConformer Hindi WER, best open model" tone="data" />
        <Stat value="29.86" label="Whisper large-v3 Hindi WER" tone="accent" />
        <Stat value="~19.3K h" label="AI4Bharat labelled Indian-language data" tone="data" />
      </StatRow>
      <Source><Cite bare to={['models:P1', 'leaderboard:L1', 'datasets:D12', 'datasets:D16', 'datasets:D14']} /></Source>
    </Scene>
  )
}
