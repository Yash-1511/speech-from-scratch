import { Activity, Archive, Cloud, Cpu, ListOrdered, Network, Users } from 'lucide-react'
import { useState } from 'react'
import { see } from '../practice/shared/see'
import { Cite, Controls, Segmented, Slider } from '../ui'
import type { Blueprint } from './types'

const USERS = [10, 1_000, 100_000, 10_000_000]
/** RTFx on Open ASR Leaderboard v1.18.2: seconds of audio per second of compute. The GPU it was measured on is not verified. */
const RTFX = { batch: 6322, streaming: 1353 }
/** RunPod A100 SXM 80GB, $ per hour. */
const PRICE = { community: 1.39, secure: 2.19 }
/** Illustrative: real serving keeps a GPU far from its benchmark speed (I/O, VAD, uneven traffic). */
const UTILISATION = 0.1
/** Sarvam's blog quotes "as low as ₹3 a minute" end-to-end. */
const RUPEES_PER_MIN = 3

const fmt = (v: number, digits = 0) => v.toLocaleString('en-US', { maximumFractionDigits: digits }).replace(/,/g, ' ')

function plan(users: number, minutes: number, mode: 'batch' | 'streaming', tier: 'community' | 'secure') {
  const audioHours = (users * minutes) / 60
  const perGpuHour = RTFX[mode] * UTILISATION
  const gpuHours = audioHours / perGpuHour
  return {
    audioHours,
    gpuHours,
    gpus: Math.max(1, Math.ceil(gpuHours / 24)),
    costDay: gpuHours * PRICE[tier],
    perAudioHour: PRICE[tier] / perGpuHour,
    apiDay: audioHours * 60 * RUPEES_PER_MIN,
  }
}

/** GPU counts drawn on the machine, at the default settings below. */
const DRAWN = USERS.map((u, i) => (i === 0 ? 0 : plan(u, 30, 'batch', 'community').gpus))

function Calculator({ stage }: { stage: number }) {
  const [minutes, setMinutes] = useState(30)
  const [mode, setMode] = useState<'batch' | 'streaming'>('batch')
  const [tier, setTier] = useState<'community' | 'secure'>('community')
  const p = plan(USERS[stage], minutes, mode, tier)
  return (
    <div className="bp-calc">
      <p className="label">Work it out for {fmt(USERS[stage])} users</p>
      <Controls>
        <Slider label="Audio per user per day" min={5} max={240} step={5} value={minutes} onChange={setMinutes} unit="min" hint="Illustrative. Set it to your product." />
        <Segmented label="Model" value={mode} onChange={setMode} options={[{ value: 'batch', label: 'Batch' }, { value: 'streaming', label: 'Streaming' }]} />
        <Segmented label="RunPod tier" value={tier} onChange={setTier} options={[{ value: 'community', label: 'Community' }, { value: 'secure', label: 'Secure' }]} />
      </Controls>
      <table className="bp-rows bp-calc-rows">
        <tbody>
          <tr>
            <th scope="row">Audio a day</th>
            <td className="tabular">
              {fmt(p.audioHours, 1)} hours <span className="sx-badge is-illustrative">illustrative</span>
            </td>
          </tr>
          <tr>
            <th scope="row">Model speed</th>
            <td>
              RTFx {fmt(RTFX[mode])} ({mode === 'batch' ? 'parakeet-tdt-0.6b-v3' : 'nemotron-3.5-asr-streaming-0.6b'}) <span className="sx-badge is-sourced">sourced</span> <Cite bare to={['leaderboard:L1']} />, at {UTILISATION * 100}% of
              benchmark speed <span className="sx-badge is-illustrative">illustrative</span>
            </td>
          </tr>
          <tr>
            <th scope="row">GPU time</th>
            <td className="tabular">
              {fmt(p.gpuHours, p.gpuHours < 10 ? 2 : 0)} A100-hours a day, about {fmt(p.gpus)} GPU{p.gpus === 1 ? '' : 's'} running all day <span className="sx-badge is-estimate">estimate</span>
            </td>
          </tr>
          <tr>
            <th scope="row">Self-hosted</th>
            <td className="tabular">
              ${fmt(p.costDay, p.costDay < 10 ? 2 : 0)} a day, ${p.perAudioHour.toFixed(4)} per audio hour at ${PRICE[tier]}/h <span className="sx-badge is-estimate">estimate</span> <Cite bare to={['compute:R1']} />
            </td>
          </tr>
          <tr>
            <th scope="row">Hosted API</th>
            <td className="tabular">
              ₹{fmt(p.apiDay)} a day at Sarvam’s “as low as ₹3 a minute” <span className="sx-badge is-estimate">estimate</span> <Cite bare to={['models:S1']} />
            </td>
          </tr>
        </tbody>
      </table>
      <p className="bp-note">GPU time leaves out engineers, storage, idle GPUs at night and failed jobs. The point is the shape: API cost grows with every minute, GPU cost grows in steps you control.</p>
    </div>
  )
}

