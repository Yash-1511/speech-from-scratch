import { useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, PlayButton, Segmented, Slider, Spectrogram, Toggle, Waveform, fade, stft, toDb, LinePlot, curve, PipelineRecap } from '../../../ui'
import { SR, madeUpWord, quantize, reconstruct, snrDb } from '../_shared/audio'
import { SamplerLine } from '../_shared/bench'
import '../_shared/sound.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'predict', 'rate', 'nyquist', 'check-nyquist', 'hear-alias', 'bits', 'hear-bits', 'model', 'check-filter', 'recap'] as const
type Scene = (typeof SCENES)[number]

/** Sample rates the learner can pick for the 1 kHz tone. */
const TONE_RATES = [16000, 8000, 4000, 3000, 2500, 2200, 1800, 1500, 1200]
/** Sample rates for the whistle. Each is a whole number of hertz the browser can play back after reconstruction. */
const WHISTLE_RATES = [16000, 12000, 8000, 6000, 4000, 3000]
const TONE = 1000
const VIEW_S = 0.005

export function SamplingStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [rateIdx, setRateIdx] = useState(0)
  const [nyqRate, setNyqRate] = useState(8000)
  const [nyqTone, setNyqTone] = useState(3000)
  const [whistleIdx, setWhistleIdx] = useState(2)
  const [filtered, setFiltered] = useState(false)
  const [bitsView, setBitsView] = useState(3)
  const [bits, setBits] = useState(4)

  const rate = scene === 'problem' ? 1200 : scene === 'myth' ? 3000 : scene === 'nyquist' ? nyqRate : scene === 'hear-alias' ? WHISTLE_RATES[whistleIdx] : scene === 'rate' ? TONE_RATES[rateIdx] : 16000
  const bitsShown = scene === 'bits' ? bitsView : scene === 'hear-bits' ? bits : scene === 'model' || scene === 'check-filter' || scene === 'recap' ? 16 : null

  useEffect(() => {
    setReadouts({
      sr: rate,
      nyquist: rate / 2,
      bits: bitsShown ?? '—',
      levels: bitsShown ? 2 ** bitsShown : '—',
    })
  }, [rate, bitsShown, setReadouts])

  const live = { playing, stepIndex }

  if (scene === 'problem') return <ToneScene {...live} rate={1200} caption="The dots sit on the fast wave. They also fit a slow wave, and the slow wave is what the computer plays back." />

  // The myth step shows a rate where fewer dots still trace the tone, so the belief looks right.
  if (scene === 'myth') return <ToneScene {...live} rate={3000} caption={toneVerdict(3000)} />

  if (scene === 'predict' || scene === 'check-nyquist') return <ToneScene {...live} rate={16000} caption={toneVerdict(16000)} />

  if (scene === 'rate') {
    const r = TONE_RATES[rateIdx]
    return (
      <div className="snd-scene">
        <ToneScene {...live} compact rate={r} caption={toneVerdict(r)} />
        <Controls>
          <Slider label="Sample rate" min={0} max={TONE_RATES.length - 1} value={rateIdx} onChange={setRateIdx} format={i => `${TONE_RATES[i].toLocaleString('en-US').replace(',', ' ')} Hz`} />
        </Controls>
      </div>
    )
  }

  if (scene === 'nyquist') return <NyquistScene rate={nyqRate} setRate={setNyqRate} tone={nyqTone} setTone={setNyqTone} />

  if (scene === 'hear-alias') return <WhistleScene {...live} rate={WHISTLE_RATES[whistleIdx]} idx={whistleIdx} setIdx={setWhistleIdx} filtered={filtered} setFiltered={setFiltered} />

  if (scene === 'bits') return <BitsScene bits={bitsView} setBits={setBitsView} />

  if (scene === 'hear-bits') return <HearBits bits={bits} setBits={setBits} />

  if (scene === 'model' || scene === 'check-filter') return <ModelScene />

  return (
    <PipelineRecap
      stepIndex={stepIndex}
      playing={playing}
      here={1}
      label="Sound to features: this lesson is the second station"
      caption="Sampling decides what the rest of the pipeline can ever see."
      stations={[
        { label: 'Air', sub: 'pressure', text: 'Smooth pressure in time.' },
        { label: 'Samples', sub: '16 000 / s', text: '16 bits each; keeps up to 8 kHz.' },
        { label: 'Frequencies', sub: 'FFT', text: 'Lesson 3: which pitches.' },
        { label: 'Spectrogram', sub: '100 / s', text: 'Lesson 4: pitch over time.' },
        { label: 'Log-mel', sub: '80 bands', text: 'Lesson 5: what a model reads.' },
      ]}
    />
  )
}

