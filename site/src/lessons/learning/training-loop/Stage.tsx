import { useCallback, useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, DecisionMap, Figure, Legend, Segmented, Slider, SvgPill, usePlayhead, useReducedMotion } from '../../../ui'
import { LoopMachine, NetMachine, Split } from '../_shared/machines'
import type { IsoTone } from '../../../ui'
import { rings } from '../_shared/data'
import { LossChart, type Series } from '../_shared/LossChart'
import { createNet, gradients, loss, predict, rng, type Net } from '../_shared/mlp'
import { useTrainer } from '../_shared/useTrainer'
import '../_shared/learning.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'loss', 'slope', 'step', 'check-loop', 'myth', 'predict', 'tryValley', 'check-rate', 'backprop', 'tryTrain', 'schedule', 'recap'] as const
type Scene = (typeof SCENES)[number]

const SIZES = [2, 12, 12, 1]
const DATA = rings()
const RATES = [0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30]
const VALLEY_RATES = [0.02, 0.05, 0.1, 0.2, 0.35, 0.5, 0.7, 0.8, 0.9]
/** Every valley run starts here. */
const START_W = -0.5

/** The one-weight problem: fit y = w·x through points made with w = 2. */
const LINE = (() => {
  const rand = rng(5)
  return Array.from({ length: 12 }, (_, i) => {
    const x = 0.2 + (i / 11) * 1.8
    return [x, 2 * x + (rand() - 0.5) * 0.8]
  })
})()
const valleyLoss = (w: number) => LINE.reduce((s, [x, y]) => s + (w * x - y) ** 2, 0) / LINE.length
const valleySlope = (w: number) => LINE.reduce((s, [x, y]) => s + 2 * x * (w * x - y), 0) / LINE.length

function descend(w0: number, lr: number, n: number) {
  const ws = [w0]
  for (let k = 0; k < n; k++) {
    const w = ws[ws.length - 1]
    ws.push(w - lr * valleySlope(w))
  }
  return ws
}

export function TrainingLoopStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [w, setW] = useState(-0.5)
  const [rateIdx, setRateIdx] = useState(2)

  useEffect(() => {
    if (scene === 'slope') setReadouts({ w: w.toFixed(2), loss: valleyLoss(w).toFixed(2), slope: valleySlope(w).toFixed(2) })
    if (scene === 'predict') setReadouts({ w: START_W.toFixed(2), loss: valleyLoss(START_W).toFixed(2), slope: valleySlope(START_W).toFixed(2), lr: VALLEY_RATES[VALLEY_RATES.length - 1] })
  }, [scene, w, setReadouts])

  if (scene === 'problem' || scene === 'loss' || scene === 'check-loop') return <RandomGuess showLoss={scene === 'loss'} playing={playing} stepKey={stepIndex} />
  if (scene === 'slope') return <Valley path={[w]} w={w} onW={setW} tangent />
  // The myth step replays the calm descent at 0.2, where bigger steps look like they would only help.
  if (scene === 'step' || scene === 'myth') return <AutoDescent stepIndex={stepIndex} playing={playing} />
  if (scene === 'predict') return <Valley path={[START_W]} w={START_W} />
  if (scene === 'tryValley' || scene === 'check-rate') {
    const lr = VALLEY_RATES[rateIdx]
    const path = descend(START_W, lr, 12)
    const end = path[path.length - 1]
    const verdict = Math.abs(end - path[0]) > 20 || !Number.isFinite(end) || valleyLoss(end) > valleyLoss(path[0]) ? 'Too big. Each step jumps past the bottom and ends higher up. The loss grows.' : Math.abs(valleySlope(end)) > 1 ? 'Too small, or bouncing. After 12 steps it is still far from the bottom.' : 'Good. It reaches the bottom in a few steps.'
    return (
      <div className="ln-scene">
        <Valley path={path} w={end} />
        <Controls>
          <Slider label="Learning rate" min={0} max={VALLEY_RATES.length - 1} value={rateIdx} onChange={setRateIdx} format={i => String(VALLEY_RATES[i])} />
        </Controls>
        <p className="ln-verdict" aria-live="polite">
          {verdict}
        </p>
        <RateReadout lr={lr} w={end} />
      </div>
    )
  }
  if (scene === 'backprop') return <Backprop playing={playing} stepKey={stepIndex} />
  if (scene === 'tryTrain') return <TryTrain playing={playing} stepKey={stepIndex} />
  if (scene === 'schedule') return <Schedule />
  return <Recap stepIndex={stepIndex} playing={playing} />
}

