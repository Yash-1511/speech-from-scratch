import { Brain, Cpu, Mic, Undo2, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { clearHello, saveHello, useHello } from '../../../engine/hello'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import {
  AudioSource,
  Controls,
  Figure,
  Icon,
  IsoBadge,
  IsoBlock,
  IsoBox,
  IsoGauge,
  IsoMicrophone,
  IsoModel,
  IsoPlatform,
  IsoSpeaker,
  IsoStage,
  IsoWaveRibbon,
  IsoWire,
  LinePlot,
  Packets,
  Pill,
  PipelineRecap,
  PlayButton,
  Slider,
  Waveform,
  boxAnchor,
  curve,
  fade,
  isoCircle,
  sine,
  toneClass,
  useIso,
  usePlayhead,
  useReducedMotion,
  vowel,
} from '../../../ui'
import { SR, WORD_PARTS, hiss, madeUpWord } from '../_shared/audio'
import { RecordBench, Split, peaks } from '../_shared/bench'
import '../_shared/sound.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['hear', 'myth', 'air', 'mic', 'predict', 'zoom', 'check', 'numbers', 'loud-high', 'yours', 'model', 'check-loud', 'recap'] as const
type Scene = (typeof SCENES)[number]

/** The predict step holds the zoom at 57 ms on the vowel; the zoom step starts there too. */
const PREDICT_ZOOM = 45
const PREDICT_CENTER = 0.45

const SAMPLES = [
  { id: 'word', label: 'Made-up word', make: madeUpWord },
  { id: 'vowel', label: 'Vowel "a"', make: () => vowel({ vowel: 'a', f0: 140, duration: 1 }) },
  { id: 'hiss', label: 'Hiss "s"', make: () => hiss(1, 9) },
]

const fmt = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(3)

export function WhatIsSoundStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'hear'
  const setReadouts = useReadouts()
  const word = useMemo(madeUpWord, [])
  const [playPos, setPlayPos] = useState<number | null>(null)
  const [zoom, setZoom] = useState(PREDICT_ZOOM)
  const [center, setCenter] = useState(PREDICT_CENTER)
  const [amp, setAmp] = useState(0.6)
  const [freq, setFreq] = useState(220)
  const hello = useHello()
  const [picked, setPicked] = useState<{ samples: Float32Array; id: string; label: string } | null>(null)
  // Until the learner picks something, a hello saved on an earlier visit wins over the made-up word.
  const own = useMemo(
    () => (picked?.id === 'hello' || (!picked && hello.isOwn) ? { samples: hello.samples, id: 'hello', label: hello.label } : (picked ?? { samples: word, id: 'word', label: 'Made-up word' })),
    [picked, hello, word],
  )
  const sources = [{ id: 'hello', label: hello.label, make: () => hello.samples }, ...SAMPLES]
  const pick = (samples: Float32Array, s: { id: string; label: string }) => {
    // A recording or a file becomes "your hello", kept for the later lessons.
    if (s.id === 'mic' || s.id === 'file') void saveHello(samples)
    setPicked(s.id === 'mic' || s.id === 'file' ? { samples, id: 'hello', label: 'Your hello' } : { samples, ...s })
  }
  const forget = () => {
    void clearHello()
    setPicked(null)
  }
  const source = <AudioSource samples={sources} selected={own.id} onChange={pick} sampleRate={SR} recordLabel={hello.isOwn ? 'Record again' : 'Record'} />
  const backToSample = hello.isOwn && (
    <button type="button" className="kit-btn" onClick={forget}>
      <Icon icon={Undo2} /> Use the sample instead
    </button>
  )

  useEffect(() => setPlayPos(null), [scene])

  const fixed = scene === 'predict'
  const span = zoomSpan(fixed ? PREDICT_ZOOM : zoom)
  const view = clampView((fixed ? PREDICT_CENTER : center) - span / 2, span, word.length / SR)

  useEffect(() => {
    const shownDuration = scene === 'zoom' || scene === 'predict' ? span : scene === 'yours' || scene === 'hear' || scene === 'myth' ? own.samples.length / SR : scene === 'numbers' ? 24 / SR : scene === 'model' ? 30 : word.length / SR
    const none = scene === 'air' || scene === 'mic' || scene === 'check' || scene === 'loud-high' || scene === 'check-loud' || scene === 'recap'
    setReadouts({
      sr: scene === 'air' ? '—' : 16000,
      duration: none ? '—' : formatSeconds(shownDuration),
      samples: none ? '—' : Math.round(shownDuration * SR),
      pitch: scene === 'loud-high' || scene === 'check-loud' ? freq : '—',
    })
  }, [scene, span, own, word, freq, setReadouts])

  if (scene === 'hear' || scene === 'myth') {
    const isWord = own.id === 'word'
    const name = isWord ? 'a made-up word, "sah-ee"' : own.label
    const duration = own.samples.length / SR
    return (
      <div className="snd-scene">
        {scene === 'hear' && source}
        {scene === 'myth' && (
          <RecordBench
            samples={peaks(own.samples, 60)}
            progress={playPos === null ? 1 : playPos / duration}
            playing={playing}
            stepKey={stepIndex}
            badge="a copy of “hello”?"
            badgeTone="red"
            height={200}
            label="You speak into a microphone. Amber packets of sound cross the air; the blue sampler sends blue samples that print the waveform ribbon."
          />
        )}
        <Figure label={`Waveform · ${duration.toFixed(2)} s · ${name}`}>
          {isWord && <PartLabels duration={word.length / SR} />}
          <Waveform key={own.id + own.samples.length} samples={own.samples} sampleRate={SR} height={scene === 'hear' ? 160 : 120} playhead={playPos ?? undefined} label={isWord ? 'Waveform of a short made-up word: a fuzzy hiss, then two smooth vowels.' : `Waveform of ${own.label}.`} />
        </Figure>
        <Controls>
          <PlayButton samples={own.samples} sampleRate={SR} label={isWord ? 'Play the word' : 'Play it'} onPosition={setPlayPos} />
          {scene === 'hear' && backToSample}
        </Controls>
      </div>
    )
  }

  if (scene === 'air') return <AirScene stepIndex={stepIndex} playing={playing} withMic={false} />
  if (scene === 'mic') return <AirScene stepIndex={stepIndex} playing={playing} withMic />

  if (scene === 'zoom' || scene === 'predict') {
    const n = Math.round(span * SR)
    return (
      <div className="snd-scene">
        <Figure label={fixed ? 'The whole word · the box marks the zoomed part' : 'The whole word · drag the box to choose where to zoom'}>
          <Waveform samples={word} sampleRate={SR} height={100} window={{ start: view[0], length: span, label: formatSeconds(span) }} onWindowChange={fixed ? undefined : s => setCenter(s + span / 2)} label="The whole word, with a box showing the part that is zoomed in below. Drag the box or use the arrow keys." />
        </Figure>
        <Figure label={`Zoomed in · ${formatSeconds(span)} · ${n.toLocaleString('en-US')} samples`} caption={zoomCaption(span, fixed ? PREDICT_CENTER : center)}>
          <Waveform samples={word} sampleRate={SR} height={135} view={view} tone="accent" label={`The word zoomed in to ${formatSeconds(span)}.`} />
        </Figure>
        {!fixed && (
          <Controls>
            <Slider label="Zoom" min={0} max={100} value={zoom} onChange={setZoom} format={() => formatSeconds(span)} hint="Slide right to zoom in, all the way down to single samples." />
          </Controls>
        )}
      </div>
    )
  }

  // The check covers the figure until it is answered, then shows the dots it asks about.
  if (scene === 'numbers' || scene === 'check') return <NumbersScene word={word} stepIndex={stepIndex} playing={playing} />

  if (scene === 'loud-high' || scene === 'check-loud') {
    const tone = fade(sine({ freq, duration: 1, sampleRate: SR, amp }), SR, 0.02)
    const period = 1000 / freq
    return (
      <div className="snd-scene">
        <Split
          left={
            <IsoStage width={220} height={250} unit={24} fit pad={12} label={`A speaker playing a ${freq} hertz tone with a swing of ${amp.toFixed(2)}.`}>
              <IsoSpeaker x={0} y={0} size={1.3} tone="amber" playing={playing} label="speaker" labelIcon={Volume2} />
              <IsoGauge at={[0.55, 0.6, 1.9]} dy={-34} value={amp} tone="blue" text={`swing ${amp.toFixed(2)}`} />
              <IsoBadge at={[0.55, 0.6, 1.9]} dy={-66} value={`${freq} Hz`} tone="pink" />
            </IsoStage>
          }
        >
        <Figure label={`The first 20 ms · ${freq} waves per second`} caption={`One wave lasts ${period.toFixed(2)} ms. The swing reaches ${amp.toFixed(2)} on each side.`}>
          <LinePlot
            x={[0, 0.02]}
            y={[-1, 1]}
            height={220}
            series={[{ points: curve(t => amp * Math.sin(2 * Math.PI * freq * t), 0, 0.02, 600), tone: 'accent', width: 2 }]}
            hlines={[{ y: amp, dash: '3 3', tone: 'soft' }, { y: -amp, dash: '3 3', tone: 'soft' }]}
            markers={[{ x: 1 / freq, label: 'one wave', tone: 'data' }]}
            xTicks={[0, 0.005, 0.01, 0.015, 0.02].map(v => ({ value: v, label: `${v * 1000} ms` }))}
            yTicks={[-1, 0, 1].map(v => ({ value: v, label: String(v) }))}
            label={`A pure tone at ${freq} hertz with a swing of ${amp.toFixed(2)}.`}
          />
        </Figure>
        </Split>
        <Controls>
          <Slider label="Loudness (swing)" min={0.05} max={1} step={0.05} value={amp} onChange={setAmp} format={v => v.toFixed(2)} />
          <Slider label="Pitch (waves per second)" min={100} max={1000} step={10} value={freq} onChange={setFreq} unit="Hz" />
          <PlayButton samples={tone} sampleRate={SR} label="Play the tone" />
        </Controls>
      </div>
    )
  }

  if (scene === 'yours') {
    return (
      <div className="snd-scene">
        {source}
        <Figure label={`${own.label} · ${(own.samples.length / SR).toFixed(2)} s · ${own.samples.length.toLocaleString('en-US')} samples`} caption="Zoom in with the magnifier button, or with Ctrl and the mouse wheel. Drag to move along.">
          <Waveform key={own.id + own.samples.length} samples={own.samples} sampleRate={SR} height={240} zoomable playhead={playPos ?? undefined} label={`Waveform of ${own.label}. It can be zoomed down to single samples.`} />
        </Figure>
        <Controls>
          <PlayButton samples={own.samples} sampleRate={SR} onPosition={setPlayPos} />
          {backToSample}
        </Controls>
      </div>
    )
  }

  if (scene === 'model') return <ModelScene stepIndex={stepIndex} playing={playing} />

  return (
    <PipelineRecap
      stepIndex={stepIndex}
      playing={playing}
      here={0}
      label="Sound to features: this lesson is the first station"
      caption="This lesson covered the first station."
      stations={[
        { label: 'Air', sub: 'pressure', text: 'Pressure rising and falling.' },
        { label: 'Samples', sub: '16 000 / s', text: 'A mic and sampler make numbers.' },
        { label: 'Frequencies', sub: 'FFT', text: 'Lesson 3: which pitches.' },
        { label: 'Spectrogram', sub: '100 / s', text: 'Lesson 4: pitch over time.' },
        { label: 'Log-mel', sub: '80 bands', text: 'Lesson 5: what a model reads.' },
      ]}
    />
  )
}

