import { Funnel, Sigma } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useHello } from '../../../engine/hello'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import {
  AudioSource,
  Controls,
  Figure,
  Matrix,
  PlayButton,
  Segmented,
  Slider,
  Spectrogram,
  Toggle,
  applyFilterbank,
  binFrequency,
  concat,
  fade,
  hzToMel,
  logMel,
  melCenters,
  melFilterbank,
  sine,
  stft,
  toDb,
  usePlayhead,
  useReducedMotion,
  vowel,
  LinePlot,
  curve,
  PipelineRecap,
} from '../../../ui'
import type { AudioSample, SpectrogramData as SpecData } from '../../../ui'
import { SR, hiss, madeUpWord } from '../_shared/audio'
import { Chain, peaks, tileOf } from '../_shared/bench'
import '../_shared/sound.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'predict', 'ears', 'check-ears', 'mel-scale', 'filters', 'one-frame', 'warp', 'check-bands', 'log', 'grid', 'yours', 'recap'] as const
type Scene = (typeof SCENES)[number]

const NFFT = 512
const STFT = { nFft: NFFT, winLength: 400, hop: 160, center: true } as const

const SAMPLES = [
  { id: 'word', label: 'Made-up word', make: madeUpWord },
  { id: 'vowels', label: 'Vowels a-i-u', make: () => concat([vowel({ vowel: 'a', f0: 130, duration: 0.5 }), vowel({ vowel: 'i', f0: 130, duration: 0.5 }), vowel({ vowel: 'u', f0: 130, duration: 0.5 })]) },
  { id: 'hiss', label: 'Hiss', make: () => hiss(1, 4) },
]

const pair = (a: number, b: number) => fade(concat([fade(sine({ freq: a, duration: 0.45, sampleRate: SR, amp: 0.5 }), SR, 0.02), fade(sine({ freq: b, duration: 0.45, sampleRate: SR, amp: 0.5 }), SR, 0.02)]), SR, 0.01)

/** Zero mean and unit spread for each band over time, like `sfs.audio.normalize_features`. */
function normalizePerBand(spec: SpecData): SpecData {
  const n = spec.nFrames
  const bands = spec.nBins
  const out = spec.data.map(col => Float32Array.from(col))
  for (let m = 0; m < bands; m++) {
    let mean = 0
    for (let t = 0; t < n; t++) mean += spec.data[t][m]
    mean /= n
    let v = 0
    for (let t = 0; t < n; t++) v += (spec.data[t][m] - mean) ** 2
    const sd = Math.sqrt(v / Math.max(1, n - 1)) + 1e-5
    for (let t = 0; t < n; t++) out[t][m] = (spec.data[t][m] - mean) / sd
  }
  return { ...spec, data: out }
}

export function MelFeaturesStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const word = useMemo(madeUpWord, [])
  const power = useMemo(() => stft(word, SR, STFT), [word])
  const linDb = useMemo(() => toDb(power, { topDb: 70 }), [power])
  const melPower = useMemo(() => applyFilterbank(power, melFilterbank({ sampleRate: SR, nFft: NFFT, nMels: 80 })), [power])
  const [nMels, setNMels] = useState(20)
  const [band, setBand] = useState(10)
  const [warpView, setWarpView] = useState<'linear' | 'mel'>('mel')
  const [scale, setScale] = useState<'power' | 'log'>('power')
  const hello = useHello()
  const [own, setOwn] = useState<{ samples: Float32Array; id: string; label: string }>(() => ({ samples: word, id: 'hello', label: 'Your hello' }))
  // Read the hello from the hook: it arrives from storage a moment after mount.
  const picked = own.id === 'hello' ? { samples: hello.samples, id: 'hello', label: hello.label } : own
  const [norm, setNorm] = useState(false)

  useEffect(() => {
    const rows = scene === 'problem' ? 257 : scene === 'filters' ? nMels : scene === 'warp' ? (warpView === 'linear' ? 257 : 80) : scene === 'myth' || scene === 'predict' || scene === 'ears' || scene === 'check-ears' || scene === 'mel-scale' ? '—' : 80
    const showsFrames = !['myth', 'predict', 'ears', 'check-ears', 'mel-scale', 'filters', 'one-frame'].includes(scene)
    setReadouts({
      rows,
      fps: showsFrames ? 100 : '—',
      perSecond: showsFrames && typeof rows === 'number' ? rows * 100 : '—',
    })
  }, [scene, nMels, warpView, setReadouts])

  if (scene === 'problem') return <ProblemScene spec={linDb} word={word} />
  if (scene === 'myth' || scene === 'predict') return <EarsScene withSound={false} />
  if (scene === 'ears' || scene === 'check-ears') return <EarsScene withSound />
  if (scene === 'mel-scale') return <MelScaleScene />
  if (scene === 'filters') return <FiltersScene nMels={nMels} setNMels={setNMels} />
  if (scene === 'one-frame') return <OneFrameScene power={power} band={band} setBand={setBand} />
  if (scene === 'warp' || scene === 'check-bands') return <WarpScene linDb={linDb} melPower={melPower} view={warpView} setView={setWarpView} stepIndex={stepIndex} playing={playing} />
  if (scene === 'log') return <LogScene melPower={melPower} scale={scale} setScale={setScale} stepIndex={stepIndex} playing={playing} />
  if (scene === 'grid') return <GridScene word={word} stepIndex={stepIndex} playing={playing} />
  if (scene === 'yours') return <YoursScene own={picked} sources={[{ id: 'hello', label: hello.label, make: () => hello.samples }, ...SAMPLES]} setOwn={setOwn} norm={norm} setNorm={setNorm} />

  return (
    <PipelineRecap
      stepIndex={stepIndex}
      playing={playing}
      here={4}
      label="Sound to features: the whole front end"
      caption="This lesson built the last station. Its output is what a speech model reads."
      stations={[
        { label: 'Air', sub: 'pressure', text: 'Pressure in time.' },
        { label: 'Samples', sub: '16 000 / s', text: '16 000 a second.' },
        { label: 'Frequencies', sub: 'FFT', text: 'Energy per bin, 25 ms.' },
        { label: 'Spectrogram', sub: '100 / s', text: 'A column every 10 ms.' },
        { label: 'Log-mel', sub: '80 bands', text: '80 mel filters, then log.' },
      ]}
    />
  )
}

