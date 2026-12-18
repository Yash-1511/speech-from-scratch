import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import {
  Cite,
  Controls,
  DiffText,
  Figure,
  FrameStrip,
  LinePlot,
  Segmented,
  Slider,
  Spectrogram,
  StackBar,
  TokenRow,
  align,
  concat,
  fade,
  logMel,
  noise,
  pct,
  usePlayhead,
  useElementSize,
  useReducedMotion,
  vowel,
  words,
} from '../../../ui'
import { BenchMachine, RecapCards, RunMachine, Split } from '../_shared/machines'
import { Mono, Scene, Source, Stat, StatRow } from '../_shared/parts'
import { num } from '../_shared/prices'
import { RUN } from './run'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'data', 'model', 'ctc', 'myth', 'overfit', 'check-overfit', 'predict', 'watch', 'check-params', 'recap'] as const
type Scene = (typeof SCENES)[number]

const STATIONS = [
  { label: 'Manifest', value: '1 line a clip', text: 'One line per clip: path, duration, text.' },
  { label: 'Features', value: '80 × 100 a s', text: '100 frames a second, 80 numbers each.' },
  { label: 'Model', value: '4.66M', text: 'Subsampling, then eight Conformer blocks.' },
  { label: 'CTC', value: 'loss', text: 'One symbol or a blank per 40 ms frame.' },
  { label: 'Checkpoint', value: '56 MB', text: 'Weights, optimiser, config and tokenizer.' },
]

const { overfit, model } = RUN
const BLANK = '∅'

/** Greedy CTC output: merge repeats, then drop blanks (sfs.ctc.collapse). */
function collapse(frames: string[]) {
  const out: string[] = []
  let prev: string | null = null
  for (const f of frames) {
    if (f !== prev && f !== '') out.push(f)
    prev = f
  }
  return out.join('')
}

/** The steps where the run evaluated, plus step 0 before any training. */
const CHECKS = [{ step: 0, loss: overfit.train[0].loss, wer: 1, cer: 1, seconds: 0, examples: [] as { ref: string; hyp: string }[] }, ...overfit.val]
/** The predict step asks about step 100; the watch step's slider starts there too. */
const PREDICT_CHECK = 1

/** A stand-in voice for the features figure: four vowels, so the bands have something to show. */
function voice() {
  const parts = (['a', 'i', 'u', 'e'] as const).map((v, i) => fade(vowel({ vowel: v, f0: 110 + i * 8, duration: 0.32 }), 16000, 0.03))
  return concat([noise({ duration: 0.08, amp: 0.01, seed: 3 }), ...parts.flatMap(p => [p, noise({ duration: 0.06, amp: 0.01, seed: 5 })])])
}

const MB = (bytes: number) => bytes / 1e6

const FRAME_CELL = 17
/** One frame cell plus the strip's 3 px gap. */
const FRAME_PITCH = FRAME_CELL + 3

