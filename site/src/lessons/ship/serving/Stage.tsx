import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Slider, Verdicts, usePlayhead, useReducedMotion } from '../../../ui'
import { RecapCards, ServeMachine } from '../_shared/machines'
import { Bars, Scene, Source, fmt } from '../../data/_shared/charts'
import { Timeline } from '../_shared/Timeline'
import { EXAMPLE, exampleSteps, measured, offlineSteps } from '../streaming/model'
import { GPUS, MODELS, type GpuId, type ModelId, type Tier, costPerAudioHour } from './costs'
import { MEASURED } from './measured'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'api', 'compare', 'rtf', 'predict', 'cost', 'check-api', 'demo', 'recap'] as const
type SceneId = (typeof SCENES)[number]

const STREAM = { chunk: 320, lookahead: 160, left: 1280 }
const money = (v: number) => (v >= 0.1 ? `$${v.toFixed(2)}` : v >= 0.001 ? `$${v.toFixed(4)}` : `$${Number(v.toPrecision(2))}`)

function Log({ lines, label }: { lines: { dir: 'out' | 'in'; text: string }[]; label: string }) {
  return (
    <pre className="sh-log" aria-label={label}>
      {lines.map((l, i) => (
        <span key={i} className={l.dir === 'out' ? 'is-out' : 'is-in'}>
          <span className="dir">{l.dir === 'out' ? 'client →' : '← server'}</span>
          {l.text}
          {'\n'}
        </span>
      ))}
    </pre>
  )
}

/** The WebSocket conversation for the example word, rebuilt from the real streaming steps. */
function streamLog(upTo: number) {
  const lines: { dir: 'out' | 'in'; text: string }[] = [{ dir: 'in', text: '{"type": "ready", "chunk_ms": 320, "lookahead_ms": 160}' }]
  let sent = 0
  for (const [at, upToS, text] of exampleSteps(STREAM)) {
    if (at > upTo) break
    const pieces = Math.round(at / 0.02) - sent
    if (pieces > 0) lines.push({ dir: 'out', text: `${pieces} × 640 bytes of audio (20 ms each)` })
    sent += Math.max(0, pieces)
    lines.push({ dir: 'in', text: `{"type": "partial", "new_text": "${text}", "decoded_seconds": ${upToS.toFixed(2)}}` })
  }
  if (upTo >= EXAMPLE.seconds) {
    lines.push({ dir: 'out', text: '"end"' })
    lines.push({ dir: 'in', text: `{"type": "final", "text": "${EXAMPLE.text}"}` })
  }
  return lines
}