function ProblemScene({ spec, word }: { spec: SpecData; word: Float32Array }) {
  return (
    <div className="snd-scene">
      <Figure label="Spectrogram · 257 rows, each 31.25 Hz tall" caption="The vowels' detail sits in the bottom rows. The top half, 128 rows, holds only the hiss.">
        <Spectrogram spec={spec} height={185} valueUnit="dB" label="Spectrogram of the made-up word with a linear frequency axis from 0 to 8000 hertz." />
      </Figure>
      <div className="snd-cards">
        <div>
          <span className="label">Rows below 1 000 Hz</span>
          <span className="snd-big">33</span>
        </div>
        <div className="is-on">
          <span className="label">Rows above 4 000 Hz</span>
          <span className="snd-big">128</span>
        </div>
        <div>
          <span className="label">Numbers per second</span>
          <span className="snd-big">25 700</span>
        </div>
      </div>
      <Controls>
        <PlayButton samples={word} sampleRate={SR} label="Play the word" />
      </Controls>
    </div>
  )
}

const PAIRS = [
  { a: 200, b: 300, note: 'A big step' },
  { a: 4000, b: 4100, note: 'Same 100 Hz gap. Hard to hear.' },
  { a: 4000, b: 6000, note: 'Same ratio as 200 to 300' },
]

/** Without sound the pairs show only as bars, so the predict step asks before the learner can listen. */
function EarsScene({ withSound }: { withSound: boolean }) {
  const sounds = useMemo(() => PAIRS.map(p => pair(p.a, p.b)), [])
  return (
    <div className="snd-scene">
      <div className="snd-cards">
        {PAIRS.map((p, i) => (
          <div key={i} className={i === 1 ? 'is-on' : ''}>
            <span className="label">{withSound ? p.note : `Pair ${i + 1}`}</span>
            <span className="snd-big">
              {p.a} → {p.b} Hz
            </span>
            <br />
            <span className="kit-hint">
              gap {p.b - p.a} Hz · ratio {(p.b / p.a).toFixed(3).replace(/\.?0+$/, '')}
            </span>
            {withSound && (
              <div style={{ marginTop: 8 }}>
                <PlayButton samples={sounds[i]} sampleRate={SR} label="Play the pair" />
              </div>
            )}
          </div>
        ))}
      </div>
      <Figure label="The three pairs on a frequency line · 0 to 8 000 Hz" caption={withSound ? 'On a straight Hz line, the first two pairs are the same width. Your ear disagrees.' : 'On a straight Hz line, the first two pairs are the same width.'}>
        <LinePlot
          x={[0, 8000]}
          y={[0, 3]}
          height={130}
          series={PAIRS.map((p, i) => ({ points: [[p.a, 2.5 - i], [p.b, 2.5 - i]] as [number, number][], tone: i === 1 ? 'accent' : 'data', width: 6 }))}
          xTicks={[0, 2000, 4000, 6000, 8000].map(v => ({ value: v, label: `${v / 1000} kHz` }))}
          label="Three tone pairs drawn as bars on a linear frequency line."
        />
      </Figure>
    </div>
  )
}

