import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { AudioSource, Controls, Figure, PlayButton, Slider, Spectrogram, Toggle, useReducedMotion, usePlayhead, Verdicts } from '../../../ui'
import { SR, utterance } from '../../encoders/_shared/sounds'
import { SFS_DEFAULTS, addNoise, applyMasks, drawMasks, maskedShare, normalizedLogMel, speedPerturb, type SpecAugmentConfig } from '../_shared/augment'
import '../../encoders/_shared/figures.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'freq', 'time', 'specaug', 'check-masks', 'guess', 'noise', 'speed', 'epochs', 'check-test', 'yours', 'recap'] as const
type Scene = (typeof SCENES)[number]

const RANGE: [number, number] = [-2.5, 2.5]
/** The predict step: noise so quiet it barely shows, before the learner lowers the SNR. */
const quiet = (w: Float32Array) => addNoise(w, 30)
const melSpec = (spec: ReturnType<typeof normalizedLogMel>, label: string, height = 220) => (
  <Spectrogram spec={spec} rows="mel" range={RANGE} height={height} valueUnit="σ" label={label} />
)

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

  // The myth leans on the clean, complete picture: every detail present.
  if (scene === 'problem' || scene === 'myth') return <Problem feats={feats} clean={clean} />
  if (scene === 'guess') return <Wave clean={clean} make={quiet} label="White noise at 30 dB SNR" />

  if (scene === 'freq' || scene === 'time')
    return <OneKind feats={feats} kind={scene} stepIndex={stepIndex} playing={playing} onShare={setMasked} />
  if (scene === 'specaug' || scene === 'check-masks') return <Live feats={feats} cfg={cfg} setCfg={setCfg} seed={seed} setSeed={setSeed} onShare={setMasked} />
  if (scene === 'noise')
    return (
      <Wave clean={clean} make={w => addNoise(w, snr)} label={`White noise at ${snr} dB SNR`}>
        <Slider label="Signal-to-noise ratio" min={-5} max={30} value={snr} onChange={setSnr} unit="dB" hint="Lower means louder noise. At 0 dB the noise is as loud as the speech." />
      </Wave>
    )
  if (scene === 'speed')
    return (
      <Wave clean={clean} make={w => speedPerturb(w, speed)} label={`Played at ${speed.toFixed(2)}× speed`}>
        <Slider label="Speed" min={0.8} max={1.2} step={0.05} value={speed} onChange={setSpeed} format={v => `${v.toFixed(2)}×`} hint="The tiny-ctc recipe picks 0.9, 1.0 or 1.1 for each clip." />
      </Wave>
    )
  if (scene === 'epochs' || scene === 'check-test') return <Epochs feats={feats} cfg={cfg} />
  if (scene === 'yours') return <Yours cfg={cfg} onShare={setMasked} />
  return <Recap feats={feats} clean={clean} stepIndex={stepIndex} playing={playing} />
}

function Problem({ feats, clean }: { feats: ReturnType<typeof normalizedLogMel>; clean: Float32Array }) {
  return (
    <div className="fx-scene">
      <Figure label="One training clip · log-mel, normalised · clean studio sound" caption="A model sees this clip again every epoch. Without changes, it can memorise exactly this picture.">
        {melSpec(feats, 'Normalised log-mel features of a clean training clip.', 240)}
      </Figure>
      <Controls>
        <PlayButton samples={clean} sampleRate={SR} label="Play the clip" />
      </Controls>
      <Verdicts
        items={[
          { label: 'Training clips', text: 'Clean, the same every time' },
          { label: 'Real use', text: 'Noise, other microphones, faster talkers, missing bands' },
        ]}
      />
    </div>
  )
}

