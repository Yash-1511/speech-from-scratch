import { Database, HelpCircle } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, DecisionMap, Figure, IsoBadge, IsoBlock, IsoCylinder, IsoStage, IsoWire, Packets, Segmented, Slider } from '../../../ui'
import { rings } from '../_shared/data'
import { LossChart } from '../_shared/LossChart'
import { NetMachine, NeuronMachine, SpeechMachine, Split } from '../_shared/machines'
import { accuracy, countWeights, createNet, forward, loss, predict, trainStep, type Activation, type Net } from '../_shared/mlp'
import { useTrainer } from '../_shared/useTrainer'
import '../_shared/learning.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'numbers', 'neuron', 'tryNeuron', 'check-neuron', 'myth', 'stack', 'bend', 'check-bend', 'layers', 'train', 'speech', 'recap'] as const
type Scene = (typeof SCENES)[number]

const SIZES = [2, 12, 12, 1]
const DATA = rings()
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))
const IN_LABELS = ['x', 'y']

function trained(act: Activation, steps = 400) {
  const net = createNet(SIZES, { seed: 1, act })
  for (let s = 0; s < steps; s++) trainStep(net, DATA.X, DATA.Y, { lr: 1 })
  return net
}

export function NeuralNetStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const [w, setW] = useState({ w1: 1.5, w2: -0.5, b: 0 })
  const [focus, setFocus] = useState(4)
  const [bendName, setBendName] = useState<Activation>('tanh')
  const neuron = useCallback((x: number, y: number) => sigmoid(w.w1 * x + w.w2 * y + w.b), [w])
  const neuronAcc = useMemo(() => DATA.X.filter((p, i) => neuron(p[0], p[1]) > 0.5 === DATA.Y[i] > 0.5).length / DATA.X.length, [neuron])

  useEffect(() => {
    if (scene === 'neuron' || scene === 'tryNeuron' || scene === 'check-neuron') setReadouts({ weights: 3, acc: Math.round(neuronAcc * 100) })
  }, [scene, neuronAcc, setReadouts])

  if (scene === 'problem') {
    return (
      <div className="ln-scene">
        <Split lean="even" left={<ProblemBench playing={playing} stepKey={stepIndex} />}>
          <Figure label={`${DATA.X.length} points · two numbers each`}>
            <DecisionMap X={DATA.X} Y={DATA.Y} size={230} label="A scatter of points: a blue disc in the centre, surrounded by a violet ring." />
          </Figure>
        </Split>
      </div>
    )
  }

  if (scene === 'numbers') return <Numbers focus={focus} setFocus={setFocus} playing={playing} stepKey={stepIndex} />

  if (scene === 'neuron' || scene === 'tryNeuron' || scene === 'check-neuron') {
    const p = DATA.X[focus]
    return (
      <div className="ln-scene">
        <NeuronMachine {...w} x={p[0]} y={p[1]} playing={playing} stepKey={stepIndex} height={134} label={`One neuron. The ringed point's x and y go through weights ${w.w1.toFixed(1)} and ${w.w2.toFixed(1)} into a sum block, the bias ${w.b.toFixed(1)} joins, and a squash block lights the output lamp.`} />
        <Split
          left={
            <Figure label={`The neuron's answer · ${Math.round(neuronAcc * 100)}% right`}>
              <DecisionMap fn={neuron} X={DATA.X} Y={DATA.Y} focus={focus} size={155} label="The plane coloured by one neuron's answer. A straight line separates blue from violet." />
            </Figure>
          }
        >
          {scene === 'tryNeuron' ? (
            <Controls>
              <Slider label="Weight on x (w1)" min={-4} max={4} step={0.1} value={w.w1} onChange={v => setW({ ...w, w1: v })} format={v => v.toFixed(1)} />
              <Slider label="Weight on y (w2)" min={-4} max={4} step={0.1} value={w.w2} onChange={v => setW({ ...w, w2: v })} format={v => v.toFixed(1)} />
              <Slider label="Bias (b)" min={-3} max={3} step={0.1} value={w.b} onChange={v => setW({ ...w, b: v })} format={v => v.toFixed(1)} />
            </Controls>
          ) : (
            <p className="ln-verdict">Blue where the sum is above zero, violet below. The border, where the sum is exactly zero, is always a straight line.</p>
          )}
        </Split>
      </div>
    )
  }

  if (scene === 'stack' || scene === 'myth') return <Stack playing={playing} stepKey={stepIndex} />
  if (scene === 'bend' || scene === 'check-bend') return <Bend bendName={bendName} setBendName={setBendName} playing={playing} stepKey={stepIndex} />
  if (scene === 'layers') return <Layers playing={playing} stepKey={stepIndex} />
  if (scene === 'train') return <Train playing={playing} stepKey={stepIndex} />
  if (scene === 'speech') return <Speech playing={playing} stepKey={stepIndex} />
  return <Recap playing={playing} stepKey={stepIndex} />
}