function MelScaleScene() {
  const [f, setF] = useState(1000)
  const m = hzToMel(f)
  const top = hzToMel(8000)
  return (
    <div className="snd-scene">
      <Figure label="The mel scale · Slaney version, as in sfs" caption="Straight up to 1 000 Hz, then it bends: each doubling of frequency adds the same number of mels.">
        <LinePlot
          x={[0, 8000]}
          y={[0, top * 1.05]}
          height={260}
          series={[{ points: curve(v => hzToMel(v), 0, 8000, 400), tone: 'accent', width: 2.4 }]}
          stems={[{ x: f, y: m, tone: 'data' }]}
          markers={[{ x: 1000, label: '1 000 Hz', tone: 'soft' }]}
          hlines={[{ y: m, tone: 'data', dash: '3 3' }]}
          xTicks={[0, 2000, 4000, 6000, 8000].map(v => ({ value: v, label: `${v / 1000} kHz` }))}
          yTicks={[0, 10, 20, 30, 40].map(v => ({ value: v, label: String(v) }))}
          xLabel="hertz"
          yLabel="mels"
          label="A curve from hertz to mels. It rises in a straight line up to 1000 hertz, then flattens."
        />
      </Figure>
      <div className="snd-cards">
        {PAIRS.slice(0, 2).map(p => (
          <div key={p.a}>
            <span className="label">
              {p.a} → {p.b} Hz
            </span>
            <span className="snd-big">{(hzToMel(p.b) - hzToMel(p.a)).toFixed(2)} mels</span>
          </div>
        ))}
      </div>
      <Controls>
        <Slider label="Frequency" min={0} max={8000} step={50} value={f} onChange={setF} format={v => `${v} Hz = ${hzToMel(v).toFixed(1)} mels`} />
      </Controls>
    </div>
  )
}

const melTicks = [0, 1000, 2000, 4000, 6000, 8000].map(v => ({ value: v, label: v >= 1000 ? `${v / 1000}k` : '0' }))

function FiltersScene({ nMels, setNMels }: { nMels: number; setNMels: (v: number) => void }) {
  const filters = useMemo(() => melFilterbank({ sampleRate: SR, nFft: NFFT, nMels, norm: null }), [nMels])
  const freqs = Array.from({ length: NFFT / 2 + 1 }, (_, k) => binFrequency(k, SR, NFFT))
  const centers = melCenters({ sampleRate: SR, nMels })
  return (
    <div className="snd-scene">
      <Figure label={`${nMels} triangle filters · evenly spaced in mels`} caption={`The first filter is ${(centers[1] - centers[0]).toFixed(0)} Hz from the next. The last two are ${(centers[nMels - 1] - centers[nMels - 2]).toFixed(0)} Hz apart. Every triangle is drawn 1 high; sfs also scales each one down by its width, so wide filters do not count more.`}>
        <LinePlot
          x={[0, 8000]}
          y={[0, 1.1]}
          height={240}
          series={filters.map((row, m) => ({ points: Array.from(row, (w, k) => [freqs[k], w] as [number, number]), tone: m % 2 ? 'data' : 'accent', width: 1.4, fill: true }))}
          xTicks={melTicks}
          xLabel="hertz"
          label={`${nMels} triangular filters. They are narrow and close together at low frequencies, and wide at high frequencies.`}
        />
      </Figure>
      <Controls>
        <Slider label="Number of filters" min={8} max={80} step={4} value={nMels} onChange={setNMels} />
      </Controls>
    </div>
  )
}

