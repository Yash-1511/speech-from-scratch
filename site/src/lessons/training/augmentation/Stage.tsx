import { AudioLines, EyeOff, Gauge, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AudioSource, Controls, Figure, PlayButton, Slider, Spectrogram, Toggle, useReducedMotion, usePlayhead } from '../../../ui'
import { SR, utterance } from '../../encoders/_shared/sounds'
import { SFS_DEFAULTS, addNoise, applyMasks, drawMasks, maskedShare, normalizedLogMel, speedPerturb, tileData, type SpecAugmentConfig } from '../_shared/augment'
import { LineMachine, type Leg, type Station } from '../_shared/line'
import '../_shared/training.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'freq', 'time', 'specaug', 'check-masks', 'guess', 'noise', 'speed', 'epochs', 'check-test', 'yours', 'recap'] as const
type Scene = (typeof SCENES)[number]

type Feats = ReturnType<typeof normalizedLogMel>

const RANGE: [number, number] = [-2.5, 2.5]
/** The predict step: noise so quiet it barely shows, before the learner lowers the SNR. */
const quiet = (w: Float32Array) => addNoise(w, 30)
const melSpec = (spec: Feats, label: string, height = 220) => <Spectrogram spec={spec} rows="mel" range={RANGE} height={height} valueUnit="σ" label={label} />

interface Line {
  speed?: string
  noise?: string
  mask?: string
  /** What the model sees, drawn on the tile. */
  feats: Feats
  model?: string
  playing: boolean
  stepKey: unknown
  height?: number
}

/**
 * The augmentation line: the training clip runs through speed, noise and
 * SpecAugment stations to the model. A station that is off is faded and the
 * clip passes it unchanged; from the first station that is on, the packets are
 * violet, an augmented clip.
 */
function AugLine({ speed, noise, mask, feats, model, playing, stepKey, height = 150 }: Line) {
  const tile = useMemo(() => tileData(feats), [feats])
  const on = [false, Boolean(speed), Boolean(noise), Boolean(mask), false, false]
  const stations: Station[] = [
    { kind: 'cyl', label: 'training clip', tone: 'blue', icon: AudioLines, level: 0.7, w: 1.4, h: 1.1 },
    { kind: 'block', label: 'speed', tone: 'amber', icon: Gauge, on: on[1], dim: !on[1], badge: speed, badgeTone: 'amber' },
    { kind: 'block', label: 'noise', tone: 'orange', icon: Volume2, on: on[2], dim: !on[2], badge: noise, badgeTone: 'orange' },
    { kind: 'block', label: 'SpecAugment', tone: 'violet', icon: EyeOff, on: on[3], dim: !on[3], badge: mask, badgeTone: 'violet' },
    { kind: 'spec', label: 'model input', data: tile, w: 2, d: 1.2 },
    { kind: 'model', label: 'model', tone: 'sand', on: true, badge: model, w: 1.6, d: 1.6 },
  ]
  const legs: Leg[] = stations.slice(1).map((_, i) => {
    const changed = on.slice(0, i + 1).some(Boolean)
    return { tone: changed ? 'violet' : 'blue', packets: 2, shape: i >= 3 ? 'square' : 'dot' }
  })
  return <LineMachine stations={stations} legs={legs} step={2.5} playing={playing} stepKey={stepKey} height={height} label={`The training clip passes speed (${speed ?? 'off'}), noise (${noise ?? 'off'}) and SpecAugment (${mask ?? 'off'}) on its way to the model.`} />
}