function PartLabels({ duration }: { duration: number }) {
  return (
    <div className="snd-parts" aria-hidden="true">
      {WORD_PARTS.map(p => (
        <span key={p.label} style={{ left: `${(p.start / duration) * 100}%`, width: `${((p.end - p.start) / duration) * 100}%` }}>
          {p.label}
        </span>
      ))}
    </div>
  )
}

/** Slider 0 → 100 maps to a view from the whole word down to 1.5 ms, evenly on a log scale. */
function zoomSpan(z: number) {
  return 1.1 * Math.pow(0.0015 / 1.1, z / 100)
}

function clampView(start: number, span: number, total: number): [number, number] {
  const s = Math.max(0, Math.min(total - span, start))
  return [s, s + span]
}

function formatSeconds(s: number) {
  if (s >= 1) return `${s.toFixed(2)} s`
  if (s >= 0.01) return `${Math.round(s * 1000)} ms`
  return `${(s * 1000).toFixed(1)} ms`
}

function zoomCaption(span: number, center: number) {
  const part = WORD_PARTS.find(p => center >= p.start && center < p.end)
  if (span > 0.3) return 'From far away you see the loud and quiet parts of the word.'
  if (span > 0.03) return part?.label === 's' ? 'The hiss is a dense, random scribble.' : part ? 'The vowel is one shape, repeated again and again.' : 'This part is almost silent.'
  if (span > 0.005) return part?.label === 's' ? 'Zoomed in, the hiss never repeats.' : part ? 'One repeat of the shape lasts about 7 ms: the buzz of the voice.' : 'Silence is a flat line near zero.'
  return 'Each dot is one sample: one measurement of the air pressure.'
}