function RateReadout({ lr, w }: { lr: number; w: number }) {
  const setReadouts = useReadouts()
  useEffect(() => setReadouts({ lr, w: Number.isFinite(w) ? w.toFixed(2) : '—', loss: Number.isFinite(w) ? valleyLoss(w).toFixed(2) : '—', slope: '—' }), [lr, w, setReadouts])
  return null
}

function RandomGuess({ showLoss, playing, stepKey }: { showLoss: boolean; playing: boolean; stepKey: unknown }) {
  const setReadouts = useReadouts()
  const net = useMemo(() => createNet(SIZES, { seed: 4 }), [])
  const fn = useCallback((x: number, y: number) => predict(net, [x, y]), [net])
  const value = loss(net, DATA.X, DATA.Y)
  useEffect(() => setReadouts({ loss: showLoss ? value.toFixed(3) : '—' }), [showLoss, value, setReadouts])
  const [pick, setPick] = useState(0)
  const p = predict(net, DATA.X[pick])
  const y = DATA.Y[pick]
  const right = y > 0.5 ? p : 1 - p
  const curve = Array.from({ length: 60 }, (_, i) => 0.02 + (i / 59) * 0.98)
  const px = (q: number) => 40 + q * 240
  const py = (v: number) => 180 - v * 40
  const machine = (
    <LoopMachine active={showLoss ? 1 : 0} loss={showLoss ? `loss ${value.toFixed(2)}` : undefined} playing={playing} stepKey={stepKey} height={showLoss ? 200 : 260} label="The training loop as four stations on a square track: guess, measure, slopes, nudge, and round again." />
  )
  if (!showLoss) {
    return (
      <div className="ln-scene">
        <Split lean="even" left={machine}>
          <Figure label="Random weights · the first guess">
            <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} size={210} label="The answer of a network with random weights. It does not match the points." />
          </Figure>
        </Split>
      </div>
    )
  }
  return (
    <div className="ln-scene">
      <Split
        lean="even"
        left={
          <>
            {machine}
            <Figure label={`Point ${pick + 1} · ringed`}>
              <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} focus={pick} size={120} label="The random map with one point ringed." />
            </Figure>
          </>
        }
      >
        <Figure label="Loss for one point = −log(chance it gave the right colour)">
          <svg className="ln-svg" viewBox="0 0 300 210" role="img" aria-label="Curve of minus log p. It is high when p is small and zero when p is 1.">
            <path className="ln-fill" d={`M${px(0.02)},180 ${curve.map(q => `L${px(q)},${py(Math.min(4, -Math.log(q)))}`).join(' ')} L${px(1)},180 Z`} />
            <line x1={40} x2={285} y1={180} y2={180} className="ln-axis" />
            <line x1={40} x2={40} y1={10} y2={180} className="ln-axis" />
            <polyline className="ln-ink-curve" points={curve.map(q => `${px(q)},${py(Math.min(4, -Math.log(q)))}`).join(' ')} />
            <circle cx={px(right)} cy={py(-Math.log(right))} r={6.5} className="ln-dot" />
            <SvgPill x={Math.min(px(right) + 10, 170)} y={py(-Math.log(right)) - 16} text={`p ${right.toFixed(2)} · loss ${(-Math.log(right)).toFixed(2)}`} size={10.5} />
            <text x={285} y={198} textAnchor="end" className="ln-tick">chance given to the right colour →</text>
          </svg>
        </Figure>
        <Controls>
          <button type="button" className="kit-btn" onClick={() => setPick((pick + 29) % DATA.X.length)}>
            Pick another point
          </button>
        </Controls>
      </Split>
    </div>
  )
}