export function AugmentationStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const clean = useMemo(() => utterance().samples, [])
  const feats = useMemo(() => normalizedLogMel(clean, SR), [clean])

  const [cfg, setCfg] = useState<SpecAugmentConfig>(SFS_DEFAULTS)
  const [seed, setSeed] = useState(1)
  const [snr, setSnr] = useState(10)
  const [speed, setSpeed] = useState(1.1)
  const [masked, setMasked] = useState(0)
  const [state, setState] = useState({ snr: '—', speed: '1.0×' })

  useEffect(() => setReadouts({ masked: Math.round(masked * 100), snr: state.snr, speed: state.speed }), [masked, state, setReadouts])
  useEffect(() => {
    if (scene === 'problem' || scene === 'myth' || scene === 'guess' || scene === 'noise' || scene === 'speed' || scene === 'recap') setMasked(0)
    setState({ snr: scene === 'noise' ? `${snr} dB` : scene === 'guess' ? '30 dB' : '—', speed: scene === 'speed' ? `${speed.toFixed(2)}×` : '1.0×' })
  }, [scene, snr, speed])

  const line = { playing, stepKey: stepIndex }

  // The myth leans on the clean, complete picture: every detail present.
  if (scene === 'problem' || scene === 'myth') return <Problem feats={feats} clean={clean} {...line} />
  if (scene === 'guess') return <Wave clean={clean} make={quiet} label="White noise at 30 dB SNR" noise="30 dB" {...line} />

  if (scene === 'freq' || scene === 'time') return <OneKind feats={feats} kind={scene} {...line} onShare={setMasked} />
  if (scene === 'specaug' || scene === 'check-masks') return <Live feats={feats} cfg={cfg} setCfg={setCfg} seed={seed} setSeed={setSeed} onShare={setMasked} {...line} />
  if (scene === 'noise')
    return (
      <Wave clean={clean} make={w => addNoise(w, snr)} label={`White noise at ${snr} dB SNR`} noise={`${snr} dB`} {...line}>
        <Slider label="Signal-to-noise ratio" min={-5} max={30} value={snr} onChange={setSnr} unit="dB" />
      </Wave>
    )
  if (scene === 'speed')
    return (
      <Wave clean={clean} make={w => speedPerturb(w, speed)} label={`Played at ${speed.toFixed(2)}× speed`} speed={`${speed.toFixed(2)}×`} {...line}>
        <Slider label="Speed" min={0.8} max={1.2} step={0.05} value={speed} onChange={setSpeed} format={v => `${v.toFixed(2)}×`} />
      </Wave>
    )
  if (scene === 'epochs' || scene === 'check-test') return <Epochs feats={feats} cfg={cfg} {...line} />
  if (scene === 'yours') return <Yours cfg={cfg} onShare={setMasked} {...line} />
  return <Recap feats={feats} clean={clean} {...line} />
}

function useEpoch(stepKey: unknown, playing: boolean, n = 3) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: n * 1800, loop: true })
  return reduced ? n - 1 : Math.min(n - 1, Math.floor(t * n))
}

function Problem({ feats, clean, playing, stepKey }: { feats: Feats; clean: Float32Array; playing: boolean; stepKey: unknown }) {
  const epoch = useEpoch(stepKey, playing)
  return (
    <div className="tr-scene">
      <AugLine feats={feats} model={`epoch ${epoch + 1} · same clip`} playing={playing} stepKey={stepKey} height={120} />
      <div className="tr-side">
        <Figure label="One training clip · log-mel, normalised · clean studio sound">{melSpec(feats, 'Normalised log-mel features of a clean training clip.', 110)}</Figure>
        <PlayButton samples={clean} sampleRate={SR} label="Play" />
      </div>
    </div>
  )
}

function OneKind({ feats, kind, playing, stepKey, onShare }: { feats: Feats; kind: 'freq' | 'time'; playing: boolean; stepKey: unknown; onShare: (s: number) => void }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepKey, playing, duration: 6000, loop: true })
  const [extra, setExtra] = useState(0)
  const seed = (reduced ? 4 : 1 + Math.floor(t * 4)) + extra * 4
  const cfg = kind === 'freq' ? { ...SFS_DEFAULTS, timeMasks: 0 } : { ...SFS_DEFAULTS, freqMasks: 0 }
  const masks = useMemo(() => drawMasks(feats.nFrames, feats.nBins, cfg, seed), [feats, seed, kind])
  const out = useMemo(() => applyMasks(feats, masks), [feats, masks])
  const share = maskedShare(feats.nFrames, feats.nBins, masks)
  useEffect(() => onShare(share), [share, onShare])
  const spans = kind === 'freq' ? masks.freq.map(([f0, w]) => `bands ${f0} to ${f0 + w - 1}`) : [`${masks.time.filter(m => m[1] > 0).length} spans of up to ${Math.floor(0.05 * feats.nFrames)} frames`]
  return (
    <div className="tr-scene">
      <AugLine feats={out} mask={kind === 'freq' ? '2 bands' : '10 spans'} playing={playing} stepKey={stepKey} height={120} />
      <Figure label={kind === 'freq' ? `${cfg.freqMasks} frequency masks · up to ${cfg.freqWidth} bands each · draw ${seed}` : `${cfg.timeMasks} time masks · each up to 5% of the clip · draw ${seed}`}>
        {melSpec(out, kind === 'freq' ? 'Features with horizontal bands masked.' : 'Features with vertical spans masked.', 128)}
      </Figure>
      <Controls>
        <button type="button" className="kit-btn" onClick={() => setExtra(e => e + 1)}>
          Draw again
        </button>
        <span className="kit-hint" aria-live="polite">
          Masked now: {spans.join(' and ')}.
        </span>
      </Controls>
    </div>
  )
}