/**
 * Air molecules in front of a speaker. Each column of dots moves left and
 * right around its rest place. Where the columns crowd together the pressure
 * is high, where they spread out it is low.
 */
function AirScene({ stepIndex, playing, withMic }: { stepIndex: number; playing: boolean; withMic: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const phase = reduced ? 0.6 : t * 2 * Math.PI * 3
  const x0 = 1.5
  const x1 = withMic ? 7.2 : 10.4
  const COLS = withMic ? 20 : 30
  const ROWS = 6
  const dx = (x1 - x0) / (COLS - 1)
  const wavelength = withMic ? 3.6 : 3.8
  const k = (2 * Math.PI) / wavelength
  const A = dx * 1.6
  // Pressure is high where neighbouring columns move toward each other: minus the slope of the displacement.
  const pressureAt = (x: number) => -Math.cos(k * (x - x0) - phase)
  // The crest and trough that sit in the middle third, for the two pills.
  const crest = x0 + 1.2 + ((((Math.PI + phase) / k - 1.2) % wavelength) + wavelength) % wavelength
  const trough = crest + wavelength / 2 > x1 - 0.4 ? crest - wavelength / 2 : crest + wavelength / 2
  const micX = x1 + 1.1
  // The microphone hears the pressure at its own position. Show the last 3 cycles it measured.
  const history = 3 * 2 * Math.PI
  const at = (s: number) => -Math.cos(k * (micX - x0) - (phase - history + s * history))
  const trace = curve(at, 0, 1, 300)
  const stems = Array.from({ length: 16 }, (_, i) => ({ x: (i + 0.5) / 16, y: at((i + 0.5) / 16) }))
  const mic = { x: micX, y: 1.6, size: 1.1 }
  const adc = { x: micX + 1.6, y: -0.9, w: 1.2, d: 1.2, h: 0.85 }
  const cable = { from: IsoMicrophone.anchor(mic, 'out'), to: boxAnchor(adc, 'in', 0.4), elbow: 'x' as const }
  const ribbon = { x: adc.x + 2.4, y: -3.3, length: 3, depth: 1 }
  const out = { from: boxAnchor(adc, 'out', 0.4), to: IsoWaveRibbon.anchor(ribbon, 'in'), elbow: 'x' as const }

  return (
    <div className="snd-scene">
      <IsoStage
        width={640}
        height={withMic ? 260 : 330}
        unit={24}
        fit
        pad={withMic ? 8 : 14}
        label={withMic ? 'A microphone at the end of the air feels the pressure arrive, and a sampler measures it again and again, sending one number at a time.' : 'A speaker cone pushes the air. Amber bands of crowded dots travel away from it, and a blue curve on the back wall draws the pressure.'}
      >
        <PressureWall x0={x0} x1={x1} pressureAt={pressureAt} />
        <AirSpeaker push={0.14 * Math.sin(-phase)} />
        <AirField x0={x0} x1={x1} cols={COLS} rows={ROWS} A={A} k={k} phase={phase} pressureAt={pressureAt} />
        <IsoBadge at={[crest, FIELD_Y[1] + 0.2, 0]} dy={14} value="high" tone="amber" />
        <IsoBadge at={[trough, FIELD_Y[1] + 0.2, 0]} dy={withMic ? 40 : 14} value="low" leader={withMic} />
        {withMic && (
          <>
            <IsoMicrophone {...mic} tone="blue" live={playing} label="mic" labelIcon={Mic} />
            <IsoBlock {...adc} tone="blue" icon={Cpu} sublabel="sampler" />
            <IsoWaveRibbon {...ribbon} samples={stems.map(s => s.y)} label="samples" />
            <IsoWire {...cable} />
            <IsoWire {...out} tone="blue" />
            <Packets {...out} tone="blue" shape="square" count={4} size={3.6} playing={playing} stepKey={stepIndex} duration={1500} />
          </>
        )}
      </IsoStage>
      {withMic && (
        <Figure label="What the sampler measured · newest on the right">
          <LinePlot x={[0, 1]} y={[-1.2, 1.2]} height={96} series={[{ points: trace, tone: 'soft', width: 1.2, dash: '3 3' }]} stems={stems} label="The pressure measured at the microphone over time, with a blue dot for each sample." />
        </Figure>
      )}
    </div>
  )
}

const FIELD_Y = [0.3, 2.9] as const

/** A box speaker facing down the room (+x), its cone pushed out by `push` grid units. */
function AirSpeaker({ push }: { push: number }) {
  const { project } = useIso()
  const face = 1 + push
  return (
    <g className={`kit-iso-object ${toneClass('amber')}`}>
      <IsoBox x={0} y={0.1} z={0} w={1} d={3} h={2.1} tone="amber" />
      <polygon points={isoCircle(project, [face, 1.6, 1.05], 0.85, 'x').map(p => p.join(',')).join(' ')} className="kit-iso-cone" />
      <polygon points={isoCircle(project, [face, 1.6, 1.05], 0.5, 'x').map(p => p.join(',')).join(' ')} className="kit-iso-cone-inner" />
      <polygon points={isoCircle(project, [face, 1.6, 1.05], 0.16, 'x', 16).map(p => p.join(',')).join(' ')} className="kit-iso-cone-cap" />
      <Pill x={project([0.2, 3.4, 0])[0]} y={project([0.2, 3.4, 0])[1] + 18} text="speaker" icon={Volume2} size={13} />
    </g>
  )
}

/** The pressure along the room, drawn on a sheet standing behind the air: high up, low down. */
function PressureWall({ x0, x1, pressureAt }: { x0: number; x1: number; pressureAt: (x: number) => number }) {
  const { project } = useIso()
  const y = -0.1
  const mid = 2.75
  const sheet = [project([x0 - 0.2, y, 1.9]), project([x1 + 0.2, y, 1.9]), project([x1 + 0.2, y, 3.6]), project([x0 - 0.2, y, 3.6])]
  const line = curve(pressureAt, x0, x1, 160).map(([x, p]) => project([x, y, mid + 0.65 * p]))
  const axis = [project([x0, y, mid]), project([x1, y, mid])]
  const [lx, ly] = project([x1 + 0.2, y, 3.6])
  return (
    <g className={toneClass('blue')}>
      <polygon points={sheet.map(p => p.join(',')).join(' ')} className="snd-wall" />
      <polyline points={axis.map(p => p.join(',')).join(' ')} className="snd-wall-axis" />
      <polyline points={line.map(p => p.join(',')).join(' ')} className="snd-wall-curve" />
      <Pill x={lx - 4} y={ly - 4} text="pressure" tone="blue" size={13} />
    </g>
  )
}

/** Columns of air, each swinging about its rest place. Floor bands mark where the columns crowd. */
function AirField({ x0, x1, cols, rows, A, k, phase, pressureAt }: { x0: number; x1: number; cols: number; rows: number; A: number; k: number; phase: number; pressureAt: (x: number) => number }) {
  const { project, unit } = useIso()
  const dx = (x1 - x0) / (cols - 1)
  const [ya, yb] = FIELD_Y
  const bands = []
  for (let i = 0; i < 80; i++) {
    const a = x0 + (i / 80) * (x1 - x0)
    const b = a + (x1 - x0) / 80
    const p = pressureAt((a + b) / 2)
    if (p < 0.35) continue
    bands.push(
      <polygon
        key={i}
        points={[project([a, ya - 0.2, 0]), project([b, ya - 0.2, 0]), project([b, yb + 0.2, 0]), project([a, yb + 0.2, 0])].map(q => q.join(',')).join(' ')}
        className="snd-band"
        style={{ opacity: (p - 0.35) / 0.65 }}
      />,
    )
  }
  return (
    <g className={toneClass('amber')}>
      <polygon points={[project([x0 - 0.2, ya - 0.2, 0]), project([x1 + 0.2, ya - 0.2, 0]), project([x1 + 0.2, yb + 0.2, 0]), project([x0 - 0.2, yb + 0.2, 0])].map(q => q.join(',')).join(' ')} className="snd-floor" />
      {bands}
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const rest = x0 + c * dx
          const x = rest + A * Math.sin(k * (rest - x0) - phase)
          const [sx, sy] = project([x, ya + (r * (yb - ya)) / (rows - 1), 0.5])
          return <circle key={`${r}-${c}`} cx={sx} cy={sy} r={unit * 0.1} className="snd-molecule" />
        }),
      )}
    </g>
  )
}