const VW = 320
const VH = 190
const WMIN = -1
const WMAX = 5

function Valley({ path, w, onW, tangent = false, lossOnly = false }: { path: number[]; w: number; onW?: (w: number) => void; tangent?: boolean; lossOnly?: boolean }) {
  const ws = Array.from({ length: 121 }, (_, i) => WMIN + (i / 120) * (WMAX - WMIN))
  const top = valleyLoss(WMIN)
  const base = VH - 24
  const px = (v: number) => 30 + ((v - WMIN) / (WMAX - WMIN)) * (VW - 40)
  const py = (l: number) => base - (Math.min(l, top) / top) * (VH - 40)
  const clip = (v: number) => Math.max(WMIN, Math.min(WMAX, v))
  const s = valleySlope(w)
  const visible = path.filter(Number.isFinite)
  const finite = Number.isFinite(w)
  const valley = ws.map(v => `${px(v)},${py(valleyLoss(v))}`).join(' ')
  const lossFigure = (
    <Figure label={`The loss for every w · now ${finite ? valleyLoss(w).toFixed(2) : 'huge'}`}>
      <svg className="ln-svg" viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label="A valley-shaped curve of loss against the weight, with the steps taken marked as dots.">
        <polygon className="ln-fill" points={`${px(WMIN)},${base} ${valley} ${px(WMAX)},${base}`} />
        <line x1={30} x2={VW - 10} y1={base} y2={base} className="ln-axis" />
        <polyline className="ln-ink-curve" points={valley} />
        <text x={VW - 10} y={VH - 6} textAnchor="end" className="ln-tick">weight w →</text>
        <text x={34} y={18} className="ln-tick">loss</text>
        {tangent && finite && <line x1={px(w - 0.8)} y1={py(valleyLoss(w) - 0.8 * s)} x2={px(w + 0.8)} y2={py(valleyLoss(w) + 0.8 * s)} className="ln-slope" />}
        {visible.slice(1).map((v, i) => (
          <line key={i} x1={px(clip(visible[i]))} y1={py(valleyLoss(visible[i]))} x2={px(clip(v))} y2={py(valleyLoss(v))} className="ln-hop" />
        ))}
        {visible.map((v, i) => (
          <circle key={i} cx={px(clip(v))} cy={py(valleyLoss(v))} r={i === visible.length - 1 ? 6.5 : 4} className="ln-dot" opacity={0.45 + (0.55 * (i + 1)) / visible.length} />
        ))}
        {tangent && finite && <SvgPill x={Math.min(px(w) + 12, VW - 120)} y={Math.max(24, py(valleyLoss(w)) - 18)} text={`slope ${s.toFixed(2)}`} size={12} color="var(--data-2)" />}
      </svg>
      {onW && (
        <Controls>
          <Slider label="Weight w" min={WMIN} max={WMAX} step={0.05} value={w} onChange={onW} format={v => v.toFixed(2)} />
        </Controls>
      )}
    </Figure>
  )
  if (lossOnly) return lossFigure
  return (
    <div className="ln-row">
      <Figure label={`The data · line y = ${finite ? w.toFixed(2) : '∞'} × x`}>
        <svg className="ln-svg" viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label="Points rising to the right, and the line the current weight draws.">
          <line x1={30} x2={VW - 10} y1={base} y2={base} className="ln-axis" />
          <line x1={30} x2={30} y1={10} y2={base} className="ln-axis" />
          {finite && <line x1={30} y1={base} x2={VW - 10} y2={base - ((clip(w) * 2.1) / 5) * (VH - 40)} className="ln-fit" />}
          {LINE.map(([x, y], i) => (
            <circle key={i} cx={30 + (x / 2.1) * (VW - 40)} cy={base - (y / 5) * (VH - 40)} r={4.5} className="ln-point" />
          ))}
          <text x={VW - 10} y={VH - 6} textAnchor="end" className="ln-tick">x →</text>
          <SvgPill x={40} y={20} text={`w = ${finite ? w.toFixed(2) : '∞'}`} size={12} color="var(--data-1)" />
        </svg>
      </Figure>
      {lossFigure}
    </div>
  )
}

