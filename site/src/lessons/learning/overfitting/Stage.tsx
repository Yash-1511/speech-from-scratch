import { useCallback, useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, Segmented, Slider, Toggle, Legend } from '../../../ui'
import { noisyCurve, truth, type Points } from '../_shared/data'
import { LossChart } from '../_shared/LossChart'
import { adamState, cloneNet, countWeights, createNet, loss, predict, trainStep, type Net } from '../_shared/mlp'
import { useTrainer } from '../_shared/useTrainer'
import { HoldoutMachine, SplitMachine, Split } from '../_shared/machines'
import '../_shared/learning.css'
import './overfitting.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'myth', 'holdout', 'curves', 'check-loss', 'predict', 'tryGap', 'earlyStop', 'fixes', 'check-gap', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

const NOISE = 0.3
const VAL = noisyCurve(80, 99, NOISE)
const STEPS = 1200
const LR = 0.02
const SIZES_N = [8, 12, 20, 40, 80]
const WIDTHS = [2, 4, 8, 16, 32, 48]
const trainSet = (n: number) => noisyCurve(n, 7, NOISE)
const makeFor = (w: number) => () => createNet([1, w, w, 1], { seed: 2, out: 'linear' })

/** Train to the end at once. Keeps the network from the step with the lowest validation loss too. */
function runAll(n: number, w: number, weightDecay = 0) {
  const data = trainSet(n)
  const net = makeFor(w)()
  const adam = adamState(net)
  const train: number[] = []
  const val: number[] = []
  let best = { step: 0, loss: Infinity, net: cloneNet(net) }
  for (let s = 0; s < STEPS; s++) {
    train.push(trainStep(net, data.X, data.Y, { lr: LR, optimizer: 'adam', adam, weightDecay }))
    const v = loss(net, VAL.X, VAL.Y)
    val.push(v)
    if (v < best.loss) best = { step: s, loss: v, net: cloneNet(net) }
  }
  return { data, net, train, val, best }
}

export function OverfittingStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const memorised = useMemo(() => runAll(8, 48), [])
  const [showVal, setShowVal] = useState(true)

  useEffect(() => {
    if (scene === 'problem' || scene === 'myth') setReadouts({ train: loss(memorised.net, memorised.data.X, memorised.data.Y).toFixed(3), val: '—', points: 8, weights: countWeights([1, 48, 48, 1]) })
    if (scene === 'holdout') setReadouts({ train: loss(memorised.net, memorised.data.X, memorised.data.Y).toFixed(3), val: loss(memorised.net, VAL.X, VAL.Y).toFixed(3), points: 8, weights: countWeights([1, 48, 48, 1]) })
  }, [scene, memorised, setReadouts])

  if (scene === 'problem' || scene === 'myth' || scene === 'holdout') {
    return (
      <div className="ln-scene">
        <HoldoutMachine
          trainLabel="8 points"
          checkLabel={scene === 'holdout' ? '80 held out' : undefined}
          trainLoss={`train ${loss(memorised.net, memorised.data.X, memorised.data.Y).toFixed(3)}`}
          valLoss={scene === 'holdout' ? `val ${loss(memorised.net, VAL.X, VAL.Y).toFixed(2)}` : undefined}
          playing={playing}
          stepKey={stepIndex}
          width={640}
          height={150}
          label={scene === 'holdout' ? 'Eight training points teach the model along a blue wire; eighty held-out points check its answers along a pink wire.' : 'Eight training points teach the model along a blue wire.'}
        />
        <Figure label={scene !== 'holdout' ? '8 training points · 2 497 weights' : 'The same model, checked on 80 new points'}>
          <CurveFit net={memorised.net} train={memorised.data} showVal={scene === 'holdout' && showVal} label="A wiggly curve that passes through eight training points." />
        </Figure>
        {scene === 'holdout' && (
          <Controls>
            <Toggle label="Show the held-out points" checked={showVal} onChange={setShowVal} />
          </Controls>
        )}
      </div>
    )
  }
  if (scene === 'curves' || scene === 'check-loss') return <Live playing={playing} fixed />
  if (scene === 'predict') return <Gap run={memorised} />
  if (scene === 'tryGap') return <Live playing={playing} />
  if (scene === 'earlyStop') return <EarlyStop />
  if (scene === 'fixes' || scene === 'check-gap') return <Fixes />
  if (scene === 'case') return <Splits playing={playing} stepKey={stepIndex} />
  return <Recap playing={playing} stepKey={stepIndex} />
}