/** Renders as many items as fit its own width at `pitch` px each, so a strip never runs past the stage. */
function FitCount({ pitch, children }: { pitch: number; children: (n: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(ref)
  return <div ref={ref}>{children(width ? Math.max(8, Math.floor((width - 6) / pitch)) : 0)}</div>
}

export function BuildTinyStage({ stepIndex, playing }: StageProps) {
  const named: Scene = SCENES[stepIndex] ?? 'problem'
  // A check shows the figure it asks about once it is answered.
  const scene = named === 'check-overfit' ? 'overfit' : named === 'check-params' ? 'model' : named
  const [data, setData] = useState<'manifest' | 'features'>('manifest')
  const [part, setPart] = useState<'params' | 'file'>('params')
  const reduced = useReducedMotion()
  const setReadouts = useReadouts()
  const [check, setCheck] = useState(PREDICT_CHECK)
  const [weights, setWeights] = useState<'trained' | 'untrained'>('trained')
  const [frame, setFrame] = useState<number | null>(null)
  const t = usePlayhead({ key: stepIndex, playing, duration: scene === 'ctc' ? 7000 : 5000, loop: true })

  const sound = useMemo(voice, [])
  const mel = useMemo(() => logMel(sound, 16000), [sound])

  useEffect(() => {
    if (scene === 'watch' || scene === 'predict') {
      const c = CHECKS[scene === 'predict' ? PREDICT_CHECK : check]
      const train = overfit.train.find(r => r.step === Math.max(c.step, 1))
      setReadouts({ step: c.step, loss: c.step === 0 ? train!.loss.toFixed(2) : train!.loss.toPrecision(2), cer: c.step === 0 ? '—' : pct(c.cer) })
    } else if (scene === 'overfit') setReadouts({ step: 600, loss: '0.0001', cer: '0.0%' })
    else setReadouts({ step: '—', loss: '—', cer: '—' })
  }, [scene, check, setReadouts])

  const station = scene === 'data' ? (data === 'manifest' ? 0 : 1) : scene === 'model' ? (part === 'params' ? 2 : 4) : scene === 'ctc' ? 3 : undefined
  const cycling = reduced ? -1 : Math.floor(t * STATIONS.length)
  const pipeline = (
    <RunMachine
      active={station ?? cycling}
      values={STATIONS.map((s, i) => (station === undefined || station === i ? s.value : undefined))}
      layer={reduced ? 3 : Math.floor(t * 16) % 4}
      playing={playing}
      stepKey={stepIndex}
      height={station === undefined ? 155 : 180}
      unit={station === undefined ? 24 : 16}
      label="The sfs-tiny run as a machine: the manifest sheet feeds the feature tile, the features climb the Conformer stack, the CTC block scores the letters and the best.pt drum keeps the weights."
    />
  )

  if (scene === 'problem') {
    return (
      <Scene>
        <Figure label="sfs-tiny · five parts, one run" caption="Each part is one you built in an earlier module. This lesson joins them into one training run.">
          {pipeline}
        </Figure>
        <StatRow>
          <Stat value="4.66M" label="parameters" tone="accent" />
          <Stat value="29" label="symbols: a to z, space, apostrophe, blank" />
          <Stat value="100 h" label="LibriSpeech train-clean-100" />
        </StatRow>
        <Source>recipes/tiny-ctc/README.md</Source>
      </Scene>
    )
  }

  if (scene === 'data') {
    const pick = (
      <Controls>
        <Segmented
          label="Station"
          value={data}
          onChange={setData}
          options={[
            { value: 'manifest', label: '1 · Manifest' },
            { value: 'features', label: '2 · Features' },
          ]}
        />
      </Controls>
    )
    if (data === 'features') {
      return (
        <Scene>
          <Figure label="Station 2 · features">{pipeline}</Figure>
          {pick}
          <Figure label={`Log-mel features · ${mel.nFrames} frames × 80 bands`} caption="25 ms windows every 10 ms, 80 mel bands, log of the energy. Four synthetic vowels stand in for speech, so the bands have something clear to show.">
            <Spectrogram spec={mel} rows="mel" valueUnit="log" height={140} label="Log-mel features of four vowels: 80 bands from low to high, one column every 10 ms." />
          </Figure>
        </Scene>
      )
    }
    return (
      <Scene>
        <Figure label="Station 1 · the manifest">{pipeline}</Figure>
        {pick}
        <Mono
          title="data/processed/librispeech/dev-clean.jsonl · line 1"
          label="One manifest line: the path of an audio file, its duration in seconds, its transcript and its language."
          lines={[
            { text: '{"audio_filepath": ".../dev-clean/2277/149896/2277-149896-0000.flac",' },
            { text: ` "duration": ${model.duration},`, tone: 'data' },
            { text: ` "text": "${model.text}",`, tone: 'accent' },
            { text: ' "lang": "en"}' },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'model') {
    const p = model.parts
    const pick = (
      <Controls>
        <Segmented
          label="Count"
          value={part}
          onChange={setPart}
          options={[
            { value: 'params', label: '3 · Parameters' },
            { value: 'file', label: '5 · File' },
          ]}
        />
      </Controls>
    )
    if (part === 'file') {
      const w = MB(model.total * 4)
      return (
        <Scene>
          <Figure label="Station 5 · the checkpoint">{pipeline}</Figure>
          {pick}
          <Figure label="What best.pt holds · about 56 MB" caption="Each parameter is a 32-bit float, 4 bytes. AdamW keeps two more numbers per parameter, so the file is about three copies of the weights.">
            <StackBar
              parts={[
                { id: 'w', label: 'Weights', value: w, tone: 'accent' },
                { id: 'm', label: 'AdamW 1st moment', value: w, tone: 'data' },
                { id: 'v', label: 'AdamW 2nd moment', value: w, tone: 'ink' },
              ]}
              capacity={56.24}
              capacityLabel="file: 56.2 MB"
              format={v => `${v.toFixed(1)} MB`}
              label="Checkpoint size: weights 18.6 MB plus two optimiser buffers of the same size, against the 56.2 MB file."
            />
          </Figure>
          <Mono
            label="The keys stored in a checkpoint."
            title="torch.load('best.pt').keys()"
            lines={[{ text: "model  optimizer  scaler  step  epoch  config  tokenizer  best_wer" }]}
          />
        </Scene>
      )
    }
    return (
      <Scene>
        <Figure label="Station 3 · the model">{pipeline}</Figure>
        {pick}
        <Figure label={`Where the ${num(model.total)} parameters are`} caption="Counted by sfs.models.count_parameters on this run's 29-symbol checkpoint. The eight Conformer blocks hold almost all of them.">
          <StackBar
            parts={[
              { id: 'sub', label: 'Subsampling (4×)', value: p.subsampling, tone: 'data' },
              { id: 'blocks', label: '8 Conformer blocks', value: p.blocks, tone: 'accent' },
              { id: 'head', label: 'Output layer', value: p.head, tone: 'ink' },
            ]}
            capacity={model.total}
            capacityLabel="total"
            format={v => num(v)}
            label={`Parameters: subsampling ${num(p.subsampling)}, Conformer blocks ${num(p.blocks)}, output layer ${num(p.head)}.`}
          />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'ctc') {
    const frames = weights === 'trained' ? model.frames_trained : model.frames_untrained
    return (
      <Scene>
        <Figure label="Station 4 · CTC">{pipeline}</Figure>
        <FitCount pitch={FRAME_PITCH}>
          {fit => {
            const all = frames.slice(0, fit || frames.length)
            const shown = reduced || frame !== null ? all.length : Math.max(1, Math.ceil(t * all.length))
            const visible = all.slice(0, shown)
            const active = Math.min(frame ?? shown - 1, all.length - 1)
            return (
              <Figure label={`The first ${all.length} output frames of clip ${model.clip.replace('.flac', '')}`} caption="Best symbol per 40 ms frame. Merge repeats, then drop the blanks (∅). Click a frame.">
                <FrameStrip
                  frames={visible.map(f => ({ label: f === '' ? BLANK : f === ' ' ? '␣' : f, value: f === '' ? 0.1 : 0.75 }))}
                  active={active}
                  onSelect={setFrame}
                  cellWidth={FRAME_CELL}
                  label="The model's best symbol for each output frame. A blank frame shows the empty-set sign. A space shows as an open box."
                />
                <TokenRow tokens={[{ text: collapse(visible.slice(0, active + 1)) || ' ', tone: weights === 'trained' ? 'accent' : 'error' }]} label="The text so far, after CTC merging." />
              </Figure>
            )
          }}
        </FitCount>
        <Controls>
          <Segmented
            label="Weights"
            value={weights}
            onChange={w => {
              setWeights(w)
              setFrame(null)
            }}
            options={[
              { value: 'trained', label: 'After 600 steps' },
              { value: 'untrained', label: 'Untrained' },
            ]}
          />
        </Controls>
      </Scene>
    )
  }

  if (scene === 'overfit' || scene === 'predict' || scene === 'watch') {
    const c = CHECKS[scene === 'predict' ? PREDICT_CHECK : check]
    const lossSeries = overfit.train.map((r): [number, number] => [r.step, r.loss])
    const plot = (
      <LinePlot
        frame
        height={scene === 'overfit' ? 230 : 130}
        x={[0, 600]}
        y={[0.00004, 5]}
        logY
        series={[{ id: 'loss', points: lossSeries, tone: 'accent', width: 2 }]}
        stems={scene === 'overfit' ? overfit.val.map(v => ({ x: v.step, y: Math.max(v.loss, 0.00005), tone: 'data' as const })) : undefined}
        markers={scene === 'overfit' ? [{ x: 200, label: '1.1%' }, { x: 300, label: '0%' }] : [{ x: Math.max(c.step, 1), label: `step ${c.step}` }]}
        xTicks={[0, 100, 200, 300, 400, 500, 600].map(v => ({ value: v, label: String(v) }))}
        yTicks={[0.0001, 0.001, 0.01, 0.1, 1].map(v => ({ value: v, label: String(v) }))}
        xLabel="training step"
        yLabel="loss (log scale)"
        label="Training loss of the overfit run on a log scale: 3.74 at step 1, under 0.01 by step 200, about 0.0001 by step 400."
      />
    )
    const bench = (
      <BenchMachine
        device="laptop"
        store="40 clips"
        deviceLabel="Apple M4"
        out={c.step === 0 ? undefined : 'best.pt'}
        values={[c.step === 0 ? 'dev-clean' : `WER ${pct(c.wer)}`, `step ${c.step}`, c.step === 0 ? undefined : `CER ${pct(c.cer)}`]}
        busy={c.step > 0}
        playing={playing}
        stepKey={stepIndex}
        width={scene === 'watch' ? 440 : 360}
        unit={16}
        height={scene === 'watch' ? 210 : 170}
        label={`The overfit bench at step ${c.step}: 40 clips feed the laptop${c.step === 0 ? ', which has not trained yet' : `, and the saved weights score a CER of ${pct(c.cer)}`}.`}
      />
    )
    if (scene === 'overfit') {
      return (
        <Scene>
          <Split
            lean="chart"
            left={<BenchMachine device="laptop" store="40 clips" deviceLabel="Apple M4" out="best.pt" values={['dev-clean', '340 s', 'loss 0.0001']} playing={playing} stepKey={stepIndex} width={360} height={226} unit={16} label="The overfit bench: a drum of 40 clips feeds a laptop, which trains for 340 seconds and saves the weights." />}
          >
            <Figure label="Overfit run · 40 clips · Apple M4" caption="Train loss every 25 steps. Dots are the evaluations on the same 40 clips; the markers give their CER.">
              {plot}
            </Figure>
          </Split>
          <StatRow>
            <Stat value="3.74 → 0.0001" label="loss, step 1 to step 600" tone="accent" />
            <Stat value="29% → 0%" label="CER, step 100 to step 300" />
            <Stat value="340 s" label="whole run, start-up included" />
          </StatRow>
          <Source>recipes/tiny-ctc/README.md, overfit run results</Source>
        </Scene>
      )
    }
    if (scene === 'predict') {
      return (
        <Scene>
          <Figure label={`After ${c.step} steps · ${Math.round(c.seconds)} s on the M4 · make your guess`}>
            <dl className="bd-transcript">
              {c.examples.map(e => [
                <dt key={`r${e.ref}`}>reference</dt>,
                <dd key={`rd${e.ref}`}>{e.ref}</dd>,
                <dt key={`h${e.ref}`}>model</dt>,
                <dd key={`hd${e.ref}`}>? ? ?</dd>,
              ])}
            </dl>
          </Figure>
          <Split lean="chart" left={bench}>
            <Figure label="Train loss">{plot}</Figure>
          </Split>
        </Scene>
      )
    }
    return (
      <Scene>
        <Split lean="even" left={bench}>
          <Controls>
            <Slider
              label="Training step"
              min={0}
              max={CHECKS.length - 1}
              value={check}
              onChange={setCheck}
              format={i => String(CHECKS[i].step)}
              hint="The run evaluated every 100 steps."
            />
          </Controls>
          <p className="bd-verdict" aria-live="polite">
            {c.step === 0 ? 'Noise.' : c.cer > 0.1 ? 'Sounds right, spelling wrong.' : c.cer > 0 ? 'One letter off.' : 'Every word right.'}
          </p>
        </Split>
        <Figure label={c.step === 0 ? 'Before training' : `After ${c.step} steps · ${Math.round(c.seconds)} s on the M4`}>
          {c.step === 0 ? (
            <dl className="bd-transcript">
              <dt>model</dt>
              <dd>{collapse(model.frames_untrained)}…</dd>
              <dt>note</dt>
              <dd>Untrained weights write the same two letters for every clip.</dd>
            </dl>
          ) : (
            <dl className="bd-transcript">
              {c.examples.map(e => {
                const ops = align(words(e.ref), words(e.hyp))
                return [
                  <dt key={`r${e.ref}`}>reference</dt>,
                  <dd key={`rd${e.ref}`}>{e.ref}</dd>,
                  <dt key={`h${e.ref}`}>model</dt>,
                  <dd key={`hd${e.ref}`}>
                    <DiffText text={e.hyp} ops={ops} />
                  </dd>,
                ]
              })}
            </dl>
          )}
        </Figure>
      </Scene>
    )
  }

  if (scene === 'myth') {
    return (
      <Scene>
        <BenchMachine device="gpu" store="100 h of speech" deviceLabel="RTX 4090" out="best.pt" values={['40 000 steps', '4 to 18 h', '$1.50 to $6']} spin={reduced ? 0 : t * 6} playing={playing} stepKey={stepIndex} height={200} unit={19} label="The full run: a drum of 100 hours of speech feeds one rented RTX 4090 for an estimated 4 to 18 hours, about $1.50 to $6." />
        <Figure label="The real run · config.yaml" caption="All 100 hours, 40 000 steps of 800 s of audio each. Time and cost on Community Cloud are estimates until someone runs it, and the WER on test-clean is not measured yet.">
          <Mono
            label="The arithmetic for the full sfs-tiny run."
            lines={[
              { text: '40 000 steps × 800 s of audio per step = 32 000 000 s' },
              { text: '                                       = 8 889 audio-hours', tone: 'accent' },
              { text: '                                       ≈ 89 passes over 100 h' },
              { text: '' },
              { text: 'RTX 4090, 500 to 2 000 audio-h per GPU-hour (assumed)', tone: 'mute' },
              { text: '8 889 ÷ 2 000 = 4.4 GPU-hours    8 889 ÷ 500 = 17.8 GPU-hours', tone: 'data' },
            ]}
          />
        </Figure>
        <Source>recipes/tiny-ctc/README.md, Time and cost · prices: <Cite bare to={['compute:R1']} /></Source>
      </Scene>
    )
  }

  return (
    <Scene>
      <Figure label="sfs-tiny, end to end" caption="Overfit 40 clips first. Then rent a GPU for the 100 hours.">
        {pipeline}
      </Figure>
      <RecapCards items={STATIONS} active={cycling < 0 ? 2 : cycling} />
    </Scene>
  )
}
