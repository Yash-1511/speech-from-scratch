import { useEffect, useMemo, useState } from 'react'
import { useHello } from '../../../engine/hello'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import {
  AudioSource,
  Controls,
  Figure,
  FrameStrip,
  PlayButton,
  Segmented,
  Slider,
  Spectrogram,
  Spectrum,
  Waveform,
  logMel,
  nextPow2,
  range,
  spectrum,
  stft,
  toDb,
  usePlayhead,
  useReducedMotion,
} from '../../../ui'
import { MELODY_PARTS, SAMPLES, SR, melody, melodyWithTaps } from './sounds'
import { peaks, tileOf } from '../_shared/bench'
import { StftMachine } from './Machine'
import './spectrograms.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'window', 'fft', 'stack', 'check-samples', 'read', 'myth', 'predict', 'tradeoff', 'check-taps', 'yours', 'model', 'recap'] as const
type Scene = (typeof SCENES)[number]

const WIN = 400
const HOP = 160
const NFFT = 512
const WIN_S = WIN / SR
const WINDOW_CHOICES = [4, 8, 16, 32, 64, 128]
/** The predict step shows the taps at 32 ms with the slider held back; the try step starts there too. */
const PREDICT_WIN_INDEX = 3

const readoutsFor = (scene: Scene, winMs: number) => {
  if (scene === 'problem') return { sr: 16000, window: '—', hop: '—', fps: '—', bins: '—' }
  if (scene === 'predict') return readoutsFor('tradeoff', WINDOW_CHOICES[PREDICT_WIN_INDEX])
  if (scene === 'check-taps') return readoutsFor('tradeoff', WINDOW_CHOICES[0])
  if (scene === 'tradeoff') return { sr: 16000, window: winMs, hop: 10, fps: 100, bins: nextPow2(Math.round((winMs / 1000) * SR)) / 2 + 1 }
  if (scene === 'model' || scene === 'recap') return { sr: 16000, window: 25, hop: 10, fps: 100, bins: 80 }
  return { sr: 16000, window: 25, hop: 10, fps: 100, bins: 257 }
}