function NumbersScene({ word, stepIndex, playing }: { word: Float32Array; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 4800, loop: true })
  const start = Math.round(0.45 * SR)
  const N = 24
  const values = Array.from(word.subarray(start, start + N))
  const active = reduced ? -1 : Math.min(N - 1, Math.floor(t * N))
  const t0 = start / SR
  return (
    <div className="snd-scene">
      <Figure label={`24 samples from the vowel · 1.5 ms`} caption="The computer stores the dots and nothing else. The line between them is drawn for your eyes.">
        <Waveform samples={word} sampleRate={SR} height={105} view={[t0 - 0.5 / SR, t0 + (N - 0.5) / SR]} tone="accent" playhead={active >= 0 ? t0 + active / SR : undefined} label="Twenty-four samples of the vowel, each a dot on a stem." />
      </Figure>
      <Figure label="The same 24 samples as numbers · index: value">
        <ol className="snd-numbers" aria-label="The 24 sample values.">
          {values.map((v, i) => (
            <li key={i} className={i === active ? 'is-on' : ''}>
              <span>{start + i}</span>
              <span>{fmt(v)}</span>
            </li>
          ))}
        </ol>
      </Figure>
    </div>
  )
}

const MODEL_ROWS = [
  { what: '1 s', s: 1, tone: 'pink' as const },
  { what: '4 s', s: 4, tone: 'pink' as const },
  { what: '30 s', s: 30, tone: 'blue' as const },
]

