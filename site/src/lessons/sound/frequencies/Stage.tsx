import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, PlayButton, Segmented, Slider, Spectrum, Waveform, binFrequency, fade, spectrum, sumOfSines, usePlayhead, useReducedMotion, vowel, type SinePart, LinePlot, curve, PipelineRecap } from '../../../ui'
import { SR } from '../_shared/audio'
import '../_shared/sound.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'sine', 'add', 'check-sum', 'build', 'predict', 'probe', 'fft', 'check-fft', 'vowel', 'recap'] as const
type Scene = (typeof SCENES)[number]

const START: SinePart[] = [
  { freq: 220, amp: 0.8 },
  { freq: 550, amp: 0.5 },
  { freq: 1200, amp: 0.3 },
]
const VIEW = 0.02
const N_SHOW = 4096
const F_MAX = 2000
/** The predict step holds the test sine here, between the starting sines; the probe step starts here too. */
const PREDICT_PROBE = 300

const built = (parts: SinePart[]) => sumOfSines(parts.filter(p => p.amp > 0), 1, SR)

/**
 * The spectrum of a 1-second sound, as amplitudes. A Hann window halves the
 * height of a peak, and the FFT adds up N/2 copies, so dividing the magnitude
 * by N/4 gives back the amplitude of each sine.
 */
export function amplitudes(x: Float32Array, nFft: number) {
  const n = Math.min(x.length, nFft)
  return Array.from(spectrum(x.subarray(0, n), { nFft }), v => (4 * v) / n)
}

/** The tallest local peaks of a spectrum, as { freq, amp }, sorted by frequency. */
export function findPeaks(amps: number[], nFft: number, count: number, minAmp = 0.05) {
  const found: SinePart[] = []
  for (let k = 1; k < amps.length - 1; k++) {
    if (!(amps[k] > amps[k - 1] && amps[k] >= amps[k + 1] && amps[k] > minAmp)) continue
    // A Hann peak is close to a parabola in log scale: fit one through three bins to find the true top.
    const [a, b, c] = [Math.log(amps[k - 1]), Math.log(amps[k]), Math.log(amps[k + 1])]
    const shift = (0.5 * (a - c)) / (a - 2 * b + c)
    found.push({ freq: binFrequency(k + shift, SR, nFft), amp: Math.exp(b - 0.25 * (a - c) * shift) })
  }
  return found.sort((a, b) => b.amp - a.amp).slice(0, count).sort((a, b) => a.freq - b.freq)
}

export function FrequenciesStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [parts, setParts] = useState<SinePart[]>(START)
  const [probe, setProbe] = useState(PREDICT_PROBE)
  const [voice, setVoice] = useState<'a' | 'i' | 'u'>('a')
  const sound = useMemo(() => built(parts), [parts])

  useEffect(() => {
    const sines = scene === 'problem' || scene === 'myth' || scene === 'vowel' ? '—' : scene === 'sine' ? 1 : parts.filter(p => p.amp > 0).length
    const fft = scene === 'fft' || scene === 'check-fft'
    setReadouts({
      sines,
      nfft: fft ? N_SHOW : scene === 'vowel' ? 2048 : '—',
      bin: fft ? Number((SR / N_SHOW).toFixed(2)) : scene === 'vowel' ? Number((SR / 2048).toFixed(2)) : '—',
    })
  }, [scene, parts, setReadouts])

  if (scene === 'problem' || scene === 'myth') return <ProblemScene />
  if (scene === 'sine') return <SineScene stepIndex={stepIndex} playing={playing} />
  if (scene === 'add' || scene === 'check-sum') return <AddScene parts={START} stepIndex={stepIndex} playing={playing} />
  if (scene === 'build') return <BuildScene parts={parts} setParts={setParts} sound={sound} />
  if (scene === 'predict') return <ProbeScene parts={parts} probe={PREDICT_PROBE} />
  if (scene === 'probe') return <ProbeScene parts={parts} probe={probe} setProbe={setProbe} />
  if (scene === 'fft' || scene === 'check-fft') return <FftScene parts={parts} sound={sound} stepIndex={stepIndex} playing={playing} />
  if (scene === 'vowel') return <VowelScene voice={voice} setVoice={setVoice} />

  return (
    <PipelineRecap
      stepIndex={stepIndex}
      playing={playing}
      here={2}
      label="Sound to features: this lesson is the third station"
      caption="The FFT turns a list of samples into a list of frequencies."
      stations={[
        { label: 'Air', sub: 'pressure', text: 'A wave of pressure.' },
        { label: 'Samples', sub: '16 000 / s', text: 'Measured 16 000 times a second.' },
        { label: 'Frequencies', sub: 'FFT', text: 'Which sines, at which strength, add up to the sound.' },
        { label: 'Spectrogram', sub: '100 / s', text: 'Lesson 4: the FFT of many short windows.' },
        { label: 'Log-mel', sub: '80 bands', text: 'Lesson 5: the picture a model reads.' },
      ]}
    />
  )
}