function Live({ feats, cfg, setCfg, seed, setSeed, onShare, playing, stepKey }: { feats: Feats; cfg: SpecAugmentConfig; setCfg: (c: SpecAugmentConfig) => void; seed: number; setSeed: (s: number) => void; onShare: (s: number) => void; playing: boolean; stepKey: unknown }) {
  const masks = useMemo(() => drawMasks(feats.nFrames, feats.nBins, cfg, seed), [feats, cfg, seed])
  const out = useMemo(() => applyMasks(feats, masks), [feats, masks])
  const share = maskedShare(feats.nFrames, feats.nBins, masks)
  useEffect(() => onShare(share), [share, onShare])
  const set = (k: keyof SpecAugmentConfig) => (v: number) => setCfg({ ...cfg, [k]: v })
  return (
    <div className="tr-scene">
      <AugLine feats={out} mask={`${Math.round(share * 100)}% masked`} playing={playing} stepKey={stepKey} height={110} />
      <div className="tr-side">
        <Figure label={`SpecAugment · draw ${seed}`}>{melSpec(out, 'Features with SpecAugment masks applied using the chosen settings.', 120)}</Figure>
        <div className="tr-buttons is-column">
          <button type="button" className="kit-btn" onClick={() => setSeed(seed + 1)}>
            New masks
          </button>
          <button type="button" className="kit-btn" onClick={() => setCfg(SFS_DEFAULTS)}>
            sfs defaults
          </button>
        </div>
      </div>
      <div className="tr-tight">
        <Controls>
          <Slider label="Freq. masks" min={0} max={4} value={cfg.freqMasks} onChange={set('freqMasks')} />
          <Slider label="Band width" min={0} max={40} value={cfg.freqWidth} onChange={set('freqWidth')} unit="bands" />
          <Slider label="Time masks" min={0} max={20} value={cfg.timeMasks} onChange={set('timeMasks')} />
          <Slider label="Max span" min={0} max={20} value={Math.round(cfg.timeWidth * 100)} onChange={v => setCfg({ ...cfg, timeWidth: v / 100 })} format={v => `${v}%`} />
        </Controls>
      </div>
    </div>
  )
}

function Wave({ clean, make, label, noise, speed, playing, stepKey, children }: { clean: Float32Array; make: (w: Float32Array) => Float32Array; label: string; noise?: string; speed?: string; playing: boolean; stepKey: unknown; children?: ReactNode }) {
  const out = useMemo(() => make(clean), [clean, make])
  const feats = useMemo(() => normalizedLogMel(out, SR), [out])
  const ref = useMemo(() => normalizedLogMel(clean, SR), [clean])
  return (
    <div className="tr-scene">
      <AugLine feats={feats} noise={noise} speed={speed} playing={playing} stepKey={stepKey} height={110} />
      <div className="tr-row">
        <Figure label={`Original · ${(clean.length / SR).toFixed(2)} s`}>{melSpec(ref, 'Features of the original clip.', 106)}</Figure>
        <Figure label={`${label} · ${(out.length / SR).toFixed(2)} s`}>{melSpec(feats, `Features after the change: ${label}.`, 106)}</Figure>
      </div>
      <Controls>
        <PlayButton samples={clean} sampleRate={SR} label="Play original" />
        <PlayButton samples={out} sampleRate={SR} label="Play changed" />
        {children}
      </Controls>
    </div>
  )
}

const EPOCH_SPEED = [0.9, 1.1, 1.0]
const EPOCH_SNR = [12, 6, 18]

function Epochs({ feats, cfg, playing, stepKey }: { feats: Feats; cfg: SpecAugmentConfig; playing: boolean; stepKey: unknown }) {
  const epoch = useEpoch(stepKey, playing, 4)
  const draws = useMemo(() => [11, 12, 13].map(s => applyMasks(feats, drawMasks(feats.nFrames, feats.nBins, cfg, s))), [feats, cfg])
  const shown = epoch < 3 ? draws[epoch] : feats
  const test = epoch === 3
  return (
    <div className="tr-scene">
      <AugLine feats={shown} speed={test ? undefined : `${EPOCH_SPEED[epoch].toFixed(1)}×`} noise={test ? undefined : `${EPOCH_SNR[epoch]} dB`} mask={test ? undefined : `draw ${epoch + 1}`} model={test ? 'test time' : `epoch ${epoch + 1}`} playing={playing} stepKey={stepKey} height={120} />
      <div className="tr-row is-4">
        {draws.map((d, i) => (
          <div key={i} className={`tr-pick${epoch === i ? ' is-active' : ''}`}>
            <Figure label={`Training, epoch ${i + 1}`}>{melSpec(d, `The clip as the model sees it in epoch ${i + 1}, with fresh masks.`, 110)}</Figure>
          </div>
        ))}
        <div className={`tr-pick${test ? ' is-active' : ''}`}>
          <Figure label="Test time · no augmentation">{melSpec(feats, 'The same clip without masks, as used at test time.', 110)}</Figure>
        </div>
      </div>
      <p className="kit-hint">Speed and noise are drawn again too. At test time every station is off.</p>
    </div>
  )
}