/** Bars of samples laid on the bench, to scale: 0.3 grid units per second. The 30-second bar feeds a model. */
function ModelScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const PER_S = 0.3
  const bars = MODEL_ROWS.map((r, i) => ({ ...r, x: 0, y: i * 1.25, w: r.s * PER_S, d: 0.7, h: 0.55 }))
  const long = bars[2]
  const model = { x: long.w + 1.6, y: -1.4, layers: 4, w: 1.9, d: 1.9 }
  const feed = { from: boxAnchor({ ...long, z: 0.2 }, 'out', 0.5), to: IsoModel.anchor(model, 'in'), elbow: 'x' as const }
  return (
    <div className="snd-scene">
      <IsoStage width={640} height={330} unit={34} fit pad={12} label="Three bars of samples drawn to scale: 1 second is 16 000 numbers, 4 seconds 64 000, and Whisper's 30-second window 480 000, the longest blue bar, which feeds the model.">
        <IsoPlatform x={-0.4} y={-0.4} w={long.w + 0.8} d={3.4} h={0.2} />
        {bars.map(b => (
          <IsoBox key={b.what} x={b.x} y={b.y} z={0.2} w={b.w} d={b.d} h={b.h} tone={b.tone} />
        ))}
        <IsoModel {...model} tone="sand" label="model" labelIcon={Brain} />
        <IsoWire {...feed} tone="blue" />
        <Packets {...feed} tone="blue" shape="square" count={5} size={3.6} playing={playing} stepKey={stepIndex} duration={2200} />
        {bars.map(b => (
          <IsoBadge key={b.what} at={b.s === 30 ? [b.x, b.y + b.d, 0.4] : [b.x + b.w, b.y + b.d, 0.75]} dx={b.s === 30 ? -64 : 70} dy={b.s === 30 ? 10 : 8} value={`${b.what} · ${(b.s * SR).toLocaleString('en-US').replace(/,/g, ' ')}`} tone={b.tone} leader />
        ))}
      </IsoStage>
      <p className="snd-note">16 000 numbers for every second. The next lessons turn them into a smaller picture: 80 numbers for every 10 ms.</p>
    </div>
  )
}