function ProblemScene() {
  const s = useMemo(() => vowel({ vowel: 'a', f0: 140, duration: 1 }), [])
  return (
    <div className="snd-scene">
      <Figure label="The vowel &quot;a&quot; · 1 s" caption="From far away you see only loud and quiet.">
        <Waveform samples={s} sampleRate={SR} height={100} label="Waveform of a one-second vowel." />
      </Figure>
      <Figure label="The same vowel · 30 ms" caption="Zoomed in, one shape repeats about every 7 ms. What is that shape made of?">
        <Waveform samples={s} sampleRate={SR} height={190} view={[0.4, 0.43]} tone="accent" label="Thirty milliseconds of the vowel. A bumpy shape repeats about four times." />
      </Figure>
      <Controls>
        <PlayButton samples={s} sampleRate={SR} label="Play the vowel" />
      </Controls>
    </div>
  )
}

/** A point going round a circle traces a sine wave as time moves on. */
function SineScene({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const turns = reduced ? 0.3 : t * 3
  const angle = turns * 2 * Math.PI
  const W = 640
  const H = 200
  const cx = 100
  const cy = H / 2
  const r = 70
  const x0 = 200
  const pxPerTurn = 140
  const px = cx + r * Math.cos(angle)
  const py = cy - r * Math.sin(angle)
  // Newest value at the left, older values move right.
  const trace = Array.from({ length: 240 }, (_, i) => {
    const back = (i / 240) * ((W - x0) / pxPerTurn)
    return [x0 + back * pxPerTurn, cy - r * Math.sin(angle - back * 2 * Math.PI)] as const
  })
  const tone = useMemo(() => fade(sumOfSines([{ freq: 330, amp: 0.6 }], 1, SR), SR, 0.02), [])
  return (
    <div className="snd-scene">
      <Figure label="A sine wave · one turn of the circle is one wave" caption="The height of the point, drawn over time, is a sine wave. Turns per second is its frequency. The radius is its amplitude.">
        <svg viewBox={`0 0 ${W} ${H}`} className="snd-air" role="img" aria-label="A point turning around a circle. Its height, traced to the right over time, draws a sine wave.">
          <line x1={x0} x2={W} y1={cy} y2={cy} stroke="var(--rule-soft)" />
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--rule)" />
          <line x1={cx} y1={cy} x2={px} y2={py} stroke="var(--ink-soft)" />
          <line x1={px} y1={py} x2={x0} y2={py} stroke="var(--accent)" strokeDasharray="3 3" />
          <path d={trace.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('')} fill="none" stroke="var(--accent)" strokeWidth={2.2} />
          <circle cx={px} cy={py} r={5} fill="var(--accent)" />
          <line x1={x0 + 2} x2={x0 + pxPerTurn - 2} y1={H - 10} y2={H - 10} stroke="var(--ink-soft)" />
          <text x={x0 + pxPerTurn / 2} y={H - 14} textAnchor="middle" className="kit-svg-label">one wave</text>
          <text x={cx + 4} y={cy - r / 2} className="kit-svg-label">amplitude</text>
        </svg>
      </Figure>
      <Controls>
        <PlayButton samples={tone} sampleRate={SR} label="Play a 330 Hz sine" />
        <p className="kit-hint">A single sine sounds like a pure whistle.</p>
      </Controls>
    </div>
  )
}

const sinePoints = (p: SinePart, n = 500) => curve(t => p.amp * Math.sin(2 * Math.PI * p.freq * t), 0, VIEW, n)
const sumPoints = (parts: SinePart[], n = 700) => curve(t => parts.reduce((s, p) => s + p.amp * Math.sin(2 * Math.PI * p.freq * t), 0), 0, VIEW, n)
const msTicks = [0, 5, 10, 15, 20].map(v => ({ value: v / 1000, label: `${v} ms` }))

