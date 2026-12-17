import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Slider } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow, Timeline } from '../_shared/case'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['grid', 'scribe', 'myth', 'predict', 'perclip', 'openai', 'check-averages', 'leaderboard', 'infer', 'deprecation', 'check-measure', 'recap'] as const
type Scene = (typeof SCENES)[number]

type Mark = 'yes' | 'part' | 'no'
const COLS = ['Weights', 'Architecture', 'Size', 'Training data', 'Compute', 'Shared leaderboard']
const GRID: { model: string; cells: [Mark, string][] }[] = [
  {
    model: 'Whisper large-v3',
    cells: [
      ['yes', 'Open weights, MIT on GitHub.'],
      ['yes', 'Encoder-decoder Transformer, described in the paper.'],
      ['yes', '1 550M parameters.'],
      ['part', '1M h weakly labelled + 4M h pseudo-labelled. The exact web sources are not listed.'],
      ['no', 'GPU type and GPU-hours not published.'],
      ['yes', 'English 8.24, Hindi 29.86 on leaderboard v1.18.2.'],
    ],
  },
  {
    model: 'Parakeet TDT 0.6B v3',
    cells: [
      ['yes', 'Open weights, CC BY 4.0.'],
      ['yes', 'FastConformer encoder with a TDT decoder.'],
      ['yes', '600M parameters.'],
      ['yes', '≈660k h Granary pseudo-labels + ≈10k h NeMo ASR Set 3.0, with the corpora named.'],
      ['part', '150 000 steps on 128 A100s, then 5 000 on 4. GPU-hours not published.'],
      ['yes', 'English 7.04 on leaderboard v1.18.2.'],
    ],
  },
  {
    model: 'ElevenLabs Scribe',
    cells: [
      ['no', 'API only.'],
      ['no', 'Not disclosed.'],
      ['no', 'Parameter count not disclosed.'],
      ['no', 'Sources, hours and language mix not disclosed.'],
      ['no', 'Not disclosed.'],
      ['yes', 'scribe_v2: English 5.93 (rank 22), Hindi 8.45.'],
    ],
  },
  {
    model: 'OpenAI gpt-4o-transcribe',
    cells: [
      ['no', 'API only.'],
      ['part', '"Built on GPT-4o". Nothing more specific.'],
      ['no', 'Not published.'],
      ['part', 'OpenAI mentions "audio-centric" pretraining data, distillation and reinforcement learning. No hours.'],
      ['no', 'Not published.'],
      ['yes', 'Its successor gpt-transcribe: English 6.80, Hindi 8.59.'],
    ],
  },
  {
    model: 'Sarvam Saaras v4',
    cells: [
      ['no', 'API only.'],
      ['part', 'Audio encoder, downsampling adapter, 3B state-space decoder. High level only.'],
      ['part', 'The decoder is 3B parameters. The total is not given.'],
      ['part', 'Saaras v3 was trained on 1M+ hours. Sources not given.'],
      ['no', 'Not published.'],
      ['no', 'Not on the Open ASR Leaderboard.'],
    ],
  },
]

const EN_BOARD = [
  { rank: 1, name: 'yoob/yoob-asr-pro-v1', wer: 4.47, open: false },
  { rank: 2, name: 'zoom/scribe_v2.1_pro', wer: 4.87, open: false },
  { rank: 3, name: 'SperoAI/odesa-1-pro', wer: 4.96, open: false },
  { rank: 4, name: 'CohereLabs/cohere-transcribe-2.0', wer: 4.97, open: true },
  { rank: 5, name: 'ishiki-labs/ishiki-asr-1.0', wer: 5.02, open: true },
  { rank: 6, name: 'eesi-ai/nur-v1', wer: 5.07, open: false },
  { rank: 7, name: 'OtterAI/speech-v3.1', wer: 5.21, open: false },
  { rank: 22, name: 'elevenlabs/scribe_v2', wer: 5.93, open: false },
  { rank: 31, name: 'nvidia/Nemotron-3.5-Transcribe-30B-A4B', wer: 6.13, open: true },
  { rank: 41, name: 'openai/gpt-transcribe', wer: 6.8, open: false },
  { rank: 51, name: 'nvidia/parakeet-tdt-0.6b-v3', wer: 7.04, open: true },
  { rank: 63, name: 'openai/whisper-large-v3', wer: 8.24, open: true },
]

const CLIPS = [
  { words: 20, errors: 1 },
  { words: 25, errors: 2 },
  { words: 30, errors: 1 },
  { words: 18, errors: 1 },
  { words: 22, errors: 2 },
]

