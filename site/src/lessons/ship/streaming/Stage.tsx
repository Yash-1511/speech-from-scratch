import { useEffect, useState } from 'react'
import { Cpu, History, Hourglass, RefreshCw, Timer } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Legend, LinePlot, Segmented, Slider, Verdicts, usePlayhead } from '../../../ui'
import { Scene, Source } from '../../data/_shared/charts'
import { RecapCards, Shelf, StreamMachine, type StreamMachineProps } from '../_shared/machines'
import { Timeline, type StepOut } from '../_shared/Timeline'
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
  const streamErrors = pct(measured(s).cer)
  useEffect(() => {
    if (offline) setReadouts({ chunk: '—', lookahead: '—', left: '—', delay: offlineDelay, errors: '—' })
    else if (scene === 'case' || scene === 'recap') setReadouts({ chunk: '—', lookahead: '—', left: '—', delay: '—', errors: '—' })
    else setReadouts({ chunk: s.chunk, lookahead: s.lookahead, left: s.left, delay: streamDelay, errors: streamErrors })
  }, [scene, offline, s.chunk, s.lookahead, s.left, offlineDelay, streamDelay, streamErrors, setReadouts])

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
        <Figure label="An offline recogniser · the tone word “badcebad”" caption={`Each box is one tone, one letter. The blue line is now. The first tone ends at ${EXAMPLE.letters[0].end.toFixed(2)} s; nothing is written until the last has arrived.`}>
          {machine({ written: live(offlineSteps(compute)), height: 235, wait: offlineDelay, label: 'An offline recogniser: the whole recording is stored, then the encoder reads it and every letter is written at once.' })}
          <Timeline seconds={EXAMPLE.seconds} letters={EXAMPLE.letters} steps={offlineSteps(compute)} now={now} label="Audio arrives letter by letter over 1.3 seconds. The offline model writes all eight letters at once, after the audio ends." />
        </Figure>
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
          {machine({ written: live(steps), setting: s, height: 235, label: `Streaming the tone word: ${s.chunk} ms chunks, ${s.left} ms of left context, ${s.lookahead} ms of lookahead.` })}
          <Timeline seconds={EXAMPLE.seconds} letters={EXAMPLE.letters} steps={steps} now={now} chunkMs={s.chunk} window={{ leftMs: s.left, chunkMs: s.chunk, lookaheadMs: s.lookahead }} label={`Streaming the tone word with ${s.chunk} millisecond chunks. The model wrote ${exampleText(s) || 'nothing'}.`} />
        </Figure>
        {scene === 'delay' && <DelayVerdicts s={s} />}
      </Scene>
    )
  }

  if (scene === 'try') {
    return (
      <Scene>
        <Controls>
          <Slider label="Chunk" min={0} max={CHUNKS.length - 1} value={chunkI} onChange={setChunkI} format={i => `${CHUNKS[i]} ms`} />
          <Slider label="Lookahead" min={0} max={LOOKAHEADS.length - 1} value={lookI} onChange={setLookI} format={i => `${LOOKAHEADS[i]} ms`} />
          <Segmented label="Left context" value={String(left)} onChange={v => setLeft(Number(v))} options={LEFTS.map(l => ({ value: String(l), label: `${l} ms` }))} />
        </Controls>
        {machine({ written: exampleText(own), setting: own, height: 210, label: `Your setting: ${own.chunk} ms chunks, ${own.lookahead} ms lookahead, ${own.left} ms of left context.` })}
        <TradeoffPlot s={own} />
      </Scene>
    )
  }

  if (scene === 'cost') {
    const recompute = framesPerSecond(own, false)
    const cache = framesPerSecond(own, true)
    return (
      <Scene>
        <Figure label={`Work per second of audio · chunk ${own.chunk} ms, left ${own.left} ms, lookahead ${own.lookahead} ms · block height to scale`} caption="Frames the encoder reads for each second of audio. Offline reads each frame once: 100 a second. Change the setting in the previous step.">
          <Shelf
            items={[
              { label: 'offline · whole clip', value: 100, text: '100 frames', tone: 'sand', icon: Cpu },
              { label: 'recompute · sfs.streaming', value: recompute, text: `${Math.round(recompute)} frames`, tone: 'blue', icon: RefreshCw },
              { label: 'cache · trained to stream', value: cache, text: `${Math.round(cache)} frames`, tone: 'pink', icon: History },
            ]}
            height={230}
            label={`Frames per second of audio: offline 100, recompute ${Math.round(recompute)}, cache ${Math.round(cache)}.`}
          />
        </Figure>
        <Verdicts
          items={[
            { label: 'Recompute', text: `${(recompute / 100).toFixed(1)} times the offline work. Works with any model. Exact once the window covers the clip.` },
            { label: 'Cache', text: `${(cache / 100).toFixed(1)} times the offline work. Only right if the model never looks further ahead than its lookahead.` },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'case') {
    return (
      <Scene>
        <Figure label="nemotron-3.5-asr-streaming-0.6b · FLEURS Hindi WER, language given · block height to scale" caption="A real streaming model shows the same trade. Longer chunks wait longer and make fewer errors.">
          <Shelf
            items={[
              { label: '80 ms chunks · answers sooner', value: 8.13, text: 'WER 8.13', tone: 'blue', icon: Timer },
              { label: '1.12 s chunks · waits longer', value: 6.81, text: 'WER 6.81', tone: 'pink', icon: Hourglass },
            ]}
            max={10}
            height={210}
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
  const worst = Math.max(...series.flatMap(l => l.points.map(p => p[1])))
  const top = [3, 10, 30, 90].find(v => worst <= v) ?? 90
  const right = Math.ceil(Math.max(...series.flatMap(l => l.points.map(p => p[0]))) / 200) * 200
  return (
    <Figure label={`Errors against delay · left context ${s.left} ms · one line per lookahead, one point per chunk from 80 to 960 ms · lower left is better`}>
      <LinePlot
        frame
        width={640}
        height={170}
        x={[0, right]}
        y={[0, top]}
        xLabel="average delay"
        yLabel="character errors"
        series={series}
        markers={[{ x: here, label: `you · ${ms(here)} · ${pct(measured(s).cer)}`, tone: 'accent' }]}
        hlines={[{ y: 0, tone: 'accent', dash: '4 3', label: 'writes badcebad exactly' }]}
        xTicks={Array.from({ length: right / 200 + 1 }, (_, i) => i * 200).map(v => ({ value: v, label: `${v} ms` }))}
        yTicks={[0, top / 3, (2 * top) / 3, top].map(v => ({ value: v, label: `${+v.toFixed(1)}%` }))}
        label="Character error rate against average delay for every chunk size, one line per lookahead."
      />
      <Legend items={LOOKAHEADS.map((l, i) => ({ label: `lookahead ${l} ms`, tone: TONES[i] }))} />
    </Figure>
  )
}