interface Motion {
  playing: boolean
  stepKey: unknown
}

const STORE = { x: 0, y: 0, r: 0.9, h: 1.3 }
const ASK = { x: 3.2, y: -3.2, w: 1.4, d: 1.4, h: 1 }

/** The points wait in their store; the program that should sort them is still a question mark. */
function ProblemBench({ playing, stepKey }: Motion) {
  const route = { from: [STORE.x + 0.9, STORE.y, 0.5] as [number, number, number], to: [ASK.x, ASK.y + 0.7, 0.5] as [number, number, number], elbow: 'x' as const }
  return (
    <IsoStage width={260} height={250} unit={34} fit pad={12} label="A store of 160 points sends blue and violet packets to a block marked with a question mark: the program we do not have yet.">
      <IsoCylinder {...STORE} tone="sand" rings={2} icon={Database} label="160 points" />
      <IsoWire {...route} />
      <Packets {...route} tone="blue" count={2} playing={playing} stepKey={stepKey} duration={1800} />
      <Packets {...route} tone="violet" count={2} playing={playing} stepKey={stepKey} duration={1800} reverse />
      <IsoBlock {...ASK} tone="red" icon={HelpCircle} sublabel="which program?" />
      <IsoBadge at={[ASK.x + 0.7, ASK.y + 0.7, ASK.h]} dy={-26} value="one line? no" tone="red" />
    </IsoStage>
  )
}

function Numbers({ focus, setFocus, playing, stepKey }: { focus: number; setFocus: (i: number) => void } & Motion) {
  const net = useMemo(() => trained('tanh'), [])
  const { acts } = forward(net, DATA.X[focus])
  const p = DATA.X[focus]
  return (
    <div className="ln-scene">
      <NetMachine net={net} acts={acts} inputLabels={IN_LABELS} outputLabel="blue?" playing={playing} stepKey={stepKey} height={180} label="A network as a machine: two input cubes on the left, two rows of twelve neuron cubes, one output cube on the right. Cubes are coloured by their value, lines by their weight." />
      <Split
        left={
          <Figure label={`Point ${focus + 1} · x ${p[0].toFixed(2)}, y ${p[1].toFixed(2)}`}>
            <DecisionMap X={DATA.X} Y={DATA.Y} focus={focus} size={150} label="The points again. One point has a dark ring around it." />
          </Figure>
        }
      >
        <p className="ln-verdict">The ringed point goes in as two numbers. One number comes out on the right: how sure the network is that the point is blue, near 1 in the middle and near 0 on the ring.</p>
        <Controls>
          <button type="button" className="kit-btn" onClick={() => setFocus((focus + 37) % DATA.X.length)}>
            Pick another point
          </button>
        </Controls>
      </Split>
    </div>
  )
}

/** The predict step: two layers of plain weighted sums, before the learner sees what they can draw. */
function Stack({ playing, stepKey }: Motion) {
  const setReadouts = useReadouts()
  const net = useMemo(() => createNet(SIZES, { seed: 1, act: 'none' }), [])
  useEffect(() => setReadouts({ weights: countWeights(SIZES) }), [setReadouts])
  return (
    <div className="ln-scene">
      <Figure label="Two layers of twelve neurons · no bend" caption="Every neuron is a weighted sum of the row before it. Nothing else happens between the layers.">
        <NetMachine net={net} inputLabels={IN_LABELS} outputLabel="blue?" playing={playing} stepKey={stepKey} height={300} label="A network with two inputs, two layers of twelve neurons and one output. The neurons only add, with no bend between layers." />
      </Figure>
    </div>
  )
}

const BEND_FNS: Record<Activation, (z: number) => number> = { none: z => z, relu: z => Math.max(0, z), tanh: Math.tanh }
const BEND_NAMES: Record<Activation, string> = { none: 'no bend', relu: 'ReLU', tanh: 'tanh' }