function AddScene({ parts, stepIndex, playing }: { parts: SinePart[]; stepIndex: number; playing: boolean }) {
  const t = usePlayhead({ key: stepIndex, playing, duration: 4500 })
  const shown = Math.min(parts.length, 1 + Math.floor(t * parts.length * 1.0001))
  const total = parts.reduce((s, p) => s + p.amp, 0)
  return (
    <div className="snd-scene">
      {parts.map((p, i) => (
        <Figure key={i} label={`Sine ${i + 1} · ${p.freq} Hz · amplitude ${p.amp}`}>
          <LinePlot x={[0, VIEW]} y={[-1, 1]} height={62} series={[{ points: sinePoints(p), tone: i < shown ? 'data' : 'rule', width: 1.6 }]} label={`A sine wave at ${p.freq} hertz.`} />
        </Figure>
      ))}
      <Figure label={`Their sum, sample by sample · ${shown} of ${parts.length} added`} caption="At every moment, add the three heights. The result looks nothing like a sine, yet it is only three sines.">
        <LinePlot x={[0, VIEW]} y={[-total, total]} height={140} series={[{ points: sumPoints(parts.slice(0, shown)), tone: 'accent', width: 2 }]} xTicks={msTicks} label="The sum of the sine waves added so far." />
      </Figure>
    </div>
  )
}

function BuildScene({ parts, setParts, sound }: { parts: SinePart[]; setParts: (p: SinePart[]) => void; sound: Float32Array }) {
  const total = Math.max(0.2, parts.reduce((s, p) => s + p.amp, 0))
  const set = (i: number, patch: { freq?: number; amp?: number }) => setParts(parts.map((p, j) => (j === i ? { ...p, ...patch } : p)))
  const playable = useMemo(() => fade(Float32Array.from(sound, v => (v / total) * 0.8), SR, 0.02), [sound, total])
  return (
    <div className="snd-scene">
      <Figure label="Your sound · the first 20 ms" caption="Every slider changes one sine. The sum changes shape, but it is always just these three added up.">
        <LinePlot x={[0, VIEW]} y={[-total, total]} height={170} series={[...parts.map(p => ({ points: sinePoints(p, 300), tone: 'rule' as const, width: 1 })), { points: sumPoints(parts), tone: 'accent', width: 2.2 }]} xTicks={msTicks} label="The three sine waves, faint, and their sum, strong." />
      </Figure>
      <div className="snd-partials">
        {parts.map((p, i) => (
          <div key={i}>
            <span className="label">Sine {i + 1}</span>
            <Slider label="Frequency" min={50} max={2000} step={10} value={p.freq} onChange={v => set(i, { freq: v })} unit="Hz" />
            <Slider label="Amplitude" min={0} max={1} step={0.05} value={p.amp} onChange={v => set(i, { amp: v })} format={v => v.toFixed(2)} />
          </div>
        ))}
      </div>
      <Controls>
        <PlayButton samples={playable} sampleRate={SR} label="Play your sound" />
        <button type="button" className="kit-btn" onClick={() => setParts(START)}>
          Reset
        </button>
      </Controls>
    </div>
  )
}

/**
 * Multiply the sound by a test sine and average. A sine in the sound at the
 * test frequency lines up with it and the average stays large. Every other
 * sine drifts in and out of step and averages to about zero.
 */
/** Without `setProbe` the product, its average and the slider stay hidden, so the predict step does not give the answer away. */
function ProbeScene({ parts, probe, setProbe }: { parts: SinePart[]; probe: number; setProbe?: (v: number) => void }) {
  const total = Math.max(0.2, parts.reduce((s, p) => s + p.amp, 0))
  const signal = (t: number) => parts.reduce((s, p) => s + p.amp * Math.sin(2 * Math.PI * p.freq * t), 0)
  const test = (t: number) => Math.sin(2 * Math.PI * probe * t)
  // Score over 0.2 s, with a sine and a cosine probe so the start time of each wave does not matter.
  const score = useMemo(() => {
    let re = 0
    let im = 0
    const n = 3200
    for (let i = 0; i < n; i++) {
      const t = i / SR
      const x = signal(t)
      re += x * Math.sin(2 * Math.PI * probe * t)
      im += x * Math.cos(2 * Math.PI * probe * t)
    }
    return (2 * Math.hypot(re, im)) / n
  }, [parts, probe])
  const match = parts.find(p => Math.abs(p.freq - probe) < 5 && p.amp > 0)
  return (
    <div className="snd-scene">
      <Figure label={`Your sound and a ${probe} Hz test sine · 20 ms`}>
        <LinePlot x={[0, VIEW]} y={[-total, total]} height={80} series={[{ points: curve(signal, 0, VIEW, 600), tone: 'ink', width: 1.6 }, { points: curve(t => test(t) * total * 0.6, 0, VIEW, 600), tone: 'data', width: 1.4, dash: '4 3' }]} label="Your sound, and a dashed test sine." />
      </Figure>
      {setProbe && (
        <>
          <Figure label="Sound × test sine" caption={match ? 'The test sine matches one of your sines. The product stays mostly above zero, so its average is large.' : 'No match. The product swings above and below zero equally, so its average is close to zero.'}>
            <LinePlot x={[0, VIEW]} y={[-total, total]} height={80} series={[{ points: curve(t => signal(t) * test(t), 0, VIEW, 600), tone: 'accent', width: 1.6, fill: true }]} hlines={[{ y: 0, tone: 'soft' }]} yTicks={[{ value: 0, label: '0' }]} xTicks={msTicks} label="The product of the sound and the test sine, shaded." />
          </Figure>
          <div className="snd-cards">
            <div className={match ? 'is-on' : ''}>
              <span className="label">Average of the product · how much {probe} Hz is in the sound</span>
              <span className="snd-big">{score.toFixed(2)}</span>
            </div>
          </div>
          <Controls>
            <Slider label="Test frequency" min={50} max={2000} step={10} value={probe} onChange={setProbe} unit="Hz" hint={`Your sines: ${parts.filter(p => p.amp > 0).map(p => `${p.freq} Hz`).join(', ')}. Try them and the gaps.`} />
          </Controls>
        </>
      )}
    </div>
  )
}