export function ServingStage({ stepIndex, playing }: StageProps) {
  const named: SceneId = SCENES[stepIndex] ?? 'problem'
  // A check shows the figure it asks about once it is answered.
  const scene = named === 'check-api' ? 'compare' : named
  const [arrival, setArrival] = useState<'file' | 'live'>('file')
  const setReadouts = useReadouts()
  const reduced = useReducedMotion()
  const [mode, setMode] = useState<'batch' | 'stream'>('stream')
  const [gpu, setGpu] = useState<GpuId>('4090')
  const [tier, setTier] = useState<Tier>('community')
  const [model, setModel] = useState<ModelId>('parakeet')
  const [util, setUtil] = useState(50)

  const g = GPUS.find(x => x.id === gpu)!
  const m = MODELS.find(x => x.id === model)!
  const cost = costPerAudioHour(g[tier], m.rtfx, util / 100)

  useEffect(() => {
    if (scene === 'cost') setReadouts({ rtfx: fmt(m.rtfx), price: `$${g[tier].toFixed(2)}/h`, cost: `${money(cost)} (estimate)` })
    else if (scene === 'predict') setReadouts({ rtfx: fmt(MODELS[0].rtfx), price: `$${GPUS[0].community.toFixed(2)}/h`, cost: '—' })
    else if (scene === 'rtf' || (scene === 'api' && arrival === 'file')) setReadouts({ rtfx: fmt(MEASURED.toneRtfx), price: '—', cost: '—' })
    else setReadouts({ rtfx: '—', price: '—', cost: '—' })
  }, [scene, arrival, m.rtfx, g, tier, cost, setReadouts])

  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const now = reduced ? EXAMPLE.seconds + 0.3 : t * (EXAMPLE.seconds + 0.3)

  if (scene === 'problem') {
    return (
      <Scene>
        <Figure label="A trained model, and the people who want to use it" caption="The model is a file and some Python on one computer. An app on a phone cannot call a Python function on your laptop.">
          <ServeMachine mode="none" client="phone" values={{ api: '?', model: 'best.pt' }} apiTone="sand" playing={playing} stepKey={stepIndex} height={200} label="A phone app on one side, the model on the other, and nothing joining them yet." />
        </Figure>
        <Verdicts
          items={[
            { label: 'Needed', text: 'a program that listens on the network, takes audio in and sends text back' },
            { label: 'Called', text: 'a server, and the requests it accepts are its API' },
          ]}
        />
      </Scene>
    )
  }

  const arrivalSwitch = (
    <Controls>
      <Segmented label="The audio arrives" value={arrival} onChange={setArrival} options={[{ value: 'file', label: 'As a finished file' }, { value: 'live', label: 'Live, from the mic' }]} />
    </Controls>
  )

  if (scene === 'api' && arrival === 'file') {
    const body = `{
  "text": "badcebad", "audio_seconds": ${MEASURED.meanAudioSeconds},
  "timings": {"transcribe_ms": ${MEASURED.meanTranscribeMs}, "total_ms": ${MEASURED.meanTotalMs}},
  "real_time_factor": ${(MEASURED.meanTranscribeMs / 1000 / MEASURED.meanAudioSeconds).toFixed(4)}
}`
    return (
      <Scene>
        {arrivalSwitch}
        <Figure label="Batch · POST /transcribe" caption="One request carries the whole file. One response carries the whole text.">
          <ServeMachine mode="batch" values={{ client: 'clip.wav', api: 'FastAPI', model: 'JSON: text + timings' }} playing={playing} stepKey={stepIndex} height={170} label="A file goes by HTTP POST to the server, through the model, and comes back as JSON." />
        </Figure>
        <Figure label={`The answer · average of ${MEASURED.clips} tone clips, measured in-process`}>
          <pre className="sh-log">{body}</pre>
        </Figure>
      </Scene>
    )
  }

  if (scene === 'api') {
    return (
      <Scene>
        {arrivalSwitch}
        <Figure label="Streaming · WebSocket /stream" caption="One connection stays open. Audio flows in, text flows back, both at once.">
          <ServeMachine mode="stream" values={{ client: 'mic · 20 ms pieces', api: 'one per stream', model: 'partial, final' }} playing={playing} stepKey={stepIndex} height={170} label="Microphone audio goes over a WebSocket to the server and model, and text comes back as each chunk is decoded." />
        </Figure>
        <Figure label={`The conversation for “${EXAMPLE.text}” · ${now.toFixed(2)} s of audio sent`}>
          <Log lines={streamLog(now)} label="Messages between the client and the server, in order." />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'compare') {
    const steps = mode === 'batch' ? offlineSteps(measured(STREAM).computeMsPerStep) : exampleSteps(STREAM)
    const first = steps.find(s => s[2])!
    return (
      <Scene>
        <Controls>
          <Segmented label="API" value={mode} onChange={setMode} options={[{ value: 'batch', label: 'Batch: POST a file' }, { value: 'stream', label: 'Streaming: WebSocket' }]} />
        </Controls>
        <Figure label={mode === 'batch' ? 'Batch · the text comes back after the recording is uploaded' : 'Streaming · chunk 320 ms, lookahead 160 ms'}>
          <Timeline seconds={EXAMPLE.seconds} letters={EXAMPLE.letters} steps={steps} now={now} chunkMs={mode === 'stream' ? STREAM.chunk : undefined} label={`When the text appears with the ${mode} API.`} />
        </Figure>
        <Verdicts
          items={[
            { label: 'First text', text: `${first[0].toFixed(2)} s after the speaker starts` },
            { label: 'Messages back', text: mode === 'batch' ? '1' : String(steps.length + 2) },
            { label: 'Good for', text: mode === 'batch' ? 'recordings, subtitles, search: anything already finished' : 'live captions, voice assistants, dictation' },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'rtf') {
    return (
      <Scene>
        <Figure label="RTFx · seconds of audio transcribed per second of compute (log scale)" caption="Ours were measured on a laptop CPU. The leaderboard models were measured on a GPU the leaderboard does not name.">
          <Bars
            scale="log"
            min={10}
            max={10000}
            items={[
              { label: 'tone model, /transcribe', note: 'ours, laptop CPU', value: MEASURED.toneRtfx, tone: 'accent' },
              { label: 'sfs tiny, model only', note: 'ours, laptop CPU', value: MEASURED.tinyRtfx, tone: 'accent' },
              ...MODELS.map(x => ({ label: x.label, note: 'Open ASR Leaderboard', value: x.rtfx, tone: 'data' as const })),
            ]}
            format={v => fmt(v)}
            labelWidth={230}
            label="RTFx on a log scale for our two models on a laptop and three leaderboard models."
          />
        </Figure>
        <Source><Cite bare to={['leaderboard:L1']} /> (RTFx column, v1.18.2); our two models measured by the course on a laptop</Source>
      </Scene>
    )
  }

  if (scene === 'predict') {
    return (
      <Scene>
        <Figure label="What goes into the cost of one hour of audio">
          <ServeMachine mode="batch" values={{ api: `${GPUS[0].label} · $${GPUS[0].community.toFixed(2)}/h`, model: `RTFx ${fmt(MODELS[0].rtfx)}` }} playing={playing} stepKey={stepIndex} height={160} label={`${MODELS[0].label} served from an ${GPUS[0].label}. What does one hour of audio cost?`} />
          <Verdicts
            items={[
              { label: 'GPU', text: `${GPUS[0].label}, RunPod Community: $${GPUS[0].community.toFixed(2)} per hour` },
              { label: 'Model', text: `${MODELS[0].label}: RTFx ${fmt(MODELS[0].rtfx)}` },
              { label: 'Busy time', text: '50% (an assumption)' },
              { label: 'One hour of audio', text: '?' },
            ]}
          />
        </Figure>
        <Source>prices: <Cite bare to={['compute:R1']} /> · RTFx: <Cite bare to={['leaderboard:L1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'cost') {
    return (
      <Scene>
        <Controls>
          <Segmented label="GPU" value={gpu} onChange={setGpu} options={GPUS.map(x => ({ value: x.id, label: x.label }))} />
          <Segmented label="RunPod tier" value={tier} onChange={setTier} options={[{ value: 'community', label: 'Community' }, { value: 'secure', label: 'Secure' }]} />
          <Segmented label="Model" value={model} onChange={setModel} options={MODELS.map(x => ({ value: x.id, label: x.label.split('-')[0] }))} />
          <Slider label="Busy time (assumption)" min={10} max={100} step={5} value={util} onChange={setUtil} unit="%" />
        </Controls>
        <ServeMachine mode="batch" values={{ api: `${g.label} · $${g[tier].toFixed(2)}/h`, model: `RTFx ${fmt(m.rtfx)}` }} playing={playing} stepKey={stepIndex} height={140} label={`${m.label} on a ${g.label} at $${g[tier].toFixed(2)} an hour: about ${money(cost)} per hour of audio (estimate).`} />
        <Figure label={`Estimate · ${m.label} on ${g.label} (${tier})`} caption="cost per audio hour = price per GPU-hour ÷ (RTFx × busy time). An estimate: the RTFx was measured on a different, unnamed GPU.">
          <Bars
            items={[
              { label: 'One hour of audio', value: cost, tone: 'accent', text: `${money(cost)} (estimate)` },
              { label: '1 000 hours of audio', value: cost * 1000, tone: 'data', text: `${money(cost * 1000)} (estimate)` },
            ]}
            scale="log"
            min={1e-5}
            max={1e4}
            labelWidth={160}
            label={`Estimated cost: ${money(cost)} per hour of audio.`}
          />
        </Figure>
        <Source>prices: <Cite bare to={['compute:R1']} /> · RTFx: <Cite bare to={['leaderboard:L1']} /></Source>
      </Scene>
    )
  }

  if (scene === 'demo') {
    return (
      <Scene>
        <Figure label="demo/index.html · what the page does every 20 ms" caption="Browsers record at 44.1 or 48 kHz. The page shrinks that to the 16 kHz the model expects before it sends anything.">
          <ServeMachine mode="stream" values={{ client: '48 000 / s → 16 000 / s', api: '640 bytes every 20 ms' }} playing={playing} stepKey={stepIndex} height={170} label="The browser records at 48 kHz, averages every 3 samples into 1, packs 320 16-bit samples, and sends 640 bytes over the WebSocket every 20 ms." />
        </Figure>
        <Verdicts
          items={[
            { label: 'Per message', text: '320 samples × 2 bytes = 640 bytes' },
            { label: 'Per second', text: '50 messages, 32 000 bytes' },
            { label: 'Shows', text: 'grey partial text, dark final text, the delay and compute per chunk' },
          ]}
        />
      </Scene>
    )
  }

  const at = reduced ? 4 : Math.floor(t * RECAP.length)
  return (
    <Scene>
      <Figure label="From sound to a service" caption="Every station of the course, now behind one URL.">
        <ServeMachine mode="stream" client="phone" values={{ client: 'your hello', api: 'API + demo', model: 'text back' }} playing={playing} stepKey={stepIndex} height={180} label="Your hello goes from the phone to the API, through the model, and comes back as text." />
      </Figure>
      <RecapCards items={RECAP} active={at} />
    </Scene>
  )
}

const RECAP = [
  { label: 'Sound', text: 'Module 1: a wave, sampled 16 000 times a second.' },
  { label: 'Features', text: 'Module 1: 100 log-mel frames a second.' },
  { label: 'Encoder', text: 'Module 5: frames to meaning.' },
  { label: 'Decoder', text: 'Module 4: meaning to text, with CTC or TDT.' },
  { label: 'Serve', text: 'Module 10: stream it, shrink it, serve it.' },
]