function Bend({ bendName, setBendName, playing, stepKey }: { bendName: Activation; setBendName: (a: Activation) => void } & Motion) {
  const setReadouts = useReadouts()
  const nets = useMemo(() => ({ none: trained('none'), relu: trained('relu'), tanh: trained('tanh') }), [])
  const net = nets[bendName]
  const fn = useCallback((x: number, y: number) => predict(net, [x, y]), [net])
  const acc = accuracy(net, DATA.X, DATA.Y)
  useEffect(() => setReadouts({ weights: countWeights(SIZES), acc: Math.round(acc * 100), loss: loss(net, DATA.X, DATA.Y).toFixed(3) }), [net, acc, setReadouts])
  const curve = Array.from({ length: 81 }, (_, i) => -3 + (i * 6) / 80)
  const f = BEND_FNS[bendName]
  const px = (z: number) => 20 + ((z + 3) / 6) * 260
  const py = (v: number) => 56 - v * 17
  return (
    <div className="ln-scene">
      <Split
        lean="even"
        left={
          <>
            <NetMachine net={net} acts={forward(net, DATA.X[4]).acts} bend={BEND_NAMES[bendName]} inputLabels={IN_LABELS} outputLabel="blue?" playing={playing} stepKey={stepKey} width={340} height={260} label={`The trained two-layer network with ${BEND_NAMES[bendName]} after each layer, shown by a green pill over each row of neurons.`} />
            <Controls>
              <Segmented
                label="Bend after each sum"
                value={bendName}
                onChange={setBendName}
                options={[
                  { value: 'none', label: 'None' },
                  { value: 'relu', label: 'ReLU' },
                  { value: 'tanh', label: 'tanh' },
                ]}
              />
            </Controls>
          </>
        }
      >
        <Figure label={`The bend · ${bendName === 'none' ? 'none (a straight line)' : bendName === 'relu' ? 'ReLU: max(0, sum)' : 'tanh'}`}>
          <svg className="ln-svg" viewBox="0 0 300 110" role="img" aria-label={`Plot of the ${bendName} function from minus 3 to 3.`}>
            <line x1={20} x2={280} y1={py(0)} y2={py(0)} className="ln-axis" />
            <line x1={px(0)} x2={px(0)} y1={10} y2={106} className="ln-axis" />
            <polyline className="ln-curve" points={curve.map(z => `${px(z)},${py(Math.max(-2.8, Math.min(2.8, f(z))))}`).join(' ')} />
            <text x={276} y={py(0) - 8} textAnchor="end" className="ln-tick">sum</text>
            <text x={px(0) + 6} y={22} className="ln-tick">out</text>
          </svg>
        </Figure>
        <Figure label={`Trained · ${Math.round(acc * 100)}% right`}>
          <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} size={125} label={`The answer of a trained two-layer network using ${bendName}. Accuracy ${Math.round(acc * 100)} percent.`} />
        </Figure>
      </Split>
    </div>
  )
}

function Layers({ playing, stepKey }: Motion) {
  const setReadouts = useReadouts()
  const net = useMemo(() => trained('tanh'), [])
  const [pick, setPick] = useState(0)
  useEffect(() => setReadouts({ weights: countWeights(SIZES), acc: Math.round(accuracy(net, DATA.X, DATA.Y) * 100), loss: loss(net, DATA.X, DATA.Y).toFixed(3) }), [net, setReadouts])
  const nIn = 2
  const unit = useCallback((x: number, y: number) => (Math.tanh(net.W[0][pick * nIn] * x + net.W[0][pick * nIn + 1] * y + net.b[0][pick]) + 1) / 2, [net, pick])
  const whole = useCallback((x: number, y: number) => predict(net, [x, y]), [net])
  // Only the picked neuron's two weights stay lit in the first layer.
  const edges = useMemo(() => net.W.map((w, l) => (l === 0 ? w.map((v, k) => (Math.floor(k / nIn) === pick ? v : v * 0.08)) : w)), [net, pick])
  return (
    <div className="ln-scene">
      <Split
        lean="even"
        left={<NetMachine net={net} edges={edges} acts={forward(net, DATA.X[4]).acts} activeLayer={0} bend="tanh" inputLabels={IN_LABELS} outputLabel="blue?" playing={playing} stepKey={stepKey} width={340} height={300} label={`The trained network with the two weights into layer-1 neuron ${pick + 1} lit.`} />}
      >
        <div className="ln-row">
          <Figure label={`Neuron ${pick + 1} of 12`}>
            <DecisionMap fn={unit} X={DATA.X} Y={DATA.Y} size={140} label={`The answer of first-layer neuron ${pick + 1}: one straight border.`} />
          </Figure>
          <Figure label="All 205 weights">
            <DecisionMap fn={whole} X={DATA.X} Y={DATA.Y} size={140} label="The answer of the whole network: a closed curve around the blue points." />
          </Figure>
        </div>
      </Split>
      <Controls>
        <Slider label="Neuron in layer 1" min={0} max={11} value={pick} onChange={setPick} format={v => `${v + 1}`} />
      </Controls>
    </div>
  )
}