function OneFrameScene({ power, band, setBand }: { power: SpecData; band: number; setBand: (v: number) => void }) {
  const frame = 47 // inside the vowel "a"
  const col = power.data[frame]
  const filters = useMemo(() => melFilterbank({ sampleRate: SR, nFft: NFFT, nMels: 80, norm: null }), [])
  const freqs = Array.from({ length: col.length }, (_, k) => binFrequency(k, SR, NFFT))
  const bandValues = filters.map(row => row.reduce((s, w, k) => s + w * col[k], 0))
  const peak = Math.max(...col)
  const peakBand = Math.max(...bandValues)
  const centers = melCenters({ sampleRate: SR, nMels: 80 })
  const w = filters[band]
  return (
    <div className="snd-scene">
      <Figure label={`One frame of the vowel "a" · filter ${band + 1} of 80, centre ${Math.round(centers[band])} Hz`}>
        <LinePlot
          x={[0, 4000]}
          y={[0, 1.05]}
          height={130}
          series={[
            { points: Array.from(col, (v, k) => [freqs[k], v / peak] as [number, number]), tone: 'soft', width: 1.2, fill: true },
            { points: Array.from(w, (v, k) => [freqs[k], v] as [number, number]), tone: 'accent', width: 2 },
          ]}
          xTicks={[0, 1000, 2000, 3000, 4000].map(v => ({ value: v, label: `${v} Hz` }))}
          label="The energy of one frame, shaded, with one triangle filter drawn on top."
        />
      </Figure>
      <Figure label="All 80 filter outputs for this frame · one number per band">
        <LinePlot
          x={[-1, 80]}
          y={[0, 1.05]}
          height={100}
          stems={bandValues.map((v, m) => ({ x: m, y: v / peakBand, tone: m === band ? 'accent' : 'soft' }))}
          xTicks={[0, 20, 40, 60, 79].map(v => ({ value: v, label: `band ${v + 1}` }))}
          label="Eighty bars, one per mel band. The chosen band is marked."
        />
      </Figure>
      <Controls>
        <Slider label="Filter" min={0} max={79} value={band} onChange={setBand} format={m => `${m + 1} · ${Math.round(centers[m])} Hz`} />
      </Controls>
    </div>
  )
}

function WarpScene({ linDb, melPower, view, setView, stepIndex, playing }: { linDb: SpecData; melPower: SpecData; view: 'linear' | 'mel'; setView: (v: 'linear' | 'mel') => void; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 3500 })
  const melDb = useMemo(() => toDb(melPower, { topDb: 70 }), [melPower])
  const shown = reduced ? melDb.nFrames : Math.max(1, Math.ceil(t * melDb.nFrames))
  const linTile = useMemo(() => tileOf(linDb, 32, 16), [linDb])
  const melTile = useMemo(() => tileOf(melDb, 32, 16), [melDb])
  return (
    <div className="snd-scene">
      <Chain
        nodes={[
          { kind: 'tile', data: linTile, label: 'linear', badge: '257 rows' },
          { kind: 'block', tone: 'teal', icon: Funnel, label: '80 filters', active: true },
          { kind: 'tile', data: melTile, label: 'mel', progress: shown / melDb.nFrames, badge: '80 bands', badgeTone: 'teal' },
        ]}
        links={[{ tone: 'amber' }, { tone: 'teal' }]}
        playing={playing}
        stepKey={stepIndex}
        height={172}
        label="The linear spectrogram, 257 rows, passes through 80 teal triangle filters and comes out as a mel spectrogram of 80 bands, built column by column."
      />
      {view === 'linear' ? (
        <Figure label="Before · 257 linear rows">
          <Spectrogram spec={linDb} height={130} highlightFrame={!reduced && shown < melDb.nFrames ? shown - 1 : undefined} valueUnit="dB" label="The linear spectrogram of the word." />
        </Figure>
      ) : (
        <Figure label="After · 80 mel bands, one column at a time">
          <Spectrogram spec={melDb} rows="mel" reveal={shown} height={130} valueUnit="dB" label="The mel spectrogram of the word, built one column at a time. The vowels now fill most of the height." />
        </Figure>
      )}
      <Controls>
        <Segmented
          label="Show"
          value={view}
          onChange={setView}
          options={[
            { value: 'linear', label: 'Linear' },
            { value: 'mel', label: 'Mel' },
          ]}
        />
      </Controls>
    </div>
  )
}