function OneKind({ feats, kind, stepIndex, playing, onShare }: { feats: ReturnType<typeof normalizedLogMel>; kind: 'freq' | 'time'; stepIndex: number; playing: boolean; onShare: (s: number) => void }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const [extra, setExtra] = useState(0)
  const seed = (reduced ? 4 : 1 + Math.floor(t * 4)) + extra * 4
  const cfg = kind === 'freq' ? { ...SFS_DEFAULTS, timeMasks: 0 } : { ...SFS_DEFAULTS, freqMasks: 0 }
  const masks = useMemo(() => drawMasks(feats.nFrames, feats.nBins, cfg, seed), [feats, seed, kind])
  const share = maskedShare(feats.nFrames, feats.nBins, masks)
  useEffect(() => onShare(share), [share, onShare])
  const spans = kind === 'freq' ? masks.freq.map(([f0, w]) => `bands ${f0} to ${f0 + w - 1}`) : [`${masks.time.filter(m => m[1] > 0).length} spans of up to ${Math.floor(0.05 * feats.nFrames)} frames`]
  return (
    <div className="fx-scene">
      <Figure label={kind === 'freq' ? `${cfg.freqMasks} frequency masks · up to ${cfg.freqWidth} bands each · draw ${seed}` : `${cfg.timeMasks} time masks · each up to 5% of the clip · draw ${seed}`} caption={kind === 'freq' ? 'Whole bands of pitch are set to the average value. The model has to read the word from the bands that are left.' : 'Short stretches of time are set to the average value. The model has to fill the gap from what comes before and after.'}>
        {melSpec(applyMasks(feats, masks), kind === 'freq' ? 'Features with horizontal bands masked.' : 'Features with vertical spans masked.', 240)}
      </Figure>
      <Controls>
        <button type="button" className="kit-btn" onClick={() => setExtra(e => e + 1)}>
          Draw again
        </button>
        <span className="kit-hint" aria-live="polite">
          Masked now: {spans.join(' and ')}. A new random draw also comes every couple of seconds.
        </span>
      </Controls>
    </div>
  )
}

function Live({ feats, cfg, setCfg, seed, setSeed, onShare }: { feats: ReturnType<typeof normalizedLogMel>; cfg: SpecAugmentConfig; setCfg: (c: SpecAugmentConfig) => void; seed: number; setSeed: (s: number) => void; onShare: (s: number) => void }) {
  const masks = useMemo(() => drawMasks(feats.nFrames, feats.nBins, cfg, seed), [feats, cfg, seed])
  const share = maskedShare(feats.nFrames, feats.nBins, masks)
  useEffect(() => onShare(share), [share, onShare])
  const set = (k: keyof SpecAugmentConfig) => (v: number) => setCfg({ ...cfg, [k]: v })
  return (
    <div className="fx-scene">
      <Figure label={`SpecAugment · draw ${seed} · ${Math.round(share * 100)}% of cells masked`} caption="The same clip, masked with your settings. Press New masks for another random draw.">
        {melSpec(applyMasks(feats, masks), 'Features with SpecAugment masks applied using the chosen settings.', 230)}
      </Figure>
      <Controls>
        <Slider label="Frequency masks" min={0} max={4} value={cfg.freqMasks} onChange={set('freqMasks')} />
        <Slider label="Max band width" min={0} max={40} value={cfg.freqWidth} onChange={set('freqWidth')} unit="bands" />
        <Slider label="Time masks" min={0} max={20} value={cfg.timeMasks} onChange={set('timeMasks')} />
        <Slider label="Max span" min={0} max={20} value={Math.round(cfg.timeWidth * 100)} onChange={v => setCfg({ ...cfg, timeWidth: v / 100 })} format={v => `${v}% of clip`} />
        <div className="fx-buttons">
          <button type="button" className="kit-btn" onClick={() => setSeed(seed + 1)}>
            New masks
          </button>
          <button type="button" className="kit-btn" onClick={() => setCfg(SFS_DEFAULTS)}>
            sfs defaults
          </button>
        </div>
      </Controls>
    </div>
  )
}