/** The frequency you hear after sampling a tone of `f` Hz at `fs` samples a second. */
export function aliasOf(f: number, fs: number) {
  const r = f % fs
  return Math.min(r, fs - r)
}

function toneVerdict(r: number) {
  const heard = aliasOf(TONE, r)
  if (r >= 2 * TONE * 1.5) return `${(r / TONE).toFixed(0)} samples per wave. The dots trace the tone well.`
  if (heard === TONE) return `Only ${(r / TONE).toFixed(1)} samples per wave, but still more than two. The tone survives.`
  if (heard === 0) return 'Exactly one sample per wave. Every dot sits at the same height, so the tone vanishes.'
  return `Fewer than two samples per wave. The dots now describe a ${Math.round(heard)} Hz wave instead.`
}

/** A 1 kHz tone, its samples at `rate`, and the wave those samples describe. */
function ToneScene({ rate, caption, playing, stepIndex, compact = false }: { rate: number; caption: string; playing: boolean; stepIndex: number; compact?: boolean }) {
  const truth = curve(t => Math.sin(2 * Math.PI * TONE * t + 0.4), 0, VIEW_S, 800)
  const n = Math.floor(VIEW_S * rate) + 1
  const stems = Array.from({ length: n }, (_, i) => {
    const t = i / rate
    return { x: t, y: Math.sin(2 * Math.PI * TONE * t + 0.4) }
  })
  const heard = aliasOf(TONE, rate)
  // What a sound card rebuilds from the dots: a sum of sinc curves over many samples on each side.
  const rebuilt = curve(t => sincSum(t, rate), 0, VIEW_S, 600)
  const same = heard === TONE
  return (
    <div className="snd-scene">
      <SamplerLine
        input={`${fmtHz(TONE)} Hz in`}
        rate={`${fmtHz(rate)} / s · ${(rate / TONE).toFixed(1)} per wave`}
        output={`${Math.round(heard)} Hz out`}
        outputTone={same ? 'blue' : 'violet'}
        playing={playing}
        stepKey={stepIndex}
        height={compact ? 125 : 135}
        label={`A ${TONE} hertz tone goes into a sampler that measures it ${rate} times a second, ${(rate / TONE).toFixed(1)} samples per wave. The speaker plays back ${Math.round(heard)} hertz.`}
      />
      <Figure caption={caption}>
        <LinePlot
          x={[0, VIEW_S]}
          y={[-1.25, 1.25]}
          height={compact ? 140 : 170}
          series={[
            { points: truth, tone: 'soft', width: 1.2, dash: '4 3' },
            { points: rebuilt, tone: same ? 'accent' : 'data', width: 2.4 },
          ]}
          stems={stems}
          xTicks={[0, 1, 2, 3, 4, 5].map(v => ({ value: v / 1000, label: `${v} ms` }))}
          yTicks={[-1, 0, 1].map(v => ({ value: v, label: String(v) }))}
          label={`A 1000 hertz tone drawn dashed, with dots where it is sampled at ${rate} hertz, and a solid line for the wave the dots describe, at ${Math.round(heard)} hertz.`}
        />
      </Figure>
    </div>
  )
}

