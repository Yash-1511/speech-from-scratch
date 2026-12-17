import { useCallback, useEffect, useMemo, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, Segmented, Slider, DecisionMap } from '../../../ui'
import { rings } from '../_shared/data'
import { LossChart } from '../_shared/LossChart'
import { accuracy, countWeights, createNet, forward, loss, predict, trainStep, type Activation, type Net } from '../_shared/mlp'
import { NetDiagram } from '../_shared/NetDiagram'
import { useTrainer } from '../_shared/useTrainer'
import '../_shared/learning.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'numbers', 'neuron', 'tryNeuron', 'check-neuron', 'myth', 'stack', 'bend', 'check-bend', 'layers', 'train', 'speech', 'recap'] as const
type Scene = (typeof SCENES)[number]

const SIZES = [2, 12, 12, 1]
const DATA = rings()
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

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
        <Figure label={`${DATA.X.length} points · two numbers each`} caption="Blue points sit in the middle. Violet points sit in a ring around them. No single straight line can split the two.">
          <DecisionMap X={DATA.X} Y={DATA.Y} size={320} label="A scatter of points: a blue disc in the centre, surrounded by a violet ring." />
        </Figure>
      </div>
    )
  }

  if (scene === 'numbers') return <Numbers focus={focus} setFocus={setFocus} />

  if (scene === 'neuron' || scene === 'tryNeuron' || scene === 'check-neuron') {
    const p = DATA.X[focus]
    const sum = w.w1 * p[0] + w.w2 * p[1] + w.b
    return (
      <div className="ln-scene">
        <div className="ln-row ln-row-wide">
          <Figure label="One neuron" caption={scene === 'tryNeuron' ? undefined : 'Multiply each input by its weight, add them up, add the bias.'}>
            <pre className="ln-eq" aria-label="The weighted sum for the ringed point">
              {`sum = w1 × x + w2 × y + b\n    = ${w.w1.toFixed(1)} × ${p[0].toFixed(2)} + ${w.w2.toFixed(1)} × ${p[1].toFixed(2)} + ${w.b.toFixed(1)}\n    = `}
              <span className={sum >= 0 ? 'hot' : 'cool'}>{sum.toFixed(2)}</span>
              {`\nsquash(sum) = `}
              <span className={sum >= 0 ? 'hot' : 'cool'}>{sigmoid(sum).toFixed(2)}</span>
              {sum >= 0 ? '  → says "blue"' : '  → says "violet"'}
            </pre>
            {scene === 'tryNeuron' && (
              <Controls>
                <Slider label="Weight on x (w1)" min={-4} max={4} step={0.1} value={w.w1} onChange={v => setW({ ...w, w1: v })} format={v => v.toFixed(1)} />
                <Slider label="Weight on y (w2)" min={-4} max={4} step={0.1} value={w.w2} onChange={v => setW({ ...w, w2: v })} format={v => v.toFixed(1)} />
                <Slider label="Bias (b)" min={-3} max={3} step={0.1} value={w.b} onChange={v => setW({ ...w, b: v })} format={v => v.toFixed(1)} />
              </Controls>
            )}
          </Figure>
          <Figure label={`What the neuron answers everywhere · ${Math.round(neuronAcc * 100)}% right`} caption="Blue where the sum is above zero, violet below. The border is always a straight line.">
            <DecisionMap fn={neuron} X={DATA.X} Y={DATA.Y} focus={focus} size={270} label="The plane coloured by one neuron's answer. A straight line separates blue from violet." />
          </Figure>
        </div>
        {scene === 'tryNeuron' && (
          <p className="ln-verdict" aria-live="polite">
            {neuronAcc >= 0.7 ? 'That is about as good as one straight line gets. The ring still wraps around both sides.' : neuronAcc >= 0.6 ? 'Better. Can you push past 70%? A straight line will not get much further.' : 'Turn the line so more blue points fall on the blue side.'}
          </p>
        )}
      </div>
    )
  }

  if (scene === 'stack' || scene === 'myth') return <Stack />
  if (scene === 'bend' || scene === 'check-bend') return <Bend bendName={bendName} setBendName={setBendName} />
  if (scene === 'layers') return <Layers />
  if (scene === 'train') return <Train playing={playing} />
  if (scene === 'speech') return <Speech />
  return <Recap />
}

