import { useCallback, useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, Segmented, Slider, usePlayhead, useReducedMotion, DecisionMap, Legend } from '../../../ui'
import { rings } from '../_shared/data'
import { LossChart, type Series } from '../_shared/LossChart'
import { createNet, gradients, loss, predict, rng, type Net } from '../_shared/mlp'
import { NetDiagram } from '../_shared/NetDiagram'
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

  if (scene === 'problem' || scene === 'loss' || scene === 'check-loop') return <RandomGuess showLoss={scene === 'loss'} />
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
  if (scene === 'backprop') return <Backprop />
  if (scene === 'tryTrain') return <TryTrain playing={playing} />
  if (scene === 'schedule') return <Schedule />
  return <Recap stepIndex={stepIndex} playing={playing} />
}

function RateReadout({ lr, w }: { lr: number; w: number }) {
  const setReadouts = useReadouts()
  useEffect(() => setReadouts({ lr, w: Number.isFinite(w) ? w.toFixed(2) : '—', loss: Number.isFinite(w) ? valleyLoss(w).toFixed(2) : '—', slope: '—' }), [lr, w, setReadouts])
  return null
}

function RandomGuess({ showLoss }: { showLoss: boolean }) {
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
  const py = (v: number) => 190 - v * 42
  return (
    <div className="ln-scene">
      <div className="ln-row">
        <Figure label="Random weights · the first guess" caption="The colours ignore the points. The network has not learned anything yet.">
          <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} focus={showLoss ? pick : undefined} size={270} label="The answer of a network with random weights. It does not match the points." />
        </Figure>
        {showLoss ? (
          <Figure label="Loss for one point = −log(chance it gave the right answer)" caption="Near 1, the loss is near 0. Near 0, the loss shoots up.">
            <svg className="ln-svg" viewBox="0 0 300 220" role="img" aria-label="Curve of minus log p. It is high when p is small and zero when p is 1.">
              <line x1={40} x2={285} y1={190} y2={190} className="ln-axis" />
              <line x1={40} x2={40} y1={10} y2={190} className="ln-axis" />
              <polyline fill="none" stroke="var(--ink-soft)" strokeWidth={2} points={curve.map(q => `${px(q)},${py(-Math.log(q))}`).join(' ')} />
              <circle cx={px(right)} cy={py(-Math.log(right))} r={6} fill="var(--accent)" />
              <text x={px(right) + 8} y={py(-Math.log(right)) - 6} className="ln-tick">
                {`p = ${right.toFixed(2)}, loss = ${(-Math.log(right)).toFixed(2)}`}
              </text>
              <text x={285} y={208} textAnchor="end" className="ln-tick">chance given to the right colour →</text>
            </svg>
            <Controls>
              <button type="button" className="kit-btn" onClick={() => setPick((pick + 29) % DATA.X.length)}>
                Pick another point
              </button>
            </Controls>
          </Figure>
        ) : (
          <Figure label="The training loop">
            <ol className="ln-cards">
              <li className="is-active"><span className="label">1. Guess</span>Run the points through the network.</li>
              <li><span className="label">2. Measure</span>One number says how wrong the guesses are.</li>
              <li><span className="label">3. Nudge</span>Move every weight a little downhill.</li>
              <li><span className="label">4. Repeat</span>Hundreds or millions of times.</li>
            </ol>
          </Figure>
        )}
      </div>
    </div>
  )
}

const VW = 320
const VH = 220
const WMIN = -1
const WMAX = 5

