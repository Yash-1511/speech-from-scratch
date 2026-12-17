import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AudioLines, Ban, Languages, Lock, Scale, Timer } from 'lucide-react'
import { Cite, Controls, Figure, IsoBlock, IsoBounds, IsoStage, Segmented, Toggle, TokenRow, type TokenTone } from '../../../ui'
import { LineMachine, type Station } from '../../training/_shared/line'
import '../../training/_shared/training.css'
import { Piles } from '../_shared/piles'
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

export function IndicStage({ stepIndex, playing }: StageProps) {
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
        <ScriptCase used={scripts} />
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
        <GapLine playing={playing} stepKey={stepIndex} />
        <Figure label="Parakeet v3 covers 25 European languages">
          <Chips items={['bg', 'hr', 'cs', 'da', 'nl', 'en', 'et', 'fi', 'fr', 'de', 'el', 'hu', 'it', 'lv', 'lt', 'mt', 'pl', 'pt', 'ro', 'sk', 'sl', 'es', 'sv', 'ru', 'uk'].map(l => ({ text: l, tone: 'data' }))} label="Parakeet v3 languages." />
        </Figure>
        <Figure label="Indian languages in Parakeet v3: none">
          <Chips items={['hi', 'bn', 'mr', 'ta', 'te', 'kn', 'ml', 'gu', 'pa', 'or', 'as', 'ur'].map(l => ({ text: l, tone: 'error' }))} label="Twelve Indian languages, none covered by Parakeet v3." />
        </Figure>
        <Figure label="Open ASR Leaderboard v1.18.2 · Hindi average WER">
          <div className="cs-compact">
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
          </div>
        </Figure>
        <Source><Cite bare to={['models:P1', 'leaderboard:L1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'data') {
    return (
      <Scene>
        <div className="tr-split is-wide-right">
        <Piles small={{ hours: 15.7, label: 'Common Voice Hindi · 15.7 h', tone: 'sand' }} big={{ hours: 11200, label: 'IndicVoices · 11.2K h', tone: 'violet' }} width={260} height={200} />
        <Figure label="Labelled hours of Indian-language speech">
          <div className="cs-compact">
          <Bars
            scale={scale}
            min={1}
            max={11200}
            labelWidth={150}
            items={[
              { label: 'Granary v2, Hindi', note: 'public release', value: 12.3, text: '12.3 h', tone: 'mute' },
              { label: 'Common Voice 27, Hindi', note: 'validated', value: 15.7, text: '15.7 h', tone: 'mute' },
              { label: 'Kathbath', note: '12 languages', value: 1684, text: '1 684 h', tone: 'data' },
              { label: 'Shrutilipi', note: '12 languages', value: 6400, text: '6 400+ h', tone: 'data' },
              { label: 'IndicVoices', note: '22 languages', value: 11200, text: '11.2K h', tone: 'data' },
            ]}
            label="Granary v2 Hindi 12.3 hours, Common Voice Hindi 15.7, Kathbath 1684, Shrutilipi 6400, IndicVoices 11200."
          />
          </div>
        </Figure>
        </div>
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
        <TwoModels playing={playing} stepKey={stepIndex} />
        <Figure label="'Voice of India' benchmark, average OIWER · Bodhan AI's own numbers" caption="The company whose model leads it ran it. No independent replication was found.">
          <div className="cs-compact">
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
          </div>
        </Figure>
      </Scene>
    )
  }

  if (scene === 'predict') {
    return (
      <Scene>
        <StreamLine lid="given" latency="low" playing={playing} stepKey={stepIndex} />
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
        <StreamLine lid={lid} latency={latency} wer={NEMOTRON[lid][latency]} playing={playing} stepKey={stepIndex} />
        <div className="tr-split">
        <Figure label="nemotron-3.5-asr-streaming-0.6b · FLEURS Hindi WER · NVIDIA's numbers">
          <Bars
            max={12}
            labelWidth={120}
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
        <Controls>
          <Segmented label="Language" value={lid} onChange={setLid} options={[{ value: 'given', label: 'Told it is Hindi' }, { value: 'detected', label: 'Detects it' }]} />
          <Segmented label="Streaming chunk" value={latency} onChange={setLatency} options={[{ value: 'low', label: '80 ms' }, { value: 'high', label: '1.12 s' }]} />
          <p className="kit-hint">June 2026: NVIDIA's first open ASR model for Hindi (OpenMDW licence). Its 30B sibling scores 9.60 on the Hindi leaderboard.</p>
        </Controls>
        </div>
        <Source><Cite bare to={['models:N1', 'models:N2', 'leaderboard:L1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'sarvam') {
    return (
      <Scene>
        <ClosedLine playing={playing} stepKey={stepIndex} />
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
        <Figure label="Open ASR Leaderboard v1.18.2 · Hindi · mean of two Voice Arena test sets · lower is better">
          <div className="tr-split is-even cs-compact">
            {[rows.slice(0, Math.ceil(rows.length / 2)), rows.slice(Math.ceil(rows.length / 2))].map((half, k) => (
              <Bars key={k} max={42} labelWidth={170} format={v => v.toFixed(2)} items={half.map(r => ({ key: r.label, label: r.label.split('/')[1], value: r.value, tone: r.label.includes('indic-conformer') ? 'accent' : r.open ? 'data' : 'mute' }))} label={`Hindi WER of models on the leaderboard, part ${k + 1} of 2.`} />
            ))}
          </div>
        </Figure>
      </Scene>
    )
  }

  if (scene === 'sfs-indic') {
    return (
      <Scene>
        <PlanLine playing={playing} stepKey={stepIndex} />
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
      <PlanLine playing={playing} stepKey={stepIndex} />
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

/** The ten scripts as a type case: one block per script with its letter "ka" on top. The scripts in the typed sentence are lifted. */
function ScriptCase({ used }: { used: string[] }) {
  const G = 2.7
  const at = (i: number): [number, number] => {
    const c = i % 5
    const r = Math.floor(i / 5)
    return [c * G + r * G, -c * G + r * G]
  }
  return (
    <IsoStage width={640} height={160} unit={20} fit pad={8} label={`Ten scripts used by twelve Indian languages, the letter ka on each. In your sentence: ${used.join(', ')}.`}>
      <IsoBounds points={[[G, G + 1.4, 0], [0, 0, 1.2], [4 * G + 1.4, -4 * G, 1.2], [5 * G + 1.4, -3 * G + 1.4, 0]]} pad={14} />
      {SCRIPTS.map((sc, i) => {
        const [x, y] = at(i)
        const on = used.includes(sc.name)
        return <IsoBlock key={sc.name} x={x} y={y} w={1.4} d={1.4} h={0.5} tone={on ? 'blue' : 'sand'} active={on} label={String.fromCodePoint(sc.ka)} sublabel={sc.name} />
      })}
    </IsoStage>
  )
}

/** Parakeet v3's languages go in; the Indian languages have no way in. */
function GapLine({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <LineMachine
      stations={[
        { kind: 'cyl', label: '25 European', tone: 'violet', icon: Languages, level: 0.9, w: 1.4, h: 1.1 },
        { kind: 'model', label: 'Parakeet v3', tone: 'blue', layers: 4, on: true, w: 1.7, d: 1.7 },
        { kind: 'doc', label: 'text', tone: 'blue', on: true },
        { kind: 'cyl', label: '12 Indian', tone: 'orange', icon: Ban, level: 0.9, w: 1.4, h: 1.1, dim: true, badge: 'not covered', badgeTone: 'orange', at: [0.6, 3.2] },
      ]}
      legs={[{ tone: 'violet', packets: 2 }, { tone: 'blue', packets: 2 }]}
      step={3.2}
      playing={playing}
      stepKey={stepKey}
      height={68}
      label="Twenty-five European languages flow into Parakeet v3; twelve Indian languages sit outside, not covered."
    />
  )
}

/** The two Indian-language models side by side, with what each publishes about itself. */
function TwoModels({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const stations: Station[] = [
    { kind: 'cyl', label: '22 languages', tone: 'violet', icon: AudioLines, level: 0.9, w: 1.4, h: 1.1 },
    { kind: 'model', label: 'IndicConformer · 600M', tone: 'violet', layers: 4, on: true, w: 1.7, d: 1.7, badge: 'MIT · Hindi 8.78, best open', badgeTone: 'green' },
    { kind: 'model', label: 'Indic-Transcribe-core · 1.2B', tone: 'blue', layers: 5, on: true, w: 1.9, d: 1.9, badge: 'custom licence · labels Granary v2', badgeTone: 'blue', at: [7.4, -2.2] },
  ]
  return <LineMachine stations={stations} legs={[{ tone: 'violet', packets: 2 }, { from: 0, to: 2, tone: 'blue', packets: 2 }]} step={3.6} playing={playing} stepKey={stepKey} height={130} label="Twenty-two Indian languages feed IndicConformer, 600M, MIT licence, Hindi 8.78; and Indic-Transcribe-core, 1.2B, custom licence, used to label Granary v2." />
}

/** Streaming: audio arrives in chunks; the model is either told the language or works it out. */
function StreamLine({ lid, latency, wer, playing, stepKey }: { lid: 'given' | 'detected'; latency: 'low' | 'high'; wer?: number; playing: boolean; stepKey: unknown }) {
  return (
    <LineMachine
      stations={[
        { kind: 'cyl', label: 'live audio', tone: 'sand', icon: AudioLines, level: 0.6, w: 1.3, h: 1 },
        { kind: 'block', label: latency === 'low' ? '80 ms chunks' : '1.12 s chunks', tone: 'amber', icon: Timer, on: true },
        { kind: 'block', label: lid === 'given' ? 'told: Hindi' : 'detects language', tone: 'teal', icon: Languages, on: true },
        { kind: 'model', label: 'nemotron 0.6B', tone: 'blue', layers: 4, on: true, w: 1.7, d: 1.7 },
        { kind: 'doc', label: 'Hindi text', tone: 'blue', on: true, badge: wer === undefined ? 'WER ?' : `WER ${wer.toFixed(2)}`, badgeTone: 'blue' },
      ]}
      legs={[{ tone: 'blue', packets: latency === 'low' ? 4 : 1, shape: 'square' }, { tone: 'blue', packets: 2, shape: 'square' }, { tone: 'blue', packets: 2 }, { tone: 'blue', packets: 2 }]}
      step={2.9}
      playing={playing}
      stepKey={`${String(stepKey)}-${lid}-${latency}`}
      height={80}
      label={`Streaming: audio in ${latency === 'low' ? '80 millisecond' : '1.12 second'} chunks, ${lid === 'given' ? 'told it is Hindi' : 'detecting the language'}, into nemotron, out comes Hindi text.`}
    />
  )
}

/** A closed model: you send audio to a server and get text back; nothing inside can be checked. */
function ClosedLine({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <LineMachine
      stations={[
        { kind: 'cyl', label: 'your audio', tone: 'sand', icon: AudioLines, level: 0.6, w: 1.3, h: 1 },
        { kind: 'server', label: 'Sarvam API', tone: 'violet', on: true, badge: 'weights not public', badgeTone: 'red' },
        { kind: 'doc', label: 'text', tone: 'blue', on: true },
        { kind: 'block', label: 'leaderboard', tone: 'sand', icon: Scale, dim: true, badge: 'not listed', badgeTone: 'orange', at: [3.2 + 1.2, -3.2 + 3] },
      ]}
      legs={[{ tone: 'blue', packets: 2, shape: 'square' }, { tone: 'blue', packets: 2 }]}
      step={3.2}
      playing={playing}
      stepKey={stepKey}
      height={110}
      label="Your audio goes to Sarvam's API and text comes back. The weights are not public, and the models are not on the leaderboard."
    />
  )
}

/** The sfs-indic plan as a machine: start from Parakeet v3, add Indic pieces, train on AI4Bharat data, evaluate on held-out tests. */
function PlanLine({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <LineMachine
      stations={[
        { kind: 'model', label: 'Parakeet v3', tone: 'blue', layers: 4, w: 1.6, d: 1.6 },
        { kind: 'tray', label: '+ Indic pieces', tone: 'violet', tokens: ['न', 'म', 'স', 'த'], active: 0 },
        { kind: 'cyl', label: '≈19.3K h', tone: 'violet', icon: AudioLines, level: 0.85, w: 1.4, h: 1.1 },
        { kind: 'model', label: 'sfs-indic', tone: 'green', layers: 4, on: true, w: 1.7, d: 1.7 },
        { kind: 'block', label: 'Vistaar · FLEURS · Lahaja', tone: 'amber', icon: Lock, on: true, badge: 'never trained on', badgeTone: 'amber' },
      ]}
      legs={[{ tone: 'blue', packets: 2 }, { tone: 'violet', packets: 2 }, { tone: 'violet', packets: 2 }, { tone: 'green', packets: 2 }]}
      step={3.1}
      playing={playing}
      stepKey={stepKey}
      height={140}
      label="The sfs-indic plan: Parakeet v3, plus Indian-script pieces, trained on about 19.3 thousand hours from AI4Bharat, then evaluated on Vistaar, FLEURS and Lahaja, which it never trains on."
    />
  )
}