const fmtHz = (v: number) => v.toLocaleString('en-US').replace(',', ' ')

function sincSum(t: number, rate: number) {
  const c = Math.round(t * rate)
  let s = 0
  for (let k = c - 80; k <= c + 80; k++) {
    const tk = k / rate
    const v = Math.sin(2 * Math.PI * TONE * tk + 0.4)
    const d = (t - tk) * rate
    const w = 0.5 + 0.5 * Math.cos((Math.PI * d) / 81)
    s += v * (d === 0 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d)) * w
  }
  return s
}

function NyquistScene({ rate, setRate, tone, setTone }: { rate: number; setRate: (v: number) => void; tone: number; setTone: (v: number) => void }) {
  const heard = aliasOf(tone, rate)
  const fold = curve(f => aliasOf(f, rate), 0, 8000, 800)
  return (
    <div className="snd-scene">
      <Figure label={`Sample rate ${rate.toLocaleString('en-US').replace(',', ' ')} Hz · Nyquist frequency ${(rate / 2).toLocaleString('en-US').replace(',', ' ')} Hz`} caption={tone * 2 === rate ? `${tone} Hz is exactly the Nyquist frequency, the limit. Two samples per wave only just catch it; if they land on the zero crossings, the tone vanishes.` : heard === tone ? `${tone} Hz is below the Nyquist frequency, so you hear it as it is.` : `${tone} Hz is above the Nyquist frequency. It folds back and you hear ${Math.round(heard)} Hz.`}>
        <LinePlot
          x={[0, 8000]}
          y={[0, 8000]}
          height={260}
          bands={[{ from: rate / 2, to: 8000, tone: 'data', label: 'folds back' }]}
          series={[
            { points: [[0, 0], [8000, 8000]], tone: 'soft', dash: '4 3', width: 1 },
            { points: fold, tone: 'accent', width: 2.4 },
          ]}
          stems={[{ x: tone, y: heard, tone: 'data' }]}
          markers={[{ x: rate / 2, label: 'Nyquist', tone: 'accent' }]}
          xTicks={[0, 2000, 4000, 6000, 8000].map(v => ({ value: v, label: `${v / 1000} kHz` }))}
          yTicks={[0, 2000, 4000, 6000, 8000].map(v => ({ value: v, label: `${v / 1000} kHz` }))}
          xLabel="tone you play"
          yLabel="tone you hear"
          label={`A chart of the tone you hear against the tone you play. It rises along the diagonal up to the Nyquist frequency of ${rate / 2} hertz, then folds back down.`}
        />
      </Figure>
      <Controls>
        <Slider label="Tone you play" min={100} max={8000} step={50} value={tone} onChange={setTone} unit="Hz" />
        <Slider label="Sample rate" min={2000} max={16000} step={500} value={rate} onChange={setRate} unit="Hz" />
      </Controls>
    </div>
  )
}

/**
 * A whistle that rises from 100 Hz to 7 500 Hz, sampled at `fs`. With
 * `filtered` the whistle stops at the Nyquist frequency, the way a low-pass
 * filter before the sampler would stop it.
 */
function whistle(fs: number, filtered: boolean) {
  const T = 3
  const f0 = 100
  const f1 = 7500
  const n = Math.round(T * fs)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / fs
    const f = f0 + ((f1 - f0) * t) / T
    if (filtered && f > fs / 2 - 100) continue
    out[i] = 0.6 * Math.sin(2 * Math.PI * (f0 * t + ((f1 - f0) * t * t) / (2 * T)))
  }
  return out
}