const PW = 600
const PH = 340
/** The loss chart's drawing size: nearly square so it fills its column. */
const CW = 560
const CH = 420
const px = (x: number) => 20 + ((x + 1) / 2) * (PW - 40)
const py = (y: number) => PH / 2 - Math.max(-1.9, Math.min(1.9, y)) * (PH / 4.2)

function CurveFit({ net, extra, train, showVal, showTruth = false, label }: { net: Net; extra?: Net; train: Points; showVal: boolean; showTruth?: boolean; label: string }) {
  const xs = Array.from({ length: 161 }, (_, i) => -1 + i / 80)
  const path = (f: (x: number) => number) => xs.map(x => `${px(x).toFixed(1)},${py(f(x)).toFixed(1)}`).join(' ')
  return (
    <svg className="ln-svg" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={label}>
      <line x1={20} x2={PW - 20} y1={PH / 2} y2={PH / 2} className="ln-axis" />
      {showTruth && <polyline points={path(truth)} className="ov-truth" />}
      {showVal && VAL.X.map((p, i) => <circle key={`v${i}`} cx={px(p[0])} cy={py(VAL.Y[i])} r={4} className="ov-held" />)}
      {extra && <polyline points={path(x => predict(extra, [x]))} className="ov-model is-extra" />}
      <polyline points={path(x => predict(net, [x]))} className="ov-model" />
      {train.X.map((p, i) => (
        <circle key={`t${i}`} cx={px(p[0])} cy={py(train.Y[i])} r={6} className="ov-train" />
      ))}
    </svg>
  )
}

function Live({ playing, fixed = false }: { playing: boolean; fixed?: boolean }) {
  const setReadouts = useReadouts()
  const [nIdx, setNIdx] = useState(1)
  const [wIdx, setWIdx] = useState(5)
  const n = SIZES_N[nIdx]
  const w = WIDTHS[wIdx]
  const data = useMemo(() => trainSet(n), [n])
  const makeNet = useMemo(() => makeFor(w), [w])
  const watch = useCallback((net: Net) => loss(net, VAL.X, VAL.Y), [])
  const perFrame = Math.max(2, Math.round(60000 / (n * w * w + 1)))
  const t = useTrainer({ makeNet, X: data.X, Y: data.Y, lr: LR, totalSteps: STEPS, stepsPerFrame: perFrame, optimizer: 'adam', watch, playing })
  const { reset } = t
  useEffect(() => reset(), [data, reset])
  const snap = useMemo(() => cloneNet(t.net), [t.net, t.version])
  const trainLoss = t.losses.length ? t.losses[t.losses.length - 1] : loss(t.net, data.X, data.Y)
  const valLoss = t.watched[t.watched.length - 1] ?? 0
  const weights = countWeights([1, w, w, 1])
  useEffect(() => setReadouts({ train: trainLoss.toFixed(3), val: valLoss.toFixed(3), points: n, weights }), [trainLoss, valLoss, n, weights, setReadouts])
  const series = [
    { id: 'train', label: 'training loss', values: t.losses, tone: 'accent' as const },
    { id: 'val', label: 'validation loss', values: t.watched.slice(1), tone: 'data' as const },
  ]
  const ghost = useMemo(() => (n === 12 && w === 48 ? runAll(12, 48) : null), [n, w])
  const shown = ghost ? [{ id: 'g-train', label: '', values: ghost.train, ghost: true }, { id: 'g-val', label: '', values: ghost.val, ghost: true }, ...series] : series
  const gap = valLoss - trainLoss
  return (
    <div className="ln-scene">
      <div className="ln-row ov-board">
        <Figure label={`${n} training points · ${weights.toLocaleString('en-US').replace(',', ' ')} weights`}>
          <CurveFit net={snap} train={data} showVal label="The model's curve with training points filled and validation points hollow." />
        </Figure>
        <Figure label={`Step ${t.done} of ${STEPS}`}>
          <LossChart series={shown} xMax={STEPS} logY yRange={[0.001, 2]} marker={ghost ? { x: ghost.best.step, label: 'overfitting starts' } : undefined} width={CW} height={CH} label="Training loss and validation loss over the steps." />
          <Legend items={series.map(s => ({ label: s.label, tone: s.tone }))} />
        </Figure>
      </div>
      <Controls>
        {!fixed && <Slider label="Training points" min={0} max={SIZES_N.length - 1} value={nIdx} onChange={setNIdx} format={i => String(SIZES_N[i])} />}
        {!fixed && <Slider label="Neurons per layer" min={0} max={WIDTHS.length - 1} value={wIdx} onChange={setWIdx} format={i => String(WIDTHS[i])} />}
        <div className="ln-buttons">
          <button type="button" className="kit-btn" onClick={t.start} disabled={t.running}>
            {t.running ? 'Training…' : t.done >= STEPS ? 'Train again' : 'Train'}
          </button>
        </div>
      </Controls>
      {!fixed && t.done > 0 && (
        <p className="ln-verdict" aria-live="polite">
          {t.done < STEPS ? 'Training…' : gap > 0.12 ? `Overfitting. Validation loss is ${(valLoss / Math.max(trainLoss, 1e-3)).toFixed(0)} times the training loss. The model learned the noise.` : gap > 0.04 ? 'A small gap. The model fits its points a little better than new ones.' : 'The two curves stay together. What the model learned also holds for new points.'}
        </p>
      )}
    </div>
  )
}

