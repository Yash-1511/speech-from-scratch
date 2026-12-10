import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, Legend, LinePlot, PipelineRecap, Segmented, Slider, TokenRow, Verdicts, usePlayhead } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow } from '../../data/_shared/charts'
import { Timeline } from '../_shared/Timeline'
import { MEASURED } from './measured'
import { CHUNKS, EXAMPLE, LEFTS, LOOKAHEADS, type Setting, exampleSteps, exampleText, framesPerSecond, latency, measured, offlineSteps } from './model'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'chunks', 'left', 'lookahead', 'delay', 'try', 'cost', 'case', 'recap'] as const
type SceneId = (typeof SCENES)[number]

const pct = (r: number) => `${(r * 100).toFixed(1)}%`
const ms = (v: number) => `${Math.round(v)} ms`

/** The setting each guided step shows. The try step and the cost step use the learner's own. */
const GUIDED: Partial<Record<SceneId, Setting>> = {
  chunks: { chunk: 160, lookahead: 0, left: 0 },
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
  const scene: SceneId = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [chunkI, setChunkI] = useState(1)
  const [lookI, setLookI] = useState(1)
  const [left, setLeft] = useState<number>(1280)
  const own: Setting = { chunk: CHUNKS[chunkI], lookahead: LOOKAHEADS[lookI], left }
  const s = GUIDED[scene] ?? own

  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const now = t * (EXAMPLE.seconds + 0.3)

  const offlineDelay = ms(EXAMPLE.seconds * 1000 + measured(own).computeMsPerStep)
  const streamDelay = ms(latency(s, measured(s).computeMsPerStep).average)
  useEffect(() => {
    if (scene === 'problem') setReadouts({ chunk: '—', lookahead: '—', left: '—', delay: offlineDelay })
    else if (scene === 'case' || scene === 'recap') setReadouts({ chunk: '—', lookahead: '—', left: '—', delay: '—' })
    else setReadouts({ chunk: s.chunk, lookahead: s.lookahead, left: s.left, delay: streamDelay })
  }, [scene, s.chunk, s.lookahead, s.left, offlineDelay, streamDelay, setReadouts])

  if (scene === 'problem') {
    const compute = measured(own).computeMsPerStep
    return (
      <Scene>
        <Figure label="An offline recogniser · the tone word “badcebad”" caption="Each box is one tone, one letter. The orange line is now. Nothing is written until the last tone has arrived.">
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

  if (scene === 'chunks' || scene === 'left' || scene === 'lookahead' || scene === 'delay') {
    const steps = exampleSteps(s)
    const captions: Record<string, string> = {
      chunks: 'Every 160 ms the model reads the newest chunk on its own. A tone cut in half by a chunk edge looks like nothing it knows.',
      left: 'Now each window starts 1.28 s back. The model hears the end of a chunk together with what came before it.',
      lookahead: 'Each chunk now waits for 160 ms of the future. Letters at the right edge of a chunk get their ending.',
      delay: 'Text for a chunk appears once its lookahead has arrived. Every faint orange line has the same length: lookahead plus compute.',
    }
    return (
      <Scene>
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
        <Figure label={`Your setting on the tone word · wrote “${exampleText(own) || '∅'}”`}>
          <Timeline seconds={EXAMPLE.seconds} letters={EXAMPLE.letters} steps={exampleSteps(own)} now={now} chunkMs={own.chunk} window={{ leftMs: own.left, chunkMs: own.chunk, lookaheadMs: own.lookahead }} label={`Streaming with chunk ${own.chunk} ms, lookahead ${own.lookahead} ms and left context ${own.left} ms.`} />
        </Figure>
        <Verdicts
          items={[
            { label: 'Average delay', text: `${ms(lat.average)} (worst ${ms(lat.worst)})` },
            { label: 'Errors', text: `${pct(m.cer)} of characters on ${MEASURED.utterances} clips` },
            { label: 'Same as offline', text: `${m.sameAsOffline} of ${MEASURED.utterances} clips` },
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
        <Source>docs/research/models.md, “nemotron-3.5-asr-streaming-0.6b”</Source>
      </Scene>
    )
  }

  return (
    <PipelineRecap
      stations={[
        { label: 'Audio', sub: 'arrives live', text: 'Sound reaches the server a few milliseconds at a time.' },
        { label: 'Chunk', sub: `${s.chunk} ms`, text: 'Wait for one chunk plus its lookahead.' },
        { label: 'Window', sub: 'left + chunk + ahead', text: 'Run the encoder over the window. Keep only the chunk.' },
        { label: 'Decode', sub: 'carry state', text: 'CTC merges across chunk edges. A transducer resumes its walk.' },
        { label: 'Text', sub: 'fixed delay', text: 'Each chunk’s text appears one lookahead after its audio.' },
      ]}
      here={2}
      stepIndex={stepIndex}
      playing={playing}
      label="Streaming recognition"
      caption="The same model as offline. Only the way audio is fed in changes."
    />
  )
}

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
      <TokenRow tokens={EXAMPLE.text.split('')} label="The tone word the speaker said" />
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
    <Figure label={`Errors against delay · left context ${s.left} ms · one line per lookahead`} caption="Each point is one chunk size, from 80 ms on the left to 960 ms on the right. Lower and further left is better.">
      <LinePlot
        frame
        width={640}
        height={230}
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