export const productScale: Blueprint = {
  id: 'product-scale',
  title: 'A transcription product from 10 users to 10 million',
  teaser: 'Hosted API, one GPU, a pool, many regions: batch vs streaming, GPUs and cost per hour of audio at each size.',
  intro: (
    <p>
      A product that turns customers’ audio into text. At every size the question is the same: who runs the model, how many GPUs, and what an hour of audio costs. Only RunPod prices, leaderboard speeds and
      published API prices are sourced. Traffic and utilisation are illustrative, so set them to your own product.
    </p>
  ),
  stations: [
    { id: 'clients', label: 'Clients', from: 0, sub: ['10 users', '1k users', '100k users', '10M users'], h: [0.5, 0.8, 1.2, 1.8], tone: 'amber', icon: Users },
    { id: 'gateway', label: 'Gateway', from: 0, sub: ['your API', '+ auth, quotas', '+ WebSocket', '+ 3 regions'], h: [0.6, 0.8, 1, 1.4], tone: 'sand', icon: Network },
    { id: 'hosted', label: 'Hosted ASR', from: 0, until: 0, sub: 'someone’s API', h: [1], tone: 'violet', icon: Cloud },
    { id: 'queue', label: 'VAD + queue', from: 1, sub: ['', 'one queue', 'per priority', 'per region'], h: [1, 0.8, 1, 1.3], tone: 'teal', icon: ListOrdered },
    { id: 'workers', label: 'ASR GPUs', from: 1, sub: ['', 'batch', 'batch + streaming', 'autoscaled'], h: [1, 0.5, 0.6, 0.7], count: DRAWN, tone: 'blue', icon: Cpu },
    { id: 'cache', label: 'Result cache', from: 2, sub: ['', '', 'by audio hash', 'by audio hash'], h: [1, 1, 0.8, 1], tone: 'green', icon: Archive },
    { id: 'monitor', label: 'Monitoring', from: 3, sub: ['', '', '', 'WER on samples'], h: [1, 1, 1, 1], tone: 'orange', icon: Activity },
  ],
  stages: [
    {
      at: '10 users',
      title: 'Call a hosted API',
      why: <p>With a handful of users, running GPUs costs more in time than it saves in money. Send audio to a hosted speech API and spend your effort on the product.</p>,
      rows: [
        { dim: 'Serving', value: 'A hosted API. No GPUs of your own.' },
        { dim: 'Batch or live', value: 'Batch: upload a file, get text back. Live captions need a streaming API.' },
        { dim: 'Price example', value: 'Sarvam quotes “as low as ₹3 a minute” end-to-end for Saaras v4.', basis: 'sourced', src: ['models:S1'] },
        { dim: 'Risk', value: 'The provider decides when the model changes or stops. OpenAI’s whisper-1 and gpt-4o-*-transcribe shut down on 2027-02-26.', basis: 'sourced', src: ['models:O6'] },
        { dim: 'Privacy', value: 'Every clip leaves your servers. Some customers rule that out from day one.' },
      ],
      see: [see('case-studies/closed-models', 1, 'You can call it, not read it'), see('case-studies/closed-models', 10, 'APIs can disappear')],
    },
    {
      at: '1k users',
      title: 'One GPU and a queue',
      why: (
        <p>
          Once API bills add up, one rented GPU running an open model handles a lot of batch work. A queue smooths out busy hours, and voice activity detection removes silence before it costs GPU time or
          produces invented text.
        </p>
      ),
      rows: [
        { dim: 'Serving', value: 'Open weights on one rented GPU. Jobs wait in a queue.' },
        { dim: 'Model', value: 'An open model that knows your language, for example parakeet-tdt-0.6b-v3 for European languages or IndicConformer-600M for Indian ones.', basis: 'sourced', src: ['models:P1', 'models:A1'] },
        { dim: 'Front end', value: 'VAD cuts out silence before decoding.' },
        { dim: 'Batch or live', value: 'Batch. Streaming waits until users ask for it.' },
      ],
      see: [see('alignment/encoder-decoder', 5, 'Writing over silence'), see('case-studies/indic', 10, 'The Hindi leaderboard')],
    },
    {
      at: '100k users',
      title: 'A pool of GPUs, batch and streaming',
      why: (
        <p>
          Now traffic needs a pool of GPUs that grows and shrinks with demand. Live captions get their own streaming endpoint, which is slower per GPU because it cannot wait to fill big batches. Identical uploads
          are answered from a cache.
        </p>
      ),
      rows: [
        { dim: 'Serving', value: 'An autoscaled GPU pool behind a queue, plus a streaming endpoint over WebSocket.' },
        { dim: 'Streaming model', value: 'A cache-aware streaming FastConformer with an RNN-T decoder, such as nemotron-3.5-asr-streaming-0.6b. Larger chunks wait longer and make fewer errors.', basis: 'sourced', src: ['models:N1'] },
        { dim: 'Cache', value: 'The same file uploaded twice is transcribed once. How often that happens depends on the product.', basis: 'illustrative' },
      ],
      see: [see('alignment/transducer', 9, 'Text while you talk'), see('alignment/tdt', 10, 'This is what makes Parakeet fast')],
    },
    {
      at: '10M users',
      title: 'Many regions, your own model',
      why: (
        <p>
          At this size a 1% drop in error rate is worth a team. You run in several regions for latency and data rules, measure WER on a sample of real traffic, and fine-tune your own model on your own audio.
        </p>
      ),
      rows: [
        { dim: 'Serving', value: 'GPU pools in several regions, each with its own queue.' },
        { dim: 'Model', value: 'Your own fine-tuned model, measured on your own traffic, not only on leaderboards.' },
        { dim: 'Monitoring', value: 'A small share of audio is transcribed by people and scored, so drifts in WER show up.' },
      ],
      see: [see('case-studies/closed-models', 9, 'What you can infer'), see('text/wer', 12, 'Add up before you divide')],
    },
  ],
  Extra: ({ stage }) => <Calculator stage={stage} />,
}