function Train({ playing, stepKey }: Motion) {
  const setReadouts = useReadouts()
  const [seed, setSeed] = useState(4)
  const makeNet = useCallback(() => createNet(SIZES, { seed }), [seed])
  const t = useTrainer({ makeNet, X: DATA.X, Y: DATA.Y, lr: 1, totalSteps: 400, stepsPerFrame: 3, playing })
  const fn = useMemo(() => {
    const snapshot: Net = { ...t.net, W: t.net.W.map(w => w.slice()), b: t.net.b.map(v => v.slice()) }
    return (x: number, y: number) => predict(snapshot, [x, y])
  }, [t.net, t.version])
  const acc = accuracy(t.net, DATA.X, DATA.Y)
  const current = t.losses.length ? t.losses[t.losses.length - 1] : loss(t.net, DATA.X, DATA.Y)
  useEffect(() => setReadouts({ weights: countWeights(SIZES), acc: Math.round(acc * 100), loss: current.toFixed(3) }), [acc, current, setReadouts])
  return (
    <div className="ln-scene">
      <Split
        lean="object"
        left={<NetMachine net={t.net} inputLabels={IN_LABELS} outputLabel="blue?" playing={playing && t.running} stepKey={stepKey} width={340} height={250} label={`The network's weights at step ${t.done} of 400. Line thickness shows the size of each weight.`} />}
      >
        <Figure label={`Step ${t.done} of 400 · ${Math.round(acc * 100)}% right`}>
          <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} size={150} version={t.version} label="The network's answer over the plane, changing as it trains." />
        </Figure>
      </Split>
      <LossChart series={[{ id: 'loss', label: 'loss', values: t.losses }]} xMax={400} width={560} height={110} yRange={[0, 0.8]} label="Loss falling as the network trains." />
      <div className="ln-buttons">
        <button type="button" className="kit-btn" onClick={t.start} disabled={t.running}>
          {t.done === 0 ? 'Train' : t.done >= 400 ? 'Train again' : t.running ? 'Training…' : 'Keep training'}
        </button>
        <button type="button" className="kit-btn" onClick={() => setSeed(s => s + 1)}>
          New random weights
        </button>
      </div>
    </div>
  )
}

const SIZES_KNOWN = [
  ['This lesson', '205 weights'],
  ['sfs tiny model', 'about 5 million'],
  ['Whisper tiny', '39 million'],
  ['Whisper large', '1 550 million'],
]

function Speech({ playing, stepKey }: Motion) {
  return (
    <div className="ln-scene">
      <Figure label="The same machine, bigger" caption="One frame of sound goes in as 80 numbers, one per mel band. One score per letter comes out. In between: weighted sums and bends.">
        <SpeechMachine playing={playing} stepKey={stepKey} active={1} letter={0} height={230} label="A spectrogram frame goes into a stack of four layers, and scores for letters come out onto a tray." />
      </Figure>
      <ul className="ln-cards">
        {SIZES_KNOWN.map(([name, size], i) => (
          <li key={name} className={i === 0 ? 'is-active' : undefined}>
            <span className="label">{name}</span>
            {size}
          </li>
        ))}
      </ul>
    </div>
  )
}

const RECAP = [
  ['Numbers in', 'x and y, or 80 bands.'],
  ['Weighted sum', 'Multiply, add, add a bias.'],
  ['Bend', 'tanh or ReLU, so borders curve.'],
  ['Layers', 'Rows of neurons, a few deep.'],
  ['Numbers out', 'A score per answer.'],
]

function Recap({ playing, stepKey }: Motion) {
  const net = useMemo(() => trained('tanh'), [])
  return (
    <div className="ln-scene">
      <NetMachine net={net} acts={forward(net, DATA.X[0]).acts} bend="tanh" inputLabels={IN_LABELS} outputLabel="blue?" playing={playing} stepKey={stepKey} height={240} label="The trained network with one point flowing through it." />
      <ol className="ln-cards">
        {RECAP.map(([t, d]) => (
          <li key={t}>
            <span className="label">{t}</span>
            {d}
          </li>
        ))}
      </ol>
    </div>
  )
}