export function SpectrogramStage({ stepIndex, playing }: StageProps) {
  const scene = SCENES[stepIndex] ?? 'problem'
  const reduced = useReducedMotion()
  const setReadouts = useReadouts()

  const sound = useMemo(melody, [])
  const duration = sound.length / SR
  const spec = useMemo(() => toDb(stft(sound, SR, { nFft: NFFT, winLength: WIN, hop: HOP }), { topDb: 70 }), [sound])

  const [manualStart, setManualStart] = useState<number | null>(null)
  const [winIndex, setWinIndex] = useState(PREDICT_WIN_INDEX)
  const hello = useHello()
  const [own, setOwn] = useState<{ samples: Float32Array; id: string; label: string }>(() => ({ samples: sound, id: 'hello', label: 'Your hello' }))
  // Read the hello from the hook: it arrives from storage a moment after mount.
  const picked = own.id === 'hello' ? { samples: hello.samples, id: 'hello', label: hello.label } : own
  const [ownAxis, setOwnAxis] = useState<'linear' | 'mel'>('linear')
  const [playPos, setPlayPos] = useState<number | null>(null)
  const winMs = WINDOW_CHOICES[winIndex]

  useEffect(() => setReadouts(readoutsFor(scene, winMs)), [scene, winMs, setReadouts])
  useEffect(() => setPlayPos(null), [scene])

  const sweep = usePlayhead({ key: stepIndex, playing, duration: scene === 'stack' ? 4000 : 6000, loop: scene !== 'stack' })
  const autoStart = reduced ? 0.55 : sweep * (duration - WIN_S)
  const winStart = manualStart ?? autoStart
  const frameSamples = sound.subarray(Math.round(winStart * SR), Math.round(winStart * SR) + WIN)
  const frameSpectrum = useMemo(() => spectrum(frameSamples, { nFft: NFFT }), [frameSamples])
  const ribbon = useMemo(() => peaks(sound, 70), [sound])
  const tile = useMemo(() => tileOf(spec, 44, 14, Math.round((2500 / SR) * NFFT)), [spec])
  const machine = {
    samples: ribbon,
    at: winStart / duration,
    playing,
    stepKey: stepIndex,
    label: 'A blue 25 millisecond window on the sound ribbon feeds the green FFT block, which turns it into one column of the spectrogram.',
  }
  const windowSlider = (
    <Controls>
      <Slider label="Window position" min={0} max={duration - WIN_S} step={0.005} value={winStart} onChange={setManualStart} format={v => `${Math.round(v * 1000)} ms`} />
      {manualStart !== null && !reduced && (
        <button type="button" className="kit-btn" onClick={() => setManualStart(null)}>
          Slide by itself again
        </button>
      )}
    </Controls>
  )

  if (scene === 'problem') {
    return (
      <div className="sg-scene">
        <Figure label="Waveform · 1.95 s · 31 200 samples">
          <Waveform samples={sound} sampleRate={SR} height={190} zoomable playhead={playPos ?? undefined} label="Waveform of a short tune: three notes and then a chord. The shape changes, but the notes cannot be read from it." />
        </Figure>
        <Controls>
          <PlayButton samples={sound} sampleRate={SR} label="Play the tune" onPosition={setPlayPos} />
          <p className="kit-hint">Zoom in with the magnifier button. The wiggles get finer, but they never name a note.</p>
        </Controls>
      </div>
    )
  }

  // The samples check shows the window figure once answered: 25 ms, 400 samples.
  if (scene === 'window' || scene === 'check-samples') {
    return (
      <div className="sg-scene">
        <StftMachine {...machine} upto="fft" height={162} />
        <Figure label={`Inside the window · ${Math.round(winStart * 1000)} to ${Math.round((winStart + WIN_S) * 1000)} ms · 400 samples`}>
          <Waveform samples={sound} sampleRate={SR} height={110} view={[winStart, winStart + WIN_S]} tone="accent" label="The 400 samples inside the window, zoomed in." />
        </Figure>
        {windowSlider}
      </div>
    )
  }

  if (scene === 'fft') {
    return (
      <div className="sg-scene">
        <StftMachine {...machine} upto="fft" height={154} />
        <Figure label="Frequencies in this window · 0 to 2 500 Hz · bins 31.25 Hz wide">
          <Spectrum values={frameSpectrum} sampleRate={SR} nFft={NFFT} fMax={2500} peaks={3} height={132} label="Bar chart of energy per frequency for the current window. The tallest bars are the notes playing." />
        </Figure>
        {windowSlider}
      </div>
    )
  }

  if (scene === 'stack') {
    const shown = reduced ? spec.nFrames : Math.max(1, Math.ceil(sweep * spec.nFrames))
    const frame = shown - 1
    return (
      <div className="sg-scene">
        <StftMachine {...machine} at={(frame * HOP) / SR / duration} upto="stack" tile={tile} progress={shown / spec.nFrames} height={200} />
        <Figure label={`Spectrogram · window ${shown} of ${spec.nFrames} · each column is one window`} caption="Stronger colour means more energy.">
          <Spectrogram spec={spec} fMax={2500} reveal={shown} highlightFrame={reduced ? undefined : frame} height={180} valueUnit="dB" label="A spectrogram building up one column at a time as the window moves." />
        </Figure>
      </div>
    )
  }

  // The myth step leans on the crisp flat lines at 25 ms; the predict and try steps then test it.
  if (scene === 'read' || scene === 'myth') {
    return (
      <div className="sg-scene">
        <Figure label="Spectrogram · hover to read any cell" caption="Each note is a line at its pitch, with fainter overtones above it. The chord is two lines at once.">
          <div className="sg-parts" aria-hidden="true">
            {MELODY_PARTS.map(p => (
              <span key={p.label} style={{ left: `${(p.start / duration) * 100}%`, width: `${((p.end - p.start) / duration) * 100}%` }}>
                {p.label}
              </span>
            ))}
          </div>
          <Spectrogram spec={spec} fMax={2500} height={300} valueUnit="dB" label="Spectrogram of the tune. Three notes appear as horizontal lines that step upward, then a chord shows two lines together." />
        </Figure>
      </div>
    )
  }

  if (scene === 'predict') return <Tradeoff winIndex={PREDICT_WIN_INDEX} />

  if (scene === 'tradeoff') return <Tradeoff winIndex={winIndex} setWinIndex={setWinIndex} />

  if (scene === 'check-taps') return <Tradeoff winIndex={0} />

  if (scene === 'yours') {
    return (
      <div className="sg-scene">
        <AudioSource samples={[{ id: 'hello', label: hello.label, make: () => hello.samples }, ...SAMPLES]} selected={own.id} onChange={(samples, s) => setOwn({ samples, ...s })} sampleRate={SR} />
        <Figure label={`${picked.label} · ${(picked.samples.length / SR).toFixed(2)} s`}>
          <Waveform samples={picked.samples} sampleRate={SR} height={80} playhead={playPos ?? undefined} label={`Waveform of ${picked.label}.`} />
        </Figure>
        <OwnSpectrogram samples={picked.samples} axis={ownAxis} />
        <Controls>
          <PlayButton samples={picked.samples} sampleRate={SR} onPosition={setPlayPos} />
          <Segmented
            label="Frequency axis"
            value={ownAxis}
            onChange={setOwnAxis}
            options={[
              { value: 'linear', label: 'Linear Hz' },
              { value: 'mel', label: 'Mel spaced' },
            ]}
          />
        </Controls>
      </div>
    )
  }

  if (scene === 'model') return <ModelView samples={picked.samples} label={picked.label} />

  return <Recap stepIndex={stepIndex} playing={playing} samples={ribbon} tile={tile} />
}

