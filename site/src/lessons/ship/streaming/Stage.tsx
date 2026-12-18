import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Legend, LinePlot, Segmented, Slider, Verdicts, usePlayhead } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow } from '../../data/_shared/charts'
import { RecapCards, StreamMachine, type StreamMachineProps } from '../_shared/machines'
import { Timeline, type StepOut } from '../_shared/Timeline'
import { MEASURED } from './measured'
import { CHUNKS, EXAMPLE, LEFTS, LOOKAHEADS, type Setting, exampleSteps, exampleText, framesPerSecond, latency, measured, offlineSteps } from './model'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'chunks', 'predict', 'left', 'lookahead', 'check-past', 'delay', 'try', 'cost', 'case', 'check-trade', 'recap'] as const
type SceneId = (typeof SCENES)[number]

const pct = (r: number) => `${(r * 100).toFixed(1)}%`
const ms = (v: number) => `${Math.round(v)} ms`

/** The setting each guided step shows. The try step and the cost step use the learner's own. */
const GUIDED: Partial<Record<SceneId, Setting>> = {
  chunks: { chunk: 160, lookahead: 0, left: 0 },
  predict: { chunk: 160, lookahead: 0, left: 0 },
  left: { chunk: 160, lookahead: 0, left: 1280 },
  lookahead: { chunk: 160, lookahead: 160, left: 1280 },
  delay: { chunk: 320, lookahead: 160, left: 1280 },
}

function Legends() {
  return (
    <ul className="sh-legend" aria-hidden="true">
      <li><span className="sh-swatch is-left" /> left context</li>
      <li><span className="sh-swatch is-chunk" /> chunk being decoded</li>
      <li><span className="sh-swatch is-ahead" /> lookahead</li>
      <li><span className="sh-swatch is-delay" /> delay before the text appears</li>
    </ul>
  )
}

function Result({ s }: { s: Setting }) {
  const text = exampleText(s)
  const m = measured(s)
  return (
    <StatRow>
      <Stat value={<span>{text || '∅'}</span>} label={`written · the truth is “${EXAMPLE.text}”`} tone={text === EXAMPLE.text ? 'data' : 'accent'} />
      <Stat value={pct(m.cer)} label={`character error rate on ${MEASURED.utterances} test clips`} />
      <Stat value={`${m.sameAsOffline} / ${MEASURED.utterances}`} label="clips identical to the offline model" />
    </StatRow>
  )
}

