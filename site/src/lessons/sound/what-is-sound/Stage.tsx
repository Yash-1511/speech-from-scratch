import { Undo2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { clearHello, saveHello, useHello } from '../../../engine/hello'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AudioSource, Controls, Figure, Icon, PlayButton, Slider, Waveform, fade, sine, usePlayhead, useReducedMotion, vowel, LinePlot, curve, PipelineRecap } from '../../../ui'
import { SR, WORD_PARTS, hiss, madeUpWord } from '../_shared/audio'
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
    const shownDuration = scene === 'zoom' || scene === 'predict' ? span : scene === 'yours' || scene === 'hear' || scene === 'myth' ? own.samples.length / SR : scene === 'numbers' ? 24 / SR : word.length / SR
    const none = scene === 'air' || scene === 'mic' || scene === 'check' || scene === 'loud-high' || scene === 'check-loud' || scene === 'recap'
    setReadouts({
      sr: scene === 'air' ? '—' : 16000,
      duration: none ? '—' : formatSeconds(shownDuration),
      samples: none ? '—' : Math.round(shownDuration * SR),
    })
  }, [scene, span, own, word, setReadouts])

  if (scene === 'hear' || scene === 'myth') {
    const isWord = own.id === 'word'
    const name = isWord ? 'a made-up word, "sah-ee"' : own.label
    return (
      <div className="snd-scene">
        {scene === 'hear' && source}
        <Figure
          label={`Waveform · ${(own.samples.length / SR).toFixed(2)} s · ${name}`}
          caption={scene === 'myth' ? 'Is there a copy of your words somewhere in this line? Keep your answer in mind.' : 'Up is air pushed together. Down is air pulled apart. Left to right is time.'}
        >
          {isWord && <PartLabels duration={word.length / SR} />}
          <Waveform key={own.id + own.samples.length} samples={own.samples} sampleRate={SR} height={230} playhead={playPos ?? undefined} label={isWord ? 'Waveform of a short made-up word: a fuzzy hiss, then two smooth vowels.' : `Waveform of ${own.label}.`} />
        </Figure>
        <Controls>
          <PlayButton samples={own.samples} sampleRate={SR} label={isWord ? 'Play the word' : 'Play it'} onPosition={setPlayPos} />
          {scene === 'hear' && backToSample}
          {scene === 'hear' && <p className="kit-hint">Watch the line move as you listen. Loud parts swing far, quiet parts stay near the middle.</p>}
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
          <Waveform samples={word} sampleRate={SR} height={210} view={view} tone="accent" label={`The word zoomed in to ${formatSeconds(span)}.`} />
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

  if (scene === 'model') return <ModelScene />

  return (
    <PipelineRecap
      stepIndex={stepIndex}
      playing={playing}
      here={0}
      label="Sound to features: this lesson is the first station"
      caption="This lesson covered the first station. The next lessons build the rest."
      stations={[
        { label: 'Air', sub: 'pressure', text: 'Air pressure rises and falls many times a second.' },
        { label: 'Samples', sub: '16 000 / s', text: 'A microphone and a sampler turn it into numbers.' },
        { label: 'Frequencies', sub: 'FFT', text: 'Lesson 3: which pitches the numbers hold.' },
        { label: 'Spectrogram', sub: '100 / s', text: 'Lesson 4: pitches over time.' },
        { label: 'Log-mel', sub: '80 bands', text: 'Lesson 5: the picture a model reads.' },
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
  const W = 640
  const H = 150
  const COLS = 46
  const ROWS = 7
  const x0 = 70
  const x1 = withMic ? W - 80 : W - 20
  const dx = (x1 - x0) / (COLS - 1)
  const k = (2 * Math.PI) / ((x1 - x0) / 2.2)
  const A = dx * 1.7
  // Pressure is high where neighbouring columns move toward each other: minus the slope of the displacement.
  const pressureAt = (x: number) => -Math.cos(k * (x - x0) - phase)
  const cone = A * Math.sin(-phase)
  const micX = x1 + 20
  // The microphone hears the pressure at its own position. Show the last 3 cycles it measured.
  const history = 3 * 2 * Math.PI
  const trace = curve(s => -Math.cos(k * (micX - 20 - x0) - (phase - history + s * history)), 0, 1, 300)
  const samplesTaken = 16
  const stems = Array.from({ length: samplesTaken }, (_, i) => {
    const s = (i + 0.5) / samplesTaken
    return { x: s, y: -Math.cos(k * (micX - 20 - x0) - (phase - history + s * history)) }
  })

  return (
    <div className="snd-scene">
      <Figure label={withMic ? 'Air molecules reach a microphone' : 'Air molecules in front of a speaker'} caption={withMic ? 'The microphone feels the pressure where it stands. It writes down a number again and again.' : 'Each dot is a patch of air. Crowded dots mean high pressure. Spread-out dots mean low pressure.'}>
        <svg viewBox={`0 0 ${W} ${H + 80}`} className="snd-air" role="img" aria-label="An animation of air in front of a speaker. Bands of crowded dots travel away from the speaker, with a pressure curve underneath.">
          <rect x={18} y={20} width={22} height={H - 40} rx={3} fill="var(--bg-raised)" stroke="var(--ink)" />
          <path d={`M40 35 L${52 + cone} 10 L${52 + cone} ${H - 10} L40 ${H - 35} Z`} fill="var(--accent-tint)" stroke="var(--ink)" />
          <text x={18} y={H + 4} className="kit-svg-label">speaker</text>
          {Array.from({ length: COLS }, (_, c) => {
            const rest = x0 + c * dx
            const x = rest + A * Math.sin(k * (rest - x0) - phase)
            return Array.from({ length: ROWS }, (_, r) => <circle key={`${c}-${r}`} cx={x} cy={22 + r * ((H - 44) / (ROWS - 1))} r={2.4} fill="var(--ink)" />)
          })}
          {withMic && (
            <g>
              <line x1={micX} x2={micX} y1={20} y2={H - 20} stroke="var(--accent)" strokeWidth={4} strokeLinecap="round" />
              <rect x={micX + 4} y={H / 2 - 14} width={36} height={28} rx={6} fill="var(--bg-raised)" stroke="var(--ink)" />
              <text x={micX - 10} y={H + 4} className="kit-svg-label kit-svg-accent">mic</text>
            </g>
          )}
          <g transform={`translate(0 ${H + 12})`}>
            <line x1={x0} x2={x1} y1={25} y2={25} stroke="var(--rule-soft)" />
            <path d={curve(x => pressureAt(x), x0, x1, 200).map(([x, p], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${(25 - p * 20).toFixed(1)}`).join('')} fill="none" stroke="var(--accent)" strokeWidth={2} />
            <text x={x1} y={58} textAnchor="end" className="kit-svg-label">pressure along the room: high up, low down</text>
          </g>
        </svg>
      </Figure>
      {withMic && (
        <Figure label="What the microphone measured · newest on the right" caption="Each dot is one measurement, called a sample. The line through them is the waveform.">
          <LinePlot x={[0, 1]} y={[-1.2, 1.2]} height={140} series={[{ points: trace, tone: 'soft', width: 1.2, dash: '3 3' }]} stems={stems} label="The pressure measured at the microphone over time, with a dot for each sample." />
        </Figure>
      )}
    </div>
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
        <Waveform samples={word} sampleRate={SR} height={180} view={[t0 - 0.5 / SR, t0 + (N - 0.5) / SR]} tone="accent" playhead={active >= 0 ? t0 + active / SR : undefined} label="Twenty-four samples of the vowel, each a dot on a stem." />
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

function ModelScene() {
  const rows = [
    { what: 'One second', s: 1 },
    { what: 'A four-second sentence', s: 4 },
    { what: "One of Whisper's windows", s: 30 },
  ]
  return (
    <div className="snd-scene">
      <Figure label="How many numbers a sound becomes · 16 000 a second">
        <div className="snd-cards">
          {rows.map(r => (
            <div key={r.what}>
              <span className="label">{r.what}</span>
              <span className="snd-big">{(r.s * SR).toLocaleString('en-US').replace(/,/g, ' ')}</span>
              <br />
              <span className="kit-hint">{r.s} s × 16 000 samples</span>
            </div>
          ))}
        </div>
      </Figure>
      <Figure label="The same three, drawn to scale">
        <LinePlot
          x={[0, 31]}
          y={[-0.5, 2.5]}
          height={110}
          series={rows.map((r, i) => ({ points: [[0, 2 - i], [r.s, 2 - i]] as [number, number][], tone: i === 2 ? ('accent' as const) : ('data' as const), width: 12 }))}
          xTicks={[0, 5, 10, 15, 20, 25, 30].map(v => ({ value: v, label: `${v} s` }))}
          label="Three bars for 1, 4 and 30 seconds of sound. The 30-second bar is thirty times longer than the first."
        />
      </Figure>
      <p className="snd-note">Every speech model in this course starts from this list. The next lessons turn it into a smaller picture: 80 numbers for every 10 ms.</p>
    </div>
  )
}