export function ClosedModelsStage({ stepIndex }: StageProps) {
  const named: Scene = SCENES[stepIndex] ?? 'grid'
  // The myth sees the five clips, as the predict step does. A check shows the figure it asks about once it is answered.
  const scene = named === 'myth' ? 'predict' : named === 'check-averages' ? 'perclip' : named === 'check-measure' ? 'infer' : named
  const setReadouts = useReadouts()
  const [cell, setCell] = useState<[number, number]>([2, 1])
  const [shortWords, setShortWords] = useState(2)
  const [shortErrors, setShortErrors] = useState(1)
  const [who, setWho] = useState<'all' | 'open' | 'closed'>('all')

  const clips = scene === 'predict' ? CLIPS : [...CLIPS, { words: shortWords, errors: Math.min(shortErrors, shortWords) }]
  const perClip = clips.reduce((s, c) => s + c.errors / c.words, 0) / clips.length
  const corpus = clips.reduce((s, c) => s + c.errors, 0) / clips.reduce((s, c) => s + c.words, 0)

  useEffect(() => {
    if (scene === 'perclip' || scene === 'predict') setReadouts({ perclip: Math.round(perClip * 1000) / 10, corpus: Math.round(corpus * 1000) / 10 })
    else setReadouts({ perclip: '—', corpus: '—' })
  }, [scene, perClip, corpus, setReadouts])

  if (scene === 'grid' || scene === 'recap') {
    const [r, c] = cell
    return (
      <Scene>
        <div className="dm-table-wrap">
          <table className="dm-table cs-grid">
            <thead>
              <tr>
                <th>Model</th>
                {COLS.map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {GRID.map((row, i) => (
                <tr key={row.model}>
                  <td>{row.model}</td>
                  {row.cells.map(([m], j) => (
                    <td key={j} className={i === r && j === c ? 'cs-on' : undefined}>
                      <button type="button" aria-pressed={i === r && j === c} aria-label={`${row.model}, ${COLS[j]}: ${m === 'yes' ? 'public' : m === 'part' ? 'partly public' : 'not public'}`} onClick={() => setCell([i, j])}>
                        <span className={`dm-mark ${m === 'yes' ? 'is-yes' : m === 'part' ? 'is-check' : 'is-no'}`}>{m === 'yes' ? 'public' : m === 'part' ? 'partly' : 'no'}</span>
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="dm-card is-active" aria-live="polite">
          <span className="label">
            {GRID[r].model} · {COLS[c]}
          </span>
          {GRID[r].cells[c][1]}
        </p>
      </Scene>
    )
  }

  if (scene === 'scribe') {
    return (
      <Scene>
        <Timeline
          items={[
            { when: '2025-02-26', title: 'Scribe v1', text: '99 languages.' },
            { when: '2025-11-11', title: 'Scribe v2 Realtime', text: 'About 150 ms latency, 90+ languages, "93.5% accuracy" across 30 languages.' },
            { when: '2026-01-09', title: 'Scribe v2', text: 'Batch model. 5.93 English WER on leaderboard v1.18.2.' },
            { when: '2026-11-10', title: 'Scribe v3, v3 Live', text: 'FLEURS, 102 languages: average WER 16.94 → 12.38, per ElevenLabs.' },
          ]}
        />
        <p className="dm-card is-bad">
          <span className="label">Not disclosed</span>
          Architecture, parameter count, training data and training compute.
        </p>
        <Source><Cite bare to={['models:E1', 'models:E2', 'models:E3', 'models:E4']} /></Source>
      </Scene>
    )
  }

  if (scene === 'perclip' || scene === 'predict') {
    const withShort = scene === 'perclip'
    return (
      <Scene>
        {withShort && (
          <Controls>
            <Slider label="Words in the short clip" min={1} max={20} value={shortWords} onChange={v => setShortWords(v)} />
            <Slider label="Errors in the short clip" min={0} max={shortWords} value={Math.min(shortErrors, shortWords)} onChange={setShortErrors} />
          </Controls>
        )}
        <div className="dm-table-wrap">
          <table className="dm-table">
            <thead>
              <tr>
                <th>Clip</th>
                <th>Words</th>
                <th>Errors</th>
                <th>Clip WER</th>
              </tr>
            </thead>
            <tbody>
              {clips.map((c, i) => (
                <tr key={i} className={withShort && i === clips.length - 1 ? 'is-active' : undefined}>
                  <td>{withShort && i === clips.length - 1 ? 'short clip' : `clip ${i + 1}`}</td>
                  <td className="num">{c.words}</td>
                  <td className="num">{c.errors}</td>
                  <td className="num">{((c.errors / c.words) * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Figure label={`Two ways to average the same ${clips.length === 6 ? 'six' : 'five'} clips`}>
          <Bars
            max={Math.max(perClip, corpus, 0.1) * 1.1}
            labelWidth={220}
            format={v => `${(v * 100).toFixed(1)}%`}
            items={[
              { label: 'Per-clip average', note: `mean of the ${clips.length === 6 ? 'six' : 'five'} clip WERs`, value: perClip, tone: 'accent' },
              { label: 'Corpus WER', note: 'all errors ÷ all words', value: corpus, tone: 'data' },
            ]}
            label="Per-clip average WER against corpus WER."
          />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'openai') {
    return (
      <Scene>
        <StatRow>
          <Stat value="$2.50" label="per 1M audio input tokens, gpt-4o-transcribe" />
          <Stat value="$10" label="per 1M text output tokens" />
          <Stat value="$1.25 · $5" label="the same two prices for gpt-4o-mini-transcribe" tone="data" />
        </StatRow>
        <ul className="dm-cards">
          <li className="dm-card is-good">
            <span className="label">What OpenAI said</span>
            <p>Built on GPT-4o and GPT-4o-mini. Uses "audio-centric" pretraining data, distillation, and heavy reinforcement learning.</p>
          </li>
          <li className="dm-card is-bad">
            <span className="label">What it did not say</span>
            <p>Architecture beyond "built on GPT-4o". Parameter count. Hours of training data. Compute.</p>
          </li>
          <li className="dm-card">
            <span className="label">A claim you cannot check</span>
            <p>The December 2025 mini model has about 90% fewer hallucinations than Whisper v2, according to OpenAI.</p>
          </li>
        </ul>
        <Source><Cite bare to={['models:O1', 'models:O2']} /></Source>
      </Scene>
    )
  }

  if (scene === 'leaderboard') {
    const rows = EN_BOARD.filter(r => who === 'all' || (who === 'open' ? r.open : !r.open))
    return (
      <Scene>
        <Controls>
          <Segmented label="Show" value={who} onChange={setWho} options={[{ value: 'all', label: 'All' }, { value: 'open', label: 'Open weights' }, { value: 'closed', label: 'API only' }]} />
        </Controls>
        <Figure label="Open ASR Leaderboard v1.18.2 · English average WER · rank out of 79" caption="Grey: API only. Violet: open weights. The top three are closed, the best open model is fourth.">
          <div className="cs-compact">
            <Bars max={9} labelWidth={310} format={v => v.toFixed(2)} items={rows.map(r => ({ key: r.name, label: `${r.rank}. ${r.name}`, value: r.wer, tone: r.open ? 'data' : 'mute' }))} label="English WER of open and closed models on the leaderboard." />
          </div>
        </Figure>
      </Scene>
    )
  }

  if (scene === 'infer') {
    const bands = [
      ['≤5%', 'Kannada, Malayalam'],
      ['5 to 10%', 'Hindi, Bengali, Gujarati, Marathi, Tamil, Telugu, Odia'],
      ['10 to 20%', 'Punjabi, Assamese'],
      ['25 to 50%', 'Urdu, Sindhi'],
    ]
    return (
      <Scene>
        <Figure label="ElevenLabs' own accuracy bands for Indian languages" caption="This is what a closed vendor tells you: a band, measured on test sets it chose. Useful for planning, impossible to check.">
          <div className="dm-table-wrap">
            <table className="dm-table">
              <thead>
                <tr>
                  <th>Error band</th>
                  <th>Languages</th>
                </tr>
              </thead>
              <tbody>
                {bands.map(b => (
                  <tr key={b[0]}>
                    <td className="num">{b[0]}</td>
                    <td>{b[1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Figure>
        <div className="dm-split">
          <div className="dm-card is-good">
            <span className="label">You can measure</span>
            <p>Accuracy on your own audio, speed, price per minute, which languages it accepts.</p>
          </div>
          <div className="dm-card is-bad">
            <span className="label">You cannot measure</span>
            <p>What it was trained on, how big it is, or whether your test set was in its training data.</p>
          </div>
        </div>
        <Source><Cite bare to={['models:E5']} /></Source>
      </Scene>
    )
  }

  if (scene === 'deprecation') {
    return (
      <Scene>
        <Timeline
          items={[
            { when: '2025-03-20', title: 'gpt-4o-transcribe', text: 'Released with gpt-4o-mini-transcribe.' },
            { when: '2026-07-28', title: 'gpt-transcribe', text: 'New batch and realtime models.' },
            { when: '2027-02-26', title: 'Shutdown', text: 'whisper-1 and every gpt-4o-*-transcribe model stop working in the API.' },
          ]}
          active={2}
        />
        <div className="dm-split">
          <div className="dm-card is-good">
            <span className="label">Open weights</span>
            <p>The downloadable Whisper models are unaffected. A file on your disk keeps working.</p>
          </div>
          <div className="dm-card">
            <span className="label">Anthropic</span>
            <p>Has published no speech-to-text model. Claude's API accepts no audio input.</p>
          </div>
        </div>
        <Source><Cite bare to={['models:O6', 'models:O7', 'models:AN1', 'models:AN2']} /></Source>
      </Scene>
    )
  }

  return null
}