function AutoDescent({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const setReadouts = useReadouts()
  const reduced = useReducedMotion()
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true }))
  const all = useMemo(() => descend(-0.5, 0.2, 10), [])
  const k = reduced ? all.length - 1 : Math.min(all.length - 1, Math.floor(t * (all.length + 2)))
  const w = all[k]
  useEffect(() => setReadouts({ w: w.toFixed(2), loss: valleyLoss(w).toFixed(2), slope: valleySlope(w).toFixed(2), lr: 0.2 }), [w, setReadouts])
  return (
    <div className="ln-scene">
      <Valley path={all.slice(0, k + 1)} w={w} />
      <pre className="ln-eq" aria-label="The update rule with the current numbers">
        {`step ${k}:  w  ←  w − learning rate × slope\n          `}
        <span className="hot">{w.toFixed(2)}</span>
        {k < all.length - 1 ? `  ←  ${w.toFixed(2)} − 0.2 × ${valleySlope(w).toFixed(2)}` : '   (the slope is almost 0: we are at the bottom)'}
      </pre>
    </div>
  )
}

function Backprop({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const net = useMemo(() => createNet(SIZES, { seed: 4 }), [])
  const grads = useMemo(() => gradients(net, DATA.X, DATA.Y).grads, [net])
  const [show, setShow] = useState<'weights' | 'slopes'>('slopes')
  const slopes = show === 'slopes'
  return (
    <div className="ln-scene">
      <Figure label={slopes ? 'The slope of the loss for each of the 180 weights · packets run backwards' : 'The 180 weights themselves'}>
        <NetMachine net={net} edges={slopes ? grads.W : undefined} inputLabels={['x', 'y']} outputLabel={slopes ? 'loss' : 'blue?'} playing={playing} stepKey={`${String(stepKey)}-${show}`} backward={slopes} height={250} label={slopes ? 'The network with each line drawn by the size of its slope; packets travel from the output back to the inputs.' : 'The network with each line drawn by the size of its weight.'} />
      </Figure>
      <Controls>
        <Segmented
          label="Draw each line by"
          value={show}
          onChange={setShow}
          options={[
            { value: 'weights', label: 'Weight' },
            { value: 'slopes', label: 'Slope' },
          ]}
        />
      </Controls>
    </div>
  )
}

const verdictFor = (losses: number[]): [string, IsoTone | undefined] => {
  if (losses.length < 20) return ['press Train', undefined]
  const first = losses[0]
  const last = losses[losses.length - 1]
  if (last > Math.max(1.5, first * 1.5)) return ['blew up', 'red']
  if (last > first * 0.85) return ['stalled', 'amber']
  if (last > 0.15) return ['learning slowly', 'blue']
  return ['learned', 'green']
}

function TryTrain({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const setReadouts = useReadouts()
  const [rateIdx, setRateIdx] = useState(6)
  const lr = RATES[rateIdx]
  const [ghosts, setGhosts] = useState<Series[]>([])
  const makeNet = useCallback(() => createNet(SIZES, { seed: 4 }), [])
  const t = useTrainer({ makeNet, X: DATA.X, Y: DATA.Y, lr, totalSteps: 300, stepsPerFrame: 3, playing })
  const { reset } = t
  useEffect(() => reset(), [lr, reset])
  useEffect(() => {
    if (!t.running && t.done >= 300) setGhosts(g => (g.some(s => s.id === `lr ${lr}`) ? g : [...g.slice(-2), { id: `lr ${lr}`, label: `rate ${lr}`, values: t.losses, tone: 'mute', dashed: true }]))
  }, [t.running, t.done, t.losses, lr])
  const fn = useMemo(() => {
    const snap: Net = { ...t.net, W: t.net.W.map(w => w.slice()), b: t.net.b.map(v => v.slice()) }
    return (x: number, y: number) => predict(snap, [x, y])
  }, [t.net, t.version])
  const last = t.losses.length ? t.losses[t.losses.length - 1] : loss(t.net, DATA.X, DATA.Y)
  useEffect(() => setReadouts({ lr, loss: last.toFixed(3), w: '—', slope: '—' }), [lr, last, setReadouts])
  const series: Series[] = [...ghosts.filter(g => g.id !== `lr ${lr}`), { id: 'now', label: `rate ${lr} (now)`, values: t.losses, tone: 'accent' }]
  const [verdict, verdictTone] = verdictFor(t.losses)
  return (
    <div className="ln-scene">
      <Split
        lean="even"
        left={
          <>
            <LoopMachine active={t.running ? Math.floor(t.done / 2) % 4 : -1} loss={`loss ${Number.isFinite(last) ? last.toFixed(2) : '∞'}`} rate={`rate ${lr}`} centre={t.done ? `step ${t.done} · ${verdict}` : verdict} centreTone={verdictTone} playing={playing && t.running} stepKey={stepKey} height={220} label={`The training loop at step ${t.done} of 300 with learning rate ${lr}: ${verdict}.`} />
            <Controls>
              <Slider label="Learning rate" min={0} max={RATES.length - 1} value={rateIdx} onChange={setRateIdx} format={i => String(RATES[i])} />
              <div className="ln-buttons">
                <button type="button" className="kit-btn" onClick={t.start} disabled={t.running}>
                  {t.running ? 'Training…' : t.done >= 300 ? 'Train again' : 'Train'}
                </button>
              </div>
            </Controls>
          </>
        }
      >
        <Figure label={`Step ${t.done} of 300`}>
          <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} size={130} version={t.version} label="The network's answer, changing as it trains." />
        </Figure>
        <Figure label="Loss per step">
          <LossChart series={series} xMax={300} logY yRange={[0.002, 10]} width={320} height={130} label="Loss curves for this run and earlier runs." />
          <Legend items={series.map(s => ({ label: s.label, tone: s.tone ?? 'accent', dashed: s.dashed }))} />
        </Figure>
      </Split>
    </div>
  )
}

function lrAt(step: number, base: number, warmup: number, max: number, minRatio = 0.01) {
  if (step < warmup) return (base * (step + 1)) / warmup
  const progress = Math.min((step - warmup) / Math.max(max - warmup, 1), 1)
  return base * (minRatio + (1 - minRatio) * 0.5 * (1 + Math.cos(Math.PI * progress)))
}

function Schedule() {
  const [warm, setWarm] = useState(1000)
  const values = Array.from({ length: 101 }, (_, i) => lrAt(i * 500, 2e-3, warm, 50000) * 1000)
  return (
    <div className="ln-scene">
      <Figure label="The learning rate over a real run · 50 000 steps" caption="Start small while the weights are random, rise to the full rate, then shrink it so the last steps settle into the valley.">
        <LossChart series={[{ id: 'lr', label: 'learning rate', values }]} xMax={101} xLabel="step × 500" yLabel="learning rate × 1000" yRange={[0, 2]} height={220} label="Learning rate rising during warmup and then falling along a cosine curve." />
      </Figure>
      <Controls>
        <Slider label="Warmup steps" min={0} max={10000} step={500} value={warm} onChange={setWarm} format={v => v.toLocaleString('en-US').replace(',', ' ')} />
      </Controls>
    </div>
  )
}

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 4000, loop: true }))
  const active = reduced ? -1 : Math.floor(t * 4)
  const path = descend(-0.5, 0.2, 10)
  return (
    <div className="ln-scene">
      <Split lean="even" left={<LoopMachine active={active} playing={playing} stepKey={stepIndex} height={250} label="The training loop: guess, measure, slopes, nudge, repeated until the loss stops falling." />}>
        <Valley path={path} w={path[10]} lossOnly />
      </Split>
    </div>
  )
}