function Valley({ path, w, onW, tangent = false, captions = true }: { path: number[]; w: number; onW?: (w: number) => void; tangent?: boolean; captions?: boolean }) {
  const ws = Array.from({ length: 121 }, (_, i) => WMIN + (i / 120) * (WMAX - WMIN))
  const top = valleyLoss(WMIN)
  const px = (v: number) => 30 + ((v - WMIN) / (WMAX - WMIN)) * (VW - 40)
  const py = (l: number) => VH - 24 - (Math.min(l, top) / top) * (VH - 40)
  const clip = (v: number) => Math.max(WMIN, Math.min(WMAX, v))
  const s = valleySlope(w)
  const visible = path.filter(Number.isFinite)
  return (
    <div className="ln-row">
      <Figure label={`The data · line y = ${Number.isFinite(w) ? w.toFixed(2) : '∞'} × x`} caption={captions ? 'One weight, w, sets the slope of the line. The points were made with w near 2.' : undefined}>
        <svg className="ln-svg" viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label="Points rising to the right, and the line the current weight draws.">
          <line x1={30} x2={VW - 10} y1={VH - 24} y2={VH - 24} className="ln-axis" />
          <line x1={30} x2={30} y1={10} y2={VH - 24} className="ln-axis" />
          {LINE.map(([x, y], i) => (
            <circle key={i} cx={30 + (x / 2.1) * (VW - 40)} cy={VH - 24 - (y / 5) * (VH - 40)} r={4} fill="var(--data-2)" />
          ))}
          {Number.isFinite(w) && <line x1={30} y1={VH - 24} x2={30 + (2.1 / 2.1) * (VW - 40)} y2={VH - 24 - ((clip(w) * 2.1) / 5) * (VH - 40)} stroke="var(--accent)" strokeWidth={2.5} />}
        </svg>
      </Figure>
      <Figure label={`The loss for every w · now ${Number.isFinite(w) ? valleyLoss(w).toFixed(2) : 'huge'}`} caption={!captions ? undefined : tangent ? `The slope here is ${s.toFixed(2)}. ${s > 0 ? 'Uphill is to the right, so step left.' : 'Uphill is to the left, so step right.'}` : 'Each dot is one step. The loss is lowest at the bottom of the valley.'}>
        <svg className="ln-svg" viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label="A valley-shaped curve of loss against the weight, with the steps taken marked as dots.">
          <line x1={30} x2={VW - 10} y1={VH - 24} y2={VH - 24} className="ln-axis" />
          <polyline fill="none" stroke="var(--ink-soft)" strokeWidth={2} points={ws.map(v => `${px(v)},${py(valleyLoss(v))}`).join(' ')} />
          <text x={VW - 10} y={VH - 8} textAnchor="end" className="ln-tick">weight w →</text>
          <text x={34} y={18} className="ln-tick">loss</text>
          {tangent && Number.isFinite(w) && (
            <line x1={px(w - 0.8)} y1={py(valleyLoss(w) - 0.8 * s)} x2={px(w + 0.8)} y2={py(valleyLoss(w) + 0.8 * s)} stroke="var(--data-2)" strokeWidth={2} />
          )}
          {visible.slice(1).map((v, i) => (
            <line key={i} x1={px(clip(visible[i]))} y1={py(valleyLoss(visible[i]))} x2={px(clip(v))} y2={py(valleyLoss(v))} stroke="var(--accent)" strokeWidth={1.2} strokeDasharray="3 2" />
          ))}
          {visible.map((v, i) => (
            <circle key={i} cx={px(clip(v))} cy={py(valleyLoss(v))} r={i === visible.length - 1 ? 6 : 3.5} fill="var(--accent)" opacity={0.4 + (0.6 * (i + 1)) / visible.length} />
          ))}
        </svg>
        {onW && (
          <Controls>
            <Slider label="Weight w" min={WMIN} max={WMAX} step={0.05} value={w} onChange={onW} format={v => v.toFixed(2)} />
          </Controls>
        )}
      </Figure>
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

function Backprop() {
  const net = useMemo(() => createNet(SIZES, { seed: 4 }), [])
  const grads = useMemo(() => gradients(net, DATA.X, DATA.Y).grads, [net])
  const [show, setShow] = useState<'weights' | 'slopes'>('slopes')
  return (
    <div className="ln-scene">
      <Figure label={show === 'slopes' ? 'The slope of the loss for each of the 180 weights' : 'The 180 weights themselves'} caption={show === 'slopes' ? 'Thick lines are weights where a nudge changes the loss most. Blue means: make this weight smaller. Violet means: make it bigger.' : 'Random numbers to start with.'}>
        <NetDiagram net={net} edges={show === 'slopes' ? grads.W : undefined} inputLabels={['x', 'y']} outputLabel="blue?" height={215} label="The network with each line drawn by the size of its slope." />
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

const verdictFor = (losses: number[]) => {
  if (losses.length < 20) return 'Press Train and watch the loss.'
  const first = losses[0]
  const last = losses[losses.length - 1]
  if (last > Math.max(1.5, first * 1.5)) return 'It blew up. The steps are so big that the weights shoot past every valley and the guesses get worse.'
  if (last > first * 0.85) return 'It stalled. The steps are so small that nothing visible happens in 300 steps.'
  if (last > 0.15) return 'It is learning, slowly. A bigger rate would get there sooner.'
  return 'It learned. The loss fell and the map wraps around the middle.'
}

function TryTrain({ playing }: { playing: boolean }) {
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
  return (
    <div className="ln-scene">
      <div className="ln-row ln-row-wide">
        <Figure label={`Step ${t.done} of 300`}>
          <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} size={230} version={t.version} label="The network's answer, changing as it trains." />
        </Figure>
        <Figure label="Loss per step">
          <LossChart series={series} xMax={300} logY yRange={[0.002, 10]} height={230} label="Loss curves for this run and earlier runs." />
          <Legend items={series.map(s => ({ label: s.label, tone: s.tone ?? 'accent', dashed: s.dashed }))} />
        </Figure>
      </div>
      <Controls>
        <Slider label="Learning rate" min={0} max={RATES.length - 1} value={rateIdx} onChange={setRateIdx} format={i => String(RATES[i])} hint="Each run starts from the same random weights." />
        <div className="ln-buttons">
          <button type="button" className="kit-btn" onClick={t.start} disabled={t.running}>
            {t.running ? 'Training…' : t.done >= 300 ? 'Train again' : 'Train'}
          </button>
        </div>
      </Controls>
      <p className="ln-verdict" aria-live="polite">
        {verdictFor(t.losses)}
      </p>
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

const LOOP = [
  ['Guess', 'Run a batch through the network.'],
  ['Measure', 'One loss number for how wrong it was.'],
  ['Slopes', 'Backpropagation gives a slope for every weight.'],
  ['Nudge', 'Each weight moves a little downhill.'],
]

function Recap({ stepIndex, playing }: { stepIndex: number; playing: boolean }) {
  const reduced = useReducedMotion()
  const t = Math.max(0, usePlayhead({ key: stepIndex, playing, duration: 4000, loop: true }))
  const active = reduced ? -1 : Math.floor(t * LOOP.length)
  return (
    <div className="ln-scene">
      <Figure label="The training loop, repeated until the loss stops falling">
        <ol className="ln-cards">
          {LOOP.map(([title, text], i) => (
            <li key={title} className={i === active ? 'is-active' : ''}>
              <span className="label">{`${i + 1}. ${title}`}</span>
              {text}
            </li>
          ))}
        </ol>
      </Figure>
      <Valley path={descend(-0.5, 0.2, 10)} w={descend(-0.5, 0.2, 10)[10]} captions={false} />
    </div>
  )
}