function WhistleScene({ rate, idx, setIdx, filtered, setFiltered, playing, stepIndex }: { rate: number; idx: number; setIdx: (i: number) => void; filtered: boolean; setFiltered: (v: boolean) => void; playing: boolean; stepIndex: number }) {
  const sound = useMemo(() => fade(reconstruct(whistle(rate, filtered), rate), SR, 0.02), [rate, filtered])
  const spec = useMemo(() => toDb(stft(sound, SR, { nFft: 512, winLength: 400, hop: 160, center: true }), { topDb: 60 }), [sound])
  return (
    <div className="snd-scene">
      <SamplerLine
        input="100 → 7 500 Hz"
        rate={`${fmtHz(rate)} / s`}
        output={rate === 16000 || filtered ? `up to ${fmtHz(Math.min(7500, rate / 2))} Hz` : `folds at ${fmtHz(rate / 2)} Hz`}
        outputTone={rate === 16000 || filtered ? 'blue' : 'violet'}
        filter={filtered}
        playing={playing}
        stepKey={stepIndex}
        height={92}
        label={`A rising whistle goes through a low-pass filter that is ${filtered ? 'on' : 'off'}, into a sampler at ${rate} hertz, and out of a speaker.`}
      />
      <Figure label={`Rising whistle, 100 to 7 500 Hz · sampled at ${rate.toLocaleString('en-US').replace(',', ' ')} Hz`}>
        <Spectrogram spec={spec} height={190} valueUnit="dB" label={`Spectrogram of the whistle after sampling at ${rate} hertz. Above half the sample rate its line folds back downward.`} />
      </Figure>
      <Controls>
        <Slider label="Sample rate" min={0} max={WHISTLE_RATES.length - 1} value={idx} onChange={setIdx} format={i => `${WHISTLE_RATES[i].toLocaleString('en-US').replace(',', ' ')} Hz`} />
        <Toggle label="Low-pass filter before sampling" checked={filtered} onChange={setFiltered} />
        <PlayButton samples={sound} sampleRate={SR} label="Play the whistle" />
      </Controls>
    </div>
  )
}

function BitsScene({ bits, setBits }: { bits: number; setBits: (v: number) => void }) {
  const levels = 2 ** bits
  const f = (t: number) => 0.92 * Math.sin(2 * Math.PI * t) * (0.6 + 0.4 * Math.cos(2 * Math.PI * 2 * t))
  const N = 40
  const pts = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N
    return { t, v: f(t), q: quantize(Float32Array.of(f(t)), bits)[0] }
  })
  const step = 2 / levels
  const levelLines = bits <= 5 ? Array.from({ length: levels }, (_, i) => ({ y: -1 + i * step, tone: 'rule' as const, dash: '2 4' })) : []
  return (
    <div className="snd-scene">
      <Figure label={`${bits} bits · ${levels} allowed values between -1 and 1`} caption={bits <= 3 ? 'Every dot must jump to the nearest allowed value. The steps are coarse, and the shape is lost.' : bits <= 6 ? 'More levels: the steps get smaller and hug the real wave.' : 'With this many levels the steps are too small to see.'}>
        <LinePlot
          x={[0, 1]}
          y={[-1.1, 1.1]}
          height={260}
          hlines={levelLines}
          series={[
            { points: curve(f, 0, 1, 400), tone: 'soft', dash: '4 3', width: 1.2 },
            { points: pts.map(p => [p.t, p.q] as [number, number]), tone: 'accent', width: 2, steps: true },
          ]}
          stems={pts.map(p => ({ x: p.t, y: p.q }))}
          yTicks={[-1, 0, 1].map(v => ({ value: v, label: String(v) }))}
          label={`A smooth wave, dashed, and its samples rounded to ${levels} levels, drawn as a staircase.`}
        />
      </Figure>
      <Controls>
        <Slider label="Bit depth" min={1} max={8} value={bits} onChange={setBits} format={b => `${b} bits = ${2 ** b} levels`} />
      </Controls>
    </div>
  )
}