/** The predict step: the finished 8-point run, wide gap and all, with no sliders yet. */
function Gap({ run }: { run: ReturnType<typeof runAll> }) {
  const setReadouts = useReadouts()
  const weights = countWeights([1, 48, 48, 1])
  useEffect(() => setReadouts({ train: run.train[STEPS - 1].toFixed(3), val: run.val[STEPS - 1].toFixed(3), points: 8, weights }), [run, weights, setReadouts])
  return (
    <div className="ln-scene">
      <div className="ln-row ov-board">
        <Figure label={`8 training points · ${weights.toLocaleString('en-US').replace(',', ' ')} weights`}>
          <CurveFit net={run.net} train={run.data} showVal label="The model's curve with training points filled and validation points hollow." />
        </Figure>
        <Figure label={`After ${STEPS} steps`}>
          <LossChart
            series={[
              { id: 'train', label: 'training loss', values: run.train, tone: 'accent' },
              { id: 'val', label: 'validation loss', values: run.val, tone: 'data' },
            ]}
            xMax={STEPS}
            logY
            yRange={[0.001, 2]}
            marker={{ x: run.best.step, label: 'overfitting starts' }}
            width={CW}
            height={CH}
            label="Training loss falls far below validation loss."
          />
        </Figure>
      </div>
    </div>
  )
}

function EarlyStop() {
  const setReadouts = useReadouts()
  const run = useMemo(() => runAll(20, 48), [])
  useEffect(() => setReadouts({ train: run.train[run.best.step].toFixed(3), val: run.best.loss.toFixed(3), points: 20, weights: countWeights([1, 48, 48, 1]) }), [run, setReadouts])
  const [which, setWhich] = useState<'best' | 'last'>('best')
  return (
    <div className="ln-scene">
      <div className="ln-row ov-board is-chart-first">
        <Figure label={`Validation loss is lowest at step ${run.best.step + 1}`}>
          <LossChart
            series={[
              { id: 'train', label: 'training loss', values: run.train, tone: 'accent' },
              { id: 'val', label: 'validation loss', values: run.val, tone: 'data' },
            ]}
            xMax={STEPS}
            logY
            yRange={[0.001, 2]}
            marker={{ x: run.best.step, label: 'stop here' }}
            width={CW}
            height={CH}
            label="Training loss keeps falling. Validation loss falls, reaches its lowest point, then rises."
          />
        </Figure>
        <Figure label={which === 'best' ? `The model saved at step ${run.best.step + 1}` : `The model after all ${STEPS} steps`} caption={which === 'best' ? 'A smooth curve. It ignores the noise.' : 'Later training bent the curve toward single noisy points.'}>
          <CurveFit net={which === 'best' ? run.best.net : run.net} train={run.data} showVal showTruth label="The model's curve at the chosen step." />
        </Figure>
      </div>
      <Controls>
        <Segmented
          label="Show the model from"
          value={which}
          onChange={setWhich}
          options={[
            { value: 'best', label: 'The lowest validation loss' },
            { value: 'last', label: 'The last step' },
          ]}
        />
      </Controls>
    </div>
  )
}