function LogScene({ melPower, scale, setScale, stepIndex, playing }: { melPower: SpecData; scale: 'power' | 'log'; setScale: (v: 'power' | 'log') => void; stepIndex: number; playing: boolean }) {
  const logged = useMemo(() => ({ ...melPower, data: melPower.data.map(col => col.map(v => Math.log(v + 1e-6))) }), [melPower])
  const sorted = useMemo(() => melPower.data.flatMap(col => Array.from(col)).sort((a, b) => a - b), [melPower])
  const decades = Math.floor(Math.log10(sorted[sorted.length - 1] / Math.max(sorted[Math.floor(sorted.length / 2)], 1e-12)))
  const plainTile = useMemo(() => tileOf(melPower, 32, 16), [melPower])
  const logTile = useMemo(() => tileOf(logged, 32, 16), [logged])
  const on = scale === 'log'
  return (
    <div className="snd-scene">
      <Chain
        nodes={[
          { kind: 'tile', data: plainTile, label: 'mel energy', badge: `loudest ×10${sup(decades)}`, badgeTone: 'amber' },
          { kind: 'block', tone: on ? 'green' : 'sand', icon: Sigma, label: on ? 'log, on' : 'log, off', active: on },
          { kind: 'tile', data: on ? logTile : plainTile, label: on ? 'log-mel' : 'unchanged', badge: on ? 'quiet parts show' : undefined, badgeTone: 'green' },
        ]}
        links={[{ tone: 'teal' }, { tone: on ? 'green' : 'teal' }]}
        playing={playing}
        stepKey={stepIndex}
        height={138}
        label={on ? 'The mel energy goes through the log block, which is on: the quiet parts show in the output.' : 'The log block is off: the mel energy passes through unchanged, and only a few loud cells show.'}
      />
      <Figure>
        <Spectrogram spec={scale === 'power' ? melPower : logged} rows="mel" height={112} valueUnit={scale === 'power' ? '' : 'log'} label={scale === 'power' ? 'The mel spectrogram on a plain scale. Nearly everything is dark except a few loud cells.' : 'The mel spectrogram after the logarithm. Vowels and hiss are both clear.'} />
      </Figure>
      <Controls>
        <Segmented
          label="Scale"
          value={scale}
          onChange={setScale}
          options={[
            { value: 'power', label: 'Energy' },
            { value: 'log', label: 'Log of energy' },
          ]}
        />
      </Controls>
    </div>
  )
}

const sup = (n: number) => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)])

const thousands = (n: number) => n.toLocaleString('en-US').replace(/,/g, '\u00a0')

function GridScene({ word, stepIndex, playing }: { word: Float32Array; stepIndex: number; playing: boolean }) {
  const mel = useMemo(() => logMel(word, SR), [word])
  const ribbon = useMemo(() => peaks(word, 60), [word])
  const melTile = useMemo(() => tileOf(mel, 32, 16), [mel])
  // Frames 24 to 35 cross from the hiss into the vowel "a". Bands 20 to 27 sit around 780 to 1 050 Hz.
  const f0 = 24
  const b0 = 20
  const patch = Array.from({ length: 8 }, (_, r) => Array.from({ length: 12 }, (_, c) => mel.data[f0 + c][b0 + 7 - r]))
  return (
    <div className="snd-scene">
      <Chain
        nodes={[
          { kind: 'ribbon', samples: ribbon, label: 'the word', badge: `${thousands(word.length)} samples`, badgeTone: 'blue' },
          { kind: 'tile', data: melTile, label: 'log-mel', badge: `${thousands(mel.nFrames * 80)} numbers`, badgeTone: 'green' },
          { kind: 'model', label: 'model' },
        ]}
        links={[{ tone: 'blue' }, { tone: 'green' }]}
        playing={playing}
        stepKey={stepIndex}
        height={140}
        label={`${(word.length / SR).toFixed(2)} seconds of sound, ${word.length} samples, become ${mel.nFrames * 80} log-mel numbers, which go into the model.`}
      />
      <Figure>
        <Matrix data={patch} rowLabels={Array.from({ length: 8 }, (_, r) => `band ${b0 + 8 - r}`)} colLabels={Array.from({ length: 12 }, (_, c) => String(f0 + c + 1))} showValues format={v => v.toFixed(0)} cellSize={16} label="A table of log-mel values: 8 bands by 12 frames, across the change from hiss to vowel." />
      </Figure>
    </div>
  )
}

function YoursScene({ own, sources, setOwn, norm, setNorm }: { own: { samples: Float32Array; id: string; label: string }; sources: AudioSample[]; setOwn: (o: { samples: Float32Array; id: string; label: string }) => void; norm: boolean; setNorm: (v: boolean) => void }) {
  const mel = useMemo(() => logMel(own.samples, SR), [own.samples])
  const shown = useMemo(() => (norm ? normalizePerBand(mel) : mel), [mel, norm])
  return (
    <div className="snd-scene">
      <AudioSource samples={sources} selected={own.id} onChange={(samples, s) => setOwn({ samples, ...s })} sampleRate={SR} />
      <Figure label={`${own.label} · ${mel.nFrames} frames × 80 bands`} caption={norm ? 'Each band now has an average of 0 and a spread of 1. Loud and quiet recordings look alike.' : 'Raw log-mel values. A louder recording shifts every cell up.'}>
        <Spectrogram spec={shown} rows="mel" height={240} valueUnit={norm ? '' : 'log'} label={`Log-mel features of ${own.label}.`} />
      </Figure>
      <Controls>
        <PlayButton samples={own.samples} sampleRate={SR} />
        <Toggle label="Normalise each band" checked={norm} onChange={setNorm} />
      </Controls>
    </div>
  )
}