function Numbers({ focus, setFocus }: { focus: number; setFocus: (i: number) => void }) {
  const net = useMemo(() => trained('tanh'), [])
  const { acts } = forward(net, DATA.X[focus])
  const p = DATA.X[focus]
  return (
    <div className="ln-scene">
      <div className="ln-row ln-row-wide">
        <Figure label={`Point ${focus + 1} · x = ${p[0].toFixed(2)}, y = ${p[1].toFixed(2)}`} caption="Every point is just two numbers: how far right and how far up.">
          <DecisionMap X={DATA.X} Y={DATA.Y} focus={focus} size={260} label="The points again. One point has a dark ring around it." />
        </Figure>
        <Figure label="Numbers in, numbers out" caption="The two numbers go in on the left. One number comes out on the right: how sure the network is that the point is blue.">
          <NetDiagram net={net} acts={acts} inputLabels={['x', 'y']} outputLabel="blue?" label="A network diagram. Two inputs on the left, two layers of twelve neurons, one output on the right. Neurons are shaded by their value." />
        </Figure>
      </div>
      <Controls>
        <button type="button" className="kit-btn" onClick={() => setFocus((focus + 37) % DATA.X.length)}>
          Pick another point
        </button>
        <p className="kit-hint">The output is near 1 for middle points and near 0 for ring points.</p>
      </Controls>
    </div>
  )
}

/** The predict step: two layers of plain weighted sums, before the learner sees what they can draw. */
function Stack() {
  const setReadouts = useReadouts()
  const net = useMemo(() => createNet(SIZES, { seed: 1, act: 'none' }), [])
  useEffect(() => setReadouts({ weights: countWeights(SIZES) }), [setReadouts])
  return (
    <div className="ln-scene">
      <Figure label="Two layers of twelve neurons · no bend" caption="Every neuron is a weighted sum of the column before it. Nothing else happens between the layers.">
        <NetDiagram net={net} inputLabels={['x', 'y']} outputLabel="blue?" label="A network with two inputs, two layers of twelve neurons and one output. The neurons only add, with no bend between layers." />
      </Figure>
    </div>
  )
}

const BEND_FNS: Record<Activation, (z: number) => number> = { none: z => z, relu: z => Math.max(0, z), tanh: Math.tanh }

function Bend({ bendName, setBendName }: { bendName: Activation; setBendName: (a: Activation) => void }) {
  const setReadouts = useReadouts()
  const nets = useMemo(() => ({ none: trained('none'), relu: trained('relu'), tanh: trained('tanh') }), [])
  const net = nets[bendName]
  const fn = useCallback((x: number, y: number) => predict(net, [x, y]), [net])
  const acc = accuracy(net, DATA.X, DATA.Y)
  useEffect(() => setReadouts({ weights: countWeights(SIZES), acc: Math.round(acc * 100), loss: loss(net, DATA.X, DATA.Y).toFixed(3) }), [net, acc, setReadouts])
  const curve = Array.from({ length: 81 }, (_, i) => -3 + (i * 6) / 80)
  const f = BEND_FNS[bendName]
  const px = (z: number) => 20 + ((z + 3) / 6) * 260
  const py = (v: number) => 110 - v * 32
  return (
    <div className="ln-scene">
      <div className="ln-row">
        <Figure label={`The bend · ${bendName === 'none' ? 'none (a straight line)' : bendName === 'relu' ? 'ReLU: max(0, z)' : 'tanh'}`} caption="The bend is applied to every neuron's sum before it goes on.">
          <svg className="ln-svg" viewBox="0 0 300 220" role="img" aria-label={`Plot of the ${bendName} function from minus 3 to 3.`}>
            <line x1={20} x2={280} y1={py(0)} y2={py(0)} className="ln-axis" />
            <line x1={px(0)} x2={px(0)} y1={10} y2={210} className="ln-axis" />
            <polyline fill="none" stroke="var(--accent)" strokeWidth={3} points={curve.map(z => `${px(z)},${py(Math.max(-3, Math.min(3, f(z))))}`).join(' ')} />
            <text x={276} y={py(0) - 6} textAnchor="end" className="ln-tick">sum</text>
            <text x={px(0) + 6} y={20} className="ln-tick">out</text>
          </svg>
        </Figure>
        <Figure label={`Two layers, trained · ${Math.round(acc * 100)}% right`} caption={bendName === 'none' ? 'Without a bend, stacked sums are still one sum. The border stays straight.' : 'With a bend, the layers can curve the border around the middle.'}>
          <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} size={260} label={`The answer of a trained two-layer network using ${bendName}. Accuracy ${Math.round(acc * 100)} percent.`} />
        </Figure>
      </div>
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
    </div>
  )
}