function HearBits({ bits, setBits }: { bits: number; setBits: (v: number) => void }) {
  const word = useMemo(madeUpWord, [])
  const q = useMemo(() => quantize(word, bits), [word, bits])
  const err = useMemo(() => q.map((v, i) => v - word[i]), [q, word])
  const snr = snrDb(word, q)
  const [which, setWhich] = useState<'q' | 'err'>('q')
  return (
    <div className="snd-scene">
      <Figure label={`The word at ${bits} bits`}>
        <Waveform samples={q} sampleRate={SR} height={130} tone="accent" label={`Waveform of the word with each sample rounded to ${2 ** bits} levels.`} />
      </Figure>
      <Figure label="What the rounding added · the quantisation noise" caption={`The signal is ${snr.toFixed(0)} dB louder than the noise. Each extra bit adds about 6 dB.`}>
        <Waveform samples={err} sampleRate={SR} height={90} label="The difference between the rounded word and the original: a quiet hiss." />
      </Figure>
      <Controls>
        <Slider label="Bit depth" min={2} max={16} value={bits} onChange={setBits} format={b => `${b} bits`} />
        <Segmented
          label="Play"
          value={which}
          onChange={setWhich}
          options={[
            { value: 'q', label: 'Rounded word' },
            { value: 'err', label: 'Only the noise' },
          ]}
        />
        <PlayButton samples={which === 'q' ? q : err} sampleRate={SR} />
      </Controls>
    </div>
  )
}

function ModelScene() {
  const word = useMemo(madeUpWord, [])
  // Halve the rate the careful way (filter, then sample), then rebuild at 16 kHz to compare.
  const at8k = useMemo(() => reconstruct(lowRate(word, 2), 8000), [word])
  const specA = useMemo(() => toDb(stft(word, SR, { nFft: 512, winLength: 400, hop: 160, center: true }), { topDb: 70 }), [word])
  const specB = useMemo(() => toDb(stft(at8k, SR, { nFft: 512, winLength: 400, hop: 160, center: true }), { topDb: 70 }), [at8k])
  return (
    <div className="snd-scene">
      <div className="snd-pair">
        <Figure label="Sampled at 16 000 Hz" caption="The hiss reaches up to 8 000 Hz.">
          <Spectrogram spec={specA} height={220} valueUnit="dB" label="Spectrogram of the word at 16 kilohertz. The hiss fills the top half." />
        </Figure>
        <Figure label="Sampled at 8 000 Hz" caption="Everything above 4 000 Hz is gone, including most of the hiss.">
          <Spectrogram spec={specB} height={220} valueUnit="dB" label="Spectrogram of the same word sampled at 8 kilohertz. The top half is empty." />
        </Figure>
      </div>
      <PlayRow a={word} b={at8k} />
    </div>
  )
}

function PlayRow({ a, b }: { a: Float32Array; b: Float32Array }) {
  return (
    <Controls>
      <PlayButton samples={a} sampleRate={SR} label="Play at 16 000 Hz" />
      <PlayButton samples={b} sampleRate={SR} label="Play at 8 000 Hz" />
    </Controls>
  )
}

/** Low-pass the signal below the new Nyquist frequency with a windowed sinc, then keep every `factor`-th sample. */
function lowRate(x: Float32Array, factor: number) {
  const taps = 64
  const cutoff = 0.9 / factor
  const h = Array.from({ length: 2 * taps + 1 }, (_, i) => {
    const d = i - taps
    const sinc = d === 0 ? 1 : Math.sin(Math.PI * cutoff * d) / (Math.PI * cutoff * d)
    return cutoff * sinc * (0.5 + 0.5 * Math.cos((Math.PI * d) / (taps + 1)))
  })
  const out = new Float32Array(Math.floor(x.length / factor))
  for (let j = 0; j < out.length; j++) {
    let s = 0
    const c = j * factor
    for (let k = -taps; k <= taps; k++) s += (x[c + k] ?? 0) * h[k + taps]
    out[j] = s
  }
  return out
}