function Wave({ clean, make, label, children }: { clean: Float32Array; make: (w: Float32Array) => Float32Array; label: string; children?: ReactNode }) {
  const out = useMemo(() => make(clean), [clean, make])
  const feats = useMemo(() => normalizedLogMel(out, SR), [out])
  const ref = useMemo(() => normalizedLogMel(clean, SR), [clean])
  return (
    <div className="fx-scene">
      <div className="fx-row">
        <Figure label={`Original · ${(clean.length / SR).toFixed(2)} s`}>{melSpec(ref, 'Features of the original clip.', 170)}</Figure>
        <Figure label={`${label} · ${(out.length / SR).toFixed(2)} s`}>{melSpec(feats, `Features after the change: ${label}.`, 170)}</Figure>
      </div>
      <Controls>
        <PlayButton samples={clean} sampleRate={SR} label="Play original" />
        <PlayButton samples={out} sampleRate={SR} label="Play changed" />
        {children}
      </Controls>
    </div>
  )
}

function Epochs({ feats, cfg }: { feats: ReturnType<typeof normalizedLogMel>; cfg: SpecAugmentConfig }) {
  const draws = [11, 12, 13].map(s => applyMasks(feats, drawMasks(feats.nFrames, feats.nBins, cfg, s)))
  return (
    <div className="fx-scene">
      <div className="fx-row">
        {draws.map((d, i) => (
          <Figure key={i} label={`Training, epoch ${i + 1}`}>
            {melSpec(d, `The clip as the model sees it in epoch ${i + 1}, with fresh masks.`, 130)}
          </Figure>
        ))}
        <Figure label="Test time · no augmentation">
          {melSpec(feats, 'The same clip without masks, as used at test time.', 130)}
        </Figure>
      </div>
    </div>
  )
}

const MAKE_SAMPLES = [{ id: 'utt', label: 'Made-up speech', make: () => utterance().samples }]

function Yours({ cfg, onShare }: { cfg: SpecAugmentConfig; onShare: (s: number) => void }) {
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
  const share = maskedShare(feats.nFrames, feats.nBins, masks)
  useEffect(() => onShare(share), [share, onShare])
  return (
    <div className="fx-scene">
      <AudioSource samples={MAKE_SAMPLES} selected={own.id} onChange={(samples, s) => setOwn({ samples, id: s.id })} sampleRate={SR} />
      <Figure label={`What the model trains on · ${(wave.length / SR).toFixed(2)} s`}>{melSpec(applyMasks(feats, masks), 'Your sound after the chosen augmentations.', 220)}</Figure>
      <Controls>
        <PlayButton samples={wave} sampleRate={SR} label="Play augmented" />
        <Toggle label="Noise, 10 dB" checked={useNoise} onChange={setUseNoise} />
        <Toggle label="Speed 1.1×" checked={useSpeed} onChange={setUseSpeed} />
        <Toggle label="SpecAugment" checked={useMask} onChange={setUseMask} />
        <button type="button" className="kit-btn" onClick={() => setSeed(seed + 1)}>
          Next epoch
        </button>
      </Controls>
    </div>
  )
}

function Recap({ feats, clean, stepIndex, playing }: { feats: ReturnType<typeof normalizedLogMel>; clean: Float32Array; stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 8000, loop: true })
  const stage = reduced ? 3 : Math.floor(t * 4)
  const wave = useMemo(() => addNoise(speedPerturb(clean, 1.1), 10, 5), [clean])
  const versions = useMemo(() => {
    const noisy = normalizedLogMel(wave, SR)
    return [feats, normalizedLogMel(speedPerturb(clean, 1.1), SR), noisy, applyMasks(noisy, drawMasks(noisy.nFrames, noisy.nBins, SFS_DEFAULTS, 9))]
  }, [feats, clean, wave])
  const names = ['Clean clip', 'Speed 1.1×', '+ noise at 10 dB', '+ SpecAugment']
  return (
    <div className="fx-scene">
      <Figure label={`${names[stage]} · step ${stage + 1} of 4`} caption="Speed and noise change the sound. SpecAugment changes the features. Each epoch draws new random amounts.">
        {melSpec(versions[stage], `The clip after: ${names.slice(0, stage + 1).join(', ')}.`, 220)}
      </Figure>
      <ol className="fx-steps">
        {names.map((n, i) => (
          <li key={n} className={i === stage ? 'is-active' : ''}>
            <span className="label">{i + 1}</span> {n}
          </li>
        ))}
      </ol>
    </div>
  )
}