function Layers() {
  const setReadouts = useReadouts()
  const net = useMemo(() => trained('tanh'), [])
  const [pick, setPick] = useState(0)
  useEffect(() => setReadouts({ weights: countWeights(SIZES), acc: Math.round(accuracy(net, DATA.X, DATA.Y) * 100), loss: loss(net, DATA.X, DATA.Y).toFixed(3) }), [net, setReadouts])
  const nIn = 2
  const unit = useCallback((x: number, y: number) => (Math.tanh(net.W[0][pick * nIn] * x + net.W[0][pick * nIn + 1] * y + net.b[0][pick]) + 1) / 2, [net, pick])
  const whole = useCallback((x: number, y: number) => predict(net, [x, y]), [net])
  return (
    <div className="ln-scene">
      <div className="ln-row">
        <Figure label={`Layer 1, neuron ${pick + 1} of 12`} caption="Each first-layer neuron draws one straight border. Pick others to see their lines.">
          <DecisionMap fn={unit} X={DATA.X} Y={DATA.Y} size={230} label={`The answer of first-layer neuron ${pick + 1}: one straight border.`} />
        </Figure>
        <Figure label="All 205 weights together" caption="The next layers combine twelve straight borders into one closed curve.">
          <DecisionMap fn={whole} X={DATA.X} Y={DATA.Y} size={230} label="The answer of the whole network: a closed curve around the blue points." />
        </Figure>
      </div>
      <Controls>
        <Slider label="Neuron in layer 1" min={0} max={11} value={pick} onChange={setPick} format={v => `${v + 1}`} />
      </Controls>
    </div>
  )
}

function Train({ playing }: { playing: boolean }) {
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
      <div className="ln-row ln-row-wide">
        <Figure label={`Step ${t.done} of 400`} caption="Thick lines are big weights. Watch them change as it learns.">
          <NetDiagram net={t.net} inputLabels={['x', 'y']} outputLabel="blue?" height={230} label="The network's weights. Line thickness shows the size of each weight." />
        </Figure>
        <Figure label={`The network's answer · ${Math.round(acc * 100)}% right`}>
          <DecisionMap fn={fn} X={DATA.X} Y={DATA.Y} size={250} version={t.version} label="The network's answer over the plane, changing as it trains." />
        </Figure>
      </div>
      <LossChart series={[{ id: 'loss', label: 'loss', values: t.losses }]} xMax={400} height={100} yRange={[0, 0.8]} label="Loss falling as the network trains." />
      <div className="ln-buttons">
        <button type="button" className="kit-btn" onClick={t.start} disabled={t.running}>
          {t.done === 0 ? 'Train' : t.done >= 400 ? 'Train again' : t.running ? 'Training…' : 'Keep training'}
        </button>
        <button type="button" className="kit-btn" onClick={() => setSeed(s => s + 1)}>
          New random weights
        </button>
        <p className="kit-hint">The weights start random, so the first map is noise.</p>
      </div>
    </div>
  )
}

function Speech() {
  const shape = useMemo(() => createNet([10, 8, 8, 7], { seed: 11 }), [])
  return (
    <div className="ln-scene">
      <Figure label="The same machine, bigger" caption="One frame of sound goes in as 80 numbers. One score per letter comes out. The middle is weighted sums and bends.">
        <NetDiagram net={shape} inputLabels={['band 1', 'band 2', 'band 3', '…', '', '', '', '', '', 'band 80']} outputLabel="letter score" height={250} label="A wider network: eighty inputs, one per mel band, on the left, and one output per letter on the right. Only some are drawn." />
      </Figure>
      <ul className="ln-cards">
        <li>
          <span className="label">This lesson</span>205 weights
        </li>
        <li>
          <span className="label">sfs tiny model</span>about 5 million weights
        </li>
        <li>
          <span className="label">Whisper tiny</span>39 million
        </li>
        <li>
          <span className="label">Whisper large</span>1 550 million
        </li>
      </ul>
    </div>
  )
}

const RECAP = [
  ['Numbers in', 'A point, or a frame of sound, is a list of numbers.'],
  ['Weighted sum', 'Each neuron multiplies, adds, and adds a bias.'],
  ['Bend', 'tanh or ReLU, so layers can draw curves.'],
  ['Layers', 'Many neurons side by side, stacked a few deep.'],
  ['Numbers out', 'A score for each answer.'],
]

function Recap() {
  const net = useMemo(() => trained('tanh'), [])
  return (
    <div className="ln-scene">
      <Figure label="A neural network in one picture">
        <NetDiagram net={net} acts={forward(net, DATA.X[0]).acts} inputLabels={['x', 'y']} outputLabel="blue?" height={150} label="The trained network with one point flowing through it." />
      </Figure>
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