export function StreamingStage({ stepIndex, playing }: StageProps) {
  const named: SceneId = SCENES[stepIndex] ?? 'problem'
  // The myth sees the offline recogniser that makes it believable. A check shows the figure it asks about once it is answered.
  const scene = named === 'myth' ? 'problem' : named === 'check-past' ? 'left' : named === 'check-trade' ? 'case' : named
  const [view, setView] = useState<'offline' | 'chunks'>('chunks')
  const offline = scene === 'problem' || (scene === 'chunks' && view === 'offline')
  const setReadouts = useReadouts()
  const [chunkI, setChunkI] = useState(1)
  const [lookI, setLookI] = useState(1)
  const [left, setLeft] = useState<number>(1280)
  const own: Setting = { chunk: CHUNKS[chunkI], lookahead: LOOKAHEADS[lookI], left }
  const s = GUIDED[scene] ?? own

  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const now = t * (EXAMPLE.seconds + 0.3)

  const progress = Math.min(1, now / EXAMPLE.seconds)
  const live = (steps: readonly StepOut[]) => steps.filter(st => st[0] <= now).map(st => st[2]).join('')
  const machine = (props: Omit<StreamMachineProps, 'playing' | 'stepKey' | 'progress'>) => <StreamMachine progress={progress} playing={playing} stepKey={stepIndex} {...props} />

  const offlineDelay = ms(EXAMPLE.seconds * 1000 + measured(own).computeMsPerStep)
  const streamDelay = ms(latency(s, measured(s).computeMsPerStep).average)
  useEffect(() => {
    if (offline) setReadouts({ chunk: '—', lookahead: '—', left: '—', delay: offlineDelay })
    else if (scene === 'case' || scene === 'recap') setReadouts({ chunk: '—', lookahead: '—', left: '—', delay: '—' })
    else setReadouts({ chunk: s.chunk, lookahead: s.lookahead, left: s.left, delay: streamDelay })
  }, [scene, offline, s.chunk, s.lookahead, s.left, offlineDelay, streamDelay, setReadouts])

  const viewSwitch = scene === 'chunks' && (
    <Controls>
      <Segmented label="Recogniser" value={view} onChange={setView} options={[{ value: 'offline', label: 'Offline' }, { value: 'chunks', label: '160 ms chunks' }]} />
    </Controls>
  )

  if (offline) {
    const compute = measured(own).computeMsPerStep
    return (
      <Scene>
        {viewSwitch}
        {machine({ written: live(offlineSteps(compute)), height: 160, label: 'An offline recogniser: the tone word fills the strip letter by letter, and the encoder runs once, after the recording ends. Only then do the letters appear.' })}
        <Figure label="An offline recogniser · the tone word “badcebad”" caption="Each box is one tone, one letter. The blue line is now. Nothing is written until the last tone has arrived.">
          <Timeline seconds={EXAMPLE.seconds} letters={EXAMPLE.letters} steps={offlineSteps(compute)} now={now} label="Audio arrives letter by letter over 1.3 seconds. The offline model writes all eight letters at once, after the audio ends." />
        </Figure>
        <Verdicts
          items={[
            { label: 'First letter spoken', text: `${EXAMPLE.letters[0].end.toFixed(2)} s` },
            { label: 'First letter written', text: `${EXAMPLE.seconds.toFixed(2)} s, after the speaker stops` },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'chunks' || scene === 'predict' || scene === 'left' || scene === 'lookahead' || scene === 'delay') {
    const steps = exampleSteps(s)
    const captions: Record<string, string> = {
      chunks: 'Every 160 ms the model reads the newest chunk on its own. A tone cut in half by a chunk edge looks like nothing it knows.',
      predict: 'The same chunks, each read on its own. What if every window also started 1.28 s back?',
      left: 'Now each window starts 1.28 s back. The model hears the end of a chunk together with what came before it.',
      lookahead: 'Each chunk now waits for 160 ms of the future. Letters at the right edge of a chunk get their ending.',
      delay: 'Text for a chunk appears once its lookahead has arrived. Every blue delay line has the same length: lookahead plus compute.',
    }
    return (
      <Scene>
        {viewSwitch}
        <Figure label={`Chunk ${s.chunk} ms · left context ${s.left} ms · lookahead ${s.lookahead} ms`} caption={captions[scene]}>
          <Timeline seconds={EXAMPLE.seconds} letters={EXAMPLE.letters} steps={steps} now={now} chunkMs={s.chunk} window={{ leftMs: s.left, chunkMs: s.chunk, lookaheadMs: s.lookahead }} label={`Streaming the tone word with ${s.chunk} millisecond chunks. The model wrote ${exampleText(s) || 'nothing'}.`} />
          <Legends />
        </Figure>
        {scene === 'delay' ? <DelayVerdicts s={s} /> : <Result s={s} />}
      </Scene>
    )
  }

  if (scene === 'try') {
    const m = measured(own)
    const lat = latency(own, m.computeMsPerStep)
    return (
      <Scene>
        <Controls>
          <Slider label="Chunk" min={0} max={CHUNKS.length - 1} value={chunkI} onChange={setChunkI} format={i => `${CHUNKS[i]} ms`} />
          <Slider label="Lookahead" min={0} max={LOOKAHEADS.length - 1} value={lookI} onChange={setLookI} format={i => `${LOOKAHEADS[i]} ms`} />
          <Segmented label="Left context" value={String(left)} onChange={v => setLeft(Number(v))} options={LEFTS.map(l => ({ value: String(l), label: `${l} ms` }))} />
        </Controls>
        <Verdicts
          items={[
            { label: `Wrote “${exampleText(own) || '∅'}”`, text: `average delay ${ms(lat.average)} (worst ${ms(lat.worst)})` },
            { label: 'Errors', text: `${pct(m.cer)} of characters on ${MEASURED.utterances} clips · ${m.sameAsOffline} of ${MEASURED.utterances} clips the same as offline` },
          ]}
        />
        <TradeoffPlot s={own} />
      </Scene>
    )
  }

  if (scene === 'cost') {
    const recompute = framesPerSecond(own, false)
    const cache = framesPerSecond(own, true)
    return (
      <Scene>
        <Figure label={`Work per second of audio · chunk ${own.chunk} ms, left ${own.left} ms, lookahead ${own.lookahead} ms`} caption="Frames the encoder reads for each second of audio. Offline reads each frame once: 100 a second. Change the setting in the previous step.">
          <Bars
            items={[
              { label: 'Offline', note: 'whole clip at once', value: 100, tone: 'mute' },
              { label: 'Recompute', note: 'what sfs.streaming does', value: recompute, tone: 'accent' },
              { label: 'Cache', note: 'needs a model trained to stream', value: cache, tone: 'data' },
            ]}
            format={v => `${Math.round(v)} frames`}
            labelWidth={170}
            label={`Frames per second of audio: offline 100, recompute ${Math.round(recompute)}, cache ${Math.round(cache)}.`}
          />
        </Figure>
        <Verdicts
          items={[
            { label: 'Recompute', text: `${(recompute / 100).toFixed(1)} times the offline work. Works with any model. Exact once the window covers the clip.` },
            { label: 'Cache', text: `${(cache / 100).toFixed(1)} times the offline work. Only right if the model never looks further ahead than its lookahead.` },
          ]}
        />
        <p className="kit-hint">
          Measured on our tiny tone model ({MEASURED.machine}): {measured(own).computeMsPerAudioSecond} ms of compute per second of audio with this setting. A model this small spends most of each step on fixed overhead, so smaller chunks cost more mainly because there are more steps.
        </p>
      </Scene>
    )
  }

  if (scene === 'case') {
    return (
      <Scene>
        <Figure label="nemotron-3.5-asr-streaming-0.6b · FLEURS Hindi WER, language given" caption="A real streaming model shows the same trade. Longer chunks wait longer and make fewer errors.">
          <Bars
            items={[
              { label: '80 ms chunks', value: 8.13, tone: 'accent' },
              { label: '1.12 s chunks', value: 6.81, tone: 'data' },
            ]}
            format={v => v.toFixed(2)}
            max={10}
            labelWidth={140}
            label="Hindi word error rate: 8.13 with 80 millisecond chunks, 6.81 with 1.12 second chunks."
          />
        </Figure>
        <Verdicts
          items={[
            { label: 'Encoder', text: 'Cache-aware streaming FastConformer, 24 layers' },
            { label: 'Decoder', text: 'RNN-T' },
            { label: 'Size', text: '600M parameters' },
          ]}
        />
        <Source><Cite bare to={['models:N1']} /></Source>
      </Scene>
    )
  }

  const at = Math.min(RECAP.length - 1, Math.floor(progress * RECAP.length))
  return (
    <Scene>
      <Figure label="Streaming recognition" caption="The same model as offline. Only the way audio is fed in changes.">
        {machine({ written: live(exampleSteps(s)), setting: s, height: 170, label: 'Streaming recognition: audio arrives live, each chunk waits for its lookahead, the encoder reads the window, and each chunk’s text appears a fixed delay later.' })}
      </Figure>
      <RecapCards items={RECAP} active={at} />
    </Scene>
  )
}

const RECAP = [
  { label: 'Audio', text: 'Sound reaches the server a few milliseconds at a time.' },
  { label: 'Chunk', text: 'Wait for one chunk plus its lookahead.' },
  { label: 'Window', text: 'Run the encoder over left + chunk + ahead. Keep only the chunk.' },
  { label: 'Decode', text: 'CTC merges across chunk edges. A transducer resumes its walk.' },
  { label: 'Text', text: 'Each chunk’s text appears one lookahead after its audio.' },
]

function DelayVerdicts({ s }: { s: Setting }) {
  const compute = measured(s).computeMsPerStep
  const lat = latency(s, compute)
  return (
    <>
      <Verdicts
        items={[
          { label: 'Best case', text: `${ms(s.lookahead + compute)}: a sound at the very end of a chunk` },
          { label: 'Average', text: `${ms(lat.average)}: half a chunk + lookahead + compute` },
          { label: 'Worst case', text: `${ms(lat.worst)}: a sound at the very start of a chunk` },
        ]}
      />
    </>
  )
}

const TONES = ['ink', 'accent', 'data', 'mute'] as const

function TradeoffPlot({ s }: { s: Setting }) {
  const series = LOOKAHEADS.map((look, i) => ({
    id: `look-${look}`,
    tone: TONES[i],
    endDot: true,
    points: CHUNKS.map(chunk => {
      const set = { chunk, lookahead: look, left: s.left }
      return [latency(set, measured(set).computeMsPerStep).average, measured(set).cer * 100] as [number, number]
    }),
  }))
  const here = latency(s, measured(s).computeMsPerStep).average
  return (
    <Figure label={`Errors against delay · left context ${s.left} ms · one line per lookahead, one point per chunk from 80 to 960 ms · lower left is better`}>
      <LinePlot
        frame
        width={640}
        height={120}
        x={[0, 1300]}
        y={[0, 90]}
        xLabel="average delay"
        yLabel="character errors"
        series={series}
        markers={[{ x: here, label: 'you', tone: 'accent' }]}
        xTicks={[0, 250, 500, 750, 1000, 1250].map(v => ({ value: v, label: `${v} ms` }))}
        yTicks={[0, 30, 60, 90].map(v => ({ value: v, label: `${v}%` }))}
        label="Character error rate against average delay for every chunk size, one line per lookahead."
      />
      <Legend items={LOOKAHEADS.map((l, i) => ({ label: `lookahead ${l} ms`, tone: TONES[i] }))} />
    </Figure>
  )
}