function FftScene({ parts, sound, stepIndex, playing }: { parts: SinePart[]; sound: Float32Array; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const sweep = usePlayhead({ key: stepIndex, playing, duration: 5000 })
  const amps = useMemo(() => amplitudes(sound, N_SHOW), [sound])
  const nShow = Math.floor((F_MAX / SR) * N_SHOW) + 1
  const reach = reduced ? F_MAX : sweep * F_MAX
  const points: [number, number][] = []
  for (let k = 0; k < nShow; k++) {
    const f = binFrequency(k, SR, N_SHOW)
    if (f > reach) break
    points.push([f, amps[k]])
  }
  const live = parts.filter(p => p.amp > 0)
  const peaks = findPeaks(amps, N_SHOW, live.length).filter(p => p.freq <= reach)
  return (
    <div className="snd-scene">
      <Figure label={`FFT of your sound · ${N_SHOW} samples · 0 to 2 000 Hz`} caption="The FFT tests every frequency at once, one bin every 3.9 Hz. Each sine you added becomes one peak.">
        <LinePlot
          x={[0, F_MAX]}
          y={[0, 1.05]}
          height={240}
          series={[{ points, tone: 'accent', width: 1.8, fill: true }]}
          markers={[...peaks.map(p => ({ x: p.freq, label: `${Math.round(p.freq)} Hz`, tone: 'accent' as const })), ...(reach < F_MAX ? [{ x: reach, tone: 'soft' as const, dash: '1 3' }] : [])]}
          xTicks={[0, 500, 1000, 1500, 2000].map(v => ({ value: v, label: `${v} Hz` }))}
          yTicks={[0, 0.5, 1].map(v => ({ value: v, label: v.toFixed(1) }))}
          xLabel="frequency"
          yLabel="amplitude"
          label="The spectrum of your sound. One peak stands at the frequency of each sine, with height equal to its amplitude."
        />
      </Figure>
      <table className="snd-compare">
        <thead>
          <tr>
            <th>You put in</th>
            <th>The FFT found</th>
          </tr>
        </thead>
        <tbody>
          {live.map((p, i) => {
            const near = peaks.find(q => Math.abs(q.freq - p.freq) < 10)
            return (
              <tr key={i}>
                <td>
                  {p.freq} Hz at {p.amp.toFixed(2)}
                </td>
                <td className={near ? 'is-good' : ''}>{near ? `${Math.round(near.freq)} Hz at ${near.amp.toFixed(2)}` : '…'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function VowelScene({ voice, setVoice }: { voice: 'a' | 'i' | 'u'; setVoice: (v: 'a' | 'i' | 'u') => void }) {
  const s = useMemo(() => vowel({ vowel: voice, f0: 140, duration: 1 }), [voice])
  const spec = useMemo(() => spectrum(s.subarray(4000, 4000 + 2048), { nFft: 2048 }), [s])
  return (
    <div className="snd-scene">
      <Figure label={`The vowel "${voice}" · spectrum of 2 048 samples`} caption="A voice is a stack of sines at 140, 280, 420 Hz and up: whole-number multiples of the pitch. The mouth makes some of them louder, and that pattern tells the vowels apart.">
        <Spectrum values={spec} sampleRate={SR} nFft={2048} fMax={4000} peaks={3} height={240} label={`Spectrum of the vowel ${voice}: evenly spaced peaks, with the loudest ones in groups that depend on the vowel.`} />
      </Figure>
      <Controls>
        <Segmented
          label="Vowel"
          value={voice}
          onChange={setVoice}
          options={[
            { value: 'a', label: '"a"' },
            { value: 'i', label: '"i"' },
            { value: 'u', label: '"u"' },
          ]}
        />
        <PlayButton samples={s} sampleRate={SR} label="Play" />
      </Controls>
    </div>
  )
}