/** Without `setWinIndex` the slider and the verdict stay hidden, so the predict step does not give the answer away. */
function Tradeoff({ winIndex, setWinIndex }: { winIndex: number; setWinIndex?: (i: number) => void }) {
  const sound = useMemo(melodyWithTaps, [])
  const winMs = WINDOW_CHOICES[winIndex]
  const winLength = Math.round((winMs / 1000) * SR)
  const nFft = Math.max(64, nextPow2(winLength))
  const spec = useMemo(() => toDb(stft(sound, SR, { nFft, winLength, hop: HOP, center: true }), { topDb: 60 }), [sound, nFft, winLength])
  const binHz = SR / nFft
  return (
    <div className="sg-scene">
      <Figure label={`Window ${winMs} ms · rows ${binHz.toFixed(binHz < 100 ? 1 : 0)} Hz apart`} caption="The tune now has three short taps on top. Watch the taps (thin vertical lines) and the notes (flat lines).">
        <Spectrogram spec={spec} fMax={2500} height={240} valueUnit="dB" label={`Spectrogram with a ${winMs} millisecond window.`} />
      </Figure>
      {setWinIndex && (
        <>
          <Controls>
            <Slider label="Window length" min={0} max={WINDOW_CHOICES.length - 1} value={winIndex} onChange={setWinIndex} format={i => `${WINDOW_CHOICES[i]} ms`} />
          </Controls>
          <div className="sg-verdict" aria-live="polite">
            <p>
              <span className="label">Time</span> {winMs <= 8 ? 'Sharp. Each tap is a thin line.' : winMs <= 32 ? 'Good. The taps are still clear.' : 'Blurred. The taps smear sideways.'}
            </p>
            <p>
              <span className="label">Frequency</span> {winMs <= 8 ? 'Blurred. The notes melt into thick bands.' : winMs <= 32 ? 'Good. Each note is its own line.' : 'Sharp. Notes and overtones are thin lines.'}
            </p>
          </div>
        </>
      )}
    </div>
  )
}

function OwnSpectrogram({ samples, axis }: { samples: Float32Array; axis: 'linear' | 'mel' }) {
  const spec = useMemo(() => toDb(stft(samples, SR, { nFft: NFFT, winLength: WIN, hop: HOP, center: true }), { topDb: 70 }), [samples])
  return (
    <Figure label="Spectrogram · 25 ms windows every 10 ms">
      <Spectrogram spec={spec} axis={axis} height={170} valueUnit="dB" label="Spectrogram of the chosen sound, from 0 to 8000 hertz." />
    </Figure>
  )
}

function ModelView({ samples, label }: { samples: Float32Array; label: string }) {
  const mel = useMemo(() => logMel(samples, SR), [samples])
  const [lo, hi] = range(mel)
  const first = mel.data.slice(0, 24).map((col, i) => {
    const mean = col.reduce((s, v) => s + v, 0) / col.length
    return { label: String(i + 1), value: hi > lo ? (mean - lo) / (hi - lo) : 0 }
  })
  return (
    <div className="sg-scene">
      <Figure label={`Log-mel features · ${label} · ${mel.nFrames} frames × 80 bands`} caption={`${mel.nFrames} × 80 = ${(mel.nFrames * 80).toLocaleString('en-US')} numbers. This grid is the input to a speech model.`}>
        <Spectrogram spec={mel} rows="mel" height={260} valueUnit="log" label="Log-mel spectrogram with 80 bands. Low frequencies get more rows than high ones." />
      </Figure>
      <FrameStrip frames={first} caption="The first 24 frames, 10 ms apart · shade = average energy" cellWidth={22} label="The first 24 frames of the features, one cell per 10 milliseconds." />
    </div>
  )
}

const STATIONS = [
  { label: 'Sound', sub: '16 000 / s' },
  { label: 'Windows', sub: '25 ms' },
  { label: 'FFT', sub: '257 bins' },
  { label: 'Stack', sub: '100 / s' },
  { label: 'Log-mel', sub: '80 bands' },
]

function Recap({ stepIndex, playing, samples, tile }: { stepIndex: number; playing: boolean; samples: number[]; tile: number[][] }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000, loop: true })
  const active = reduced ? -1 : Math.floor(t * STATIONS.length)
  return (
    <div className="sg-scene sg-recap">
      <StftMachine samples={samples} at={reduced ? 0.5 : t} upto="mel" tile={tile} playing={playing} stepKey={stepIndex} height={170} label="The pipeline from sound to features: the sound ribbon, a 25 millisecond window, the FFT, the spectrogram, and the log-mel block." />
      <ol className="sg-stations">
        {STATIONS.map((s, i) => (
          <li key={s.label} className={i === active ? 'is-active' : ''}>
            <span className="label">{s.label}</span> {STATION_TEXT[i]}
          </li>
        ))}
      </ol>
    </div>
  )
}

const STATION_TEXT = [
  'Pressure measured 16\u00a0000 times a second.',
  'Cut 25 ms pieces, one every 10 ms.',
  'Energy per frequency for each piece.',
  'Columns side by side: a spectrogram.',
  'Group into 80 mel bands and take the log.',
]