const MAKE_SAMPLES = [{ id: 'utt', label: 'Made-up speech', make: () => utterance().samples }]

function Yours({ cfg, onShare, playing, stepKey }: { cfg: SpecAugmentConfig; onShare: (s: number) => void; playing: boolean; stepKey: unknown }) {
  const [own, setOwn] = useState<{ samples: Float32Array; id: string }>(() => ({ samples: utterance().samples, id: 'utt' }))
  const [useNoise, setUseNoise] = useState(true)
  const [useSpeed, setUseSpeed] = useState(false)
  const [useMask, setUseMask] = useState(true)
  const [seed, setSeed] = useState(21)
  const wave = useMemo(() => {
    let w = own.samples
    if (useSpeed) w = speedPerturb(w, 1.1)
    if (useNoise) w = addNoise(w, 10, seed)
    return w
  }, [own, useNoise, useSpeed, seed])
  const feats = useMemo(() => normalizedLogMel(wave, SR), [wave])
  const masks = useMemo(() => (useMask ? drawMasks(feats.nFrames, feats.nBins, cfg, seed) : { freq: [], time: [] }), [feats, cfg, seed, useMask])
  const out = useMemo(() => applyMasks(feats, masks), [feats, masks])
  const share = maskedShare(feats.nFrames, feats.nBins, masks)
  useEffect(() => onShare(share), [share, onShare])
  return (
    <div className="tr-scene">
      <AudioSource samples={MAKE_SAMPLES} selected={own.id} onChange={(samples, s) => setOwn({ samples, id: s.id })} sampleRate={SR} />
      <AugLine feats={out} speed={useSpeed ? '1.1×' : undefined} noise={useNoise ? '10 dB' : undefined} mask={useMask ? `${Math.round(share * 100)}% masked` : undefined} model={`epoch ${seed - 20}`} playing={playing} stepKey={stepKey} height={100} />
      <div className="tr-side">
        <Figure label={`What the model trains on · ${(wave.length / SR).toFixed(2)} s`}>{melSpec(out, 'Your sound after the chosen augmentations.', 90)}</Figure>
        <div className="tr-buttons is-column">
          <PlayButton samples={wave} sampleRate={SR} label="Play" />
          <button type="button" className="kit-btn" onClick={() => setSeed(seed + 1)}>
            Next epoch
          </button>
        </div>
      </div>
      <Controls>
        <Toggle label="Noise, 10 dB" checked={useNoise} onChange={setUseNoise} />
        <Toggle label="Speed 1.1×" checked={useSpeed} onChange={setUseSpeed} />
        <Toggle label="SpecAugment" checked={useMask} onChange={setUseMask} />
      </Controls>
    </div>
  )
}

function Recap({ feats, clean, playing, stepKey }: { feats: Feats; clean: Float32Array; playing: boolean; stepKey: unknown }) {
  const stage = useEpoch(stepKey, playing, 4)
  const versions = useMemo(() => {
    const noisy = normalizedLogMel(addNoise(speedPerturb(clean, 1.1), 10, 5), SR)
    return [feats, normalizedLogMel(speedPerturb(clean, 1.1), SR), noisy, applyMasks(noisy, drawMasks(noisy.nFrames, noisy.nBins, SFS_DEFAULTS, 9))]
  }, [feats, clean])
  const names = ['Clean clip', 'Speed 1.1×', '+ noise at 10 dB', '+ SpecAugment']
  return (
    <div className="tr-scene">
      <AugLine feats={versions[stage]} speed={stage >= 1 ? '1.1×' : undefined} noise={stage >= 2 ? '10 dB' : undefined} mask={stage >= 3 ? 'masks' : undefined} playing={playing} stepKey={stepKey} height={120} />
      <Figure label={`${names[stage]} · step ${stage + 1} of 4`} caption="Speed and noise change the sound. SpecAugment changes the features. Each epoch draws new random amounts.">
        {melSpec(versions[stage], `The clip after: ${names.slice(0, stage + 1).join(', ')}.`, 130)}
      </Figure>
    </div>
  )
}