function Fixes() {
  const setReadouts = useReadouts()
  const [decay, setDecay] = useState(false)
  const plain = useMemo(() => runAll(12, 48), [])
  const decayed = useMemo(() => runAll(12, 48, 0.01), [])
  const run = decay ? decayed : plain
  useEffect(() => setReadouts({ train: run.train[STEPS - 1].toFixed(3), val: run.val[STEPS - 1].toFixed(3), points: 12, weights: countWeights([1, 48, 48, 1]) }), [run, setReadouts])
  return (
    <div className="ln-scene">
      <div className="ln-row ln-row-wide">
        <Figure label={`12 points · 2 497 weights · ${decay ? 'with' : 'no'} weight decay`}>
          <CurveFit net={run.net} train={run.data} showVal label="The model's curve with or without weight decay." />
        </Figure>
        <Figure label="Loss per step">
          <LossChart
            series={[
              { id: 'train', label: 'training loss', values: run.train, tone: 'accent' },
              { id: 'val', label: 'validation loss', values: run.val, tone: 'data' },
            ]}
            xMax={STEPS}
            logY
            yRange={[0.001, 2]}
            width={330}
            height={150}
            label="Training and validation loss for this run."
          />
        </Figure>
      </div>
      <Controls>
        <Toggle label="Weight decay: pull every weight toward zero" checked={decay} onChange={setDecay} />
      </Controls>
      <ul className="ln-cards">
        <li><span className="label">More data</span>Harder to memorise. The best fix when you can get it.</li>
        <li><span className="label">Smaller model</span>Fewer weights to store noise in.</li>
        <li className={decay ? 'is-active' : ''}><span className="label">Weight decay</span>Big weights cost extra, so curves stay smooth.</li>
      </ul>
    </div>
  )
}

function Splits({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <div className="ln-scene">
      <Figure label="One dataset, three parts · no recording in more than one">
        <SplitMachine names={['training · 80%', 'validation · 10%', 'test · 10%']} playing={playing} stepKey={stepKey} height={190} label="One store of recordings pours into three: a big blue training store with 80 percent, a pink validation store with 10 percent and a locked test store with 10 percent." />
      </Figure>
      <ul className="ln-cards">
        <li><span className="label">Whisper</span>Its makers removed recordings that overlapped with the TED-LIUM 3 test set before training.</li>
        <li><span className="label">Rule</span>Pick settings with the validation set. Report the test set once.</li>
        <li><span className="label">This course</span><code>sfs.train</code> measures validation WER every few hundred steps.</li>
      </ul>
    </div>
  )
}

function Recap({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  const run = useMemo(() => runAll(12, 48), [])
  return (
    <div className="ln-scene">
      <Split lean="even" left={<HoldoutMachine trainLabel="training" checkLabel="held out" trainLoss={`train ${run.train[STEPS - 1].toFixed(3)}`} valLoss={`val ${run.val[STEPS - 1].toFixed(2)}`} playing={playing} stepKey={stepKey} label="Training points teach the model; held-out points check it." />}>
        <Figure label="The picture to remember" caption="Training loss always goes down. Validation loss tells you when learning has turned into memorising.">
          <LossChart
            series={[
              { id: 'train', label: 'training loss', values: run.train, tone: 'accent' },
              { id: 'val', label: 'validation loss', values: run.val, tone: 'data' },
            ]}
            xMax={STEPS}
            logY
            yRange={[0.001, 2]}
            marker={{ x: run.best.step, label: 'best check' }}
            width={300}
            height={220}
            label="Training loss falls to almost zero while validation loss rises after an early minimum."
          />
        </Figure>
      </Split>
    </div>
  )
}
