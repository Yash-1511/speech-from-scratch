import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Lock } from 'lucide-react'
import { Cite, Controls, Figure, IsoBadge, IsoBlock, IsoCylinder, IsoGauge, IsoModel, IsoWire, Packets, Segmented, Slider, Toggle, toneClass, useReducedMotion, usePlayhead, Legend, LinePlot, type IsoTone, type PlotSeries } from '../../../ui'
import { FitStage, LineMachine } from '../_shared/line'
import { LANGS, fineTune, makeData, predict, pretrain, type FineTuneOptions, type Model, type Point } from '../_shared/finetune'
import '../_shared/training.css'
import './finetune.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'data', 'myth', 'guess', 'naive', 'why', 'check-why', 'replay', 'lowlr', 'frozen', 'try', 'check-fixes', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

const STEPS = 300
const HIGH = 2
const LOW = 0.2
const TONES = ['ink', 'mute', 'data', 'accent'] as const
/** The same languages in the machine: A and B sand, C pink, D blue, as in the chart lines. */
const ISO_TONES: IsoTone[] = ['sand', 'sand', 'pink', 'blue']

const NAIVE: FineTuneOptions = { replay: 0, lr: HIGH, freezeEncoder: false, steps: STEPS }
const FIXES: Record<'replay' | 'lowlr' | 'frozen', FineTuneOptions> = {
  replay: { ...NAIVE, replay: 0.5 },
  lowlr: { ...NAIVE, lr: LOW },
  frozen: { ...NAIVE, freezeEncoder: true },
}

/** Training data, test data and the model pretrained on A, B and C. Built once and shared by every scene. */
let cache: { train: Point[]; test: Point[]; base: Model } | null = null
function useWorld() {
  return useMemo(() => {
    if (!cache) {
      const train = makeData(120, 1)
      const test = makeData(150, 7)
      cache = { train, test, base: pretrain(train) }
    }
    return cache
  }, [])
}

const pct = (a: number) => `${Math.round(a * 100)}%`

export function FineTuningStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'problem'
  const setReadouts = useReadouts()
  const world = useWorld()
  const [replay, setReplay] = useState(0)
  const [lr, setLr] = useState<'high' | 'low'>('high')
  const [frozen, setFrozen] = useState(false)
  const [compare, setCompare] = useState(false)
  const fix = scene === 'replay' || scene === 'lowlr' || scene === 'frozen'

  const opts: FineTuneOptions =
    scene === 'try' || scene === 'check-fixes' || scene === 'recap'
      ? { replay: replay / 100, lr: lr === 'high' ? HIGH : LOW, freezeEncoder: frozen, steps: STEPS }
      : fix && !compare
        ? FIXES[scene]
        : NAIVE
  const run = useMemo(() => fineTune(world.base, world.train, world.test, opts, 10), [world, opts.replay, opts.lr, opts.freezeEncoder])

  const reduced = useReducedMotion()
  const animate = scene === 'naive' || scene === 'replay' || scene === 'lowlr' || scene === 'frozen'
  const t = usePlayhead({ key: stepIndex, playing: playing && animate, duration: 5000 })
  const shownUpTo = animate && !reduced ? Math.round(t * STEPS) : STEPS
  const before = run.history[0].acc
  const visible = run.history.filter(h => h.step <= shownUpTo)
  const now = visible[visible.length - 1].acc
  const oldNow = (now[0] + now[1] + now[2]) / 3
  const oldBefore = (before[0] + before[1] + before[2]) / 3

  const showRun = scene !== 'problem' && scene !== 'data' && scene !== 'myth' && scene !== 'guess'
  const freshNow = now[3]
  const stepNow = visible[visible.length - 1].step
  useEffect(() => {
    setReadouts({ old: pct(showRun ? oldNow : oldBefore), fresh: pct(showRun ? freshNow : before[3]), step: showRun ? stepNow : 0 })
  }, [showRun, oldNow, oldBefore, freshNow, before, stepNow, setReadouts])

  const machine = (height: number, width = 640) => (
    <HeadsMachine acc={showRun ? now : before} opts={opts} training={showRun && scene !== 'why' && scene !== 'check-why'} playing={playing} stepKey={stepIndex} width={width} height={height} />
  )
  const chart = (
    <Figure label={`Test accuracy while training on D · ${describe(opts)}`}>
      <AccuracyChart history={visible} />
      <Legend items={LANGS.map((l, i) => ({ label: `Language ${l}`, tone: TONES[i] }))} />
    </Figure>
  )

  // The myth leans on A, B and C sitting high before anything changes.
  if (scene === 'problem' || scene === 'myth' || scene === 'guess') return <Problem acc={before} machine={machine(460, 374)} />
  if (scene === 'data') return <Languages world={world} machine={machine(460, 374)} />
  if (scene === 'why' || scene === 'check-why') return <Why world={world} after={run.model} machine={machine(460, 374)} />
  if (scene === 'case') return <Case playing={playing} stepKey={stepIndex} />

  if (scene === 'try' || scene === 'check-fixes')
    return (
      <div className="tr-scene">
        <div className="tr-split is-even">
          {machine(460, 374)}
          {chart}
        </div>
        <div className="tr-tight">
          <Controls>
            <Slider label="Old data mixed in" min={0} max={75} step={25} value={replay} onChange={setReplay} unit="%" />
            <Segmented label="Learning rate" value={lr} onChange={setLr} options={[{ value: 'high', label: `high · ${HIGH}` }, { value: 'low', label: `low · ${LOW}` }]} />
            <Toggle label="Freeze encoder" checked={frozen} onChange={setFrozen} />
          </Controls>
        </div>
      </div>
    )
  if (scene === 'recap') return <Recap chart={chart} machine={machine(460, 374)} />
  return (
    <div className="tr-scene">
      <div className="tr-split is-even">
        {machine(460, 374)}
        {chart}
      </div>
      {fix && (
        <Controls>
          <Toggle label="Compare: fine-tune on D alone, no fix" checked={compare} onChange={setCompare} />
        </Controls>
      )}
    </div>
  )
}

/** The piles stand in a row on top, the heads in a row at the bottom, the encoder between: the machine is as tall as the stage. */
const A = 2.3
const V = 6.6
const pileAt = (i: number) => ({ x: i * A, y: -i * A })
const headAt = (i: number) => ({ x: 2 * V - 0.95 + i * A, y: 2 * V - 0.95 - i * A, w: 1.9, d: 1.9, h: 1 })
const ENC = { x: 1.5 * A + V - 1.8, y: -1.5 * A + V - 1.8, layers: 5, w: 3.6, d: 3.6 }
const PILE = { r: 0.85, h: 1.3 }

/**
 * The fine-tuning toy as a machine: four piles of data (A, B, C and the new D)
 * feed one shared encoder, which feeds one small head per language. A gauge
 * beside each head is its accuracy. Packets show whose data is training now;
 * a frozen encoder carries a lock and lets nothing change it.
 */
function HeadsMachine({ acc, opts, training, playing, stepKey, width = 640, height = 170 }: { acc: number[]; opts: FineTuneOptions; training: boolean; playing: boolean; stepKey: unknown; width?: number; height?: number }) {
  const feeding = (i: number) => training && (i === 3 || opts.replay > 0)
  const ins = LANGS.map((_, i) => ({ from: IsoCylinder.anchor({ ...pileAt(i), ...PILE }, 'top'), to: IsoModel.anchor(ENC, 'top') }))
  const outs = LANGS.map((_, i) => ({ from: IsoModel.anchor(ENC, 'in'), to: IsoBlock.anchor(headAt(i), 'top') }))
  return (
    <FitStage bounds={[[-0.5, -0.5, 1.5], [3 * A + 1.2, -3 * A - 1.2, 0], [headAt(1).x + 1.9, headAt(1).y + 1.9, -1.8], [headAt(0).x, headAt(0).y + 1.9, 0], [headAt(3).x + 1.9, headAt(3).y, 0]]} width={width} height={height} unit={22} label={`Four data piles feed one shared encoder and four heads. Accuracy: ${LANGS.map((l, i) => `${l} ${pct(acc[i])}`).join(', ')}.${opts.freezeEncoder ? ' The encoder is frozen.' : ''}`}>
      {LANGS.map((l, i) => (
        <IsoCylinder key={l} {...pileAt(i)} {...PILE} tone={ISO_TONES[i]} level={0.8} glow={feeding(i)} dim={training && !feeding(i)} />
      ))}
      {ins.map((r, i) => (
        <IsoWire key={i} {...r} tone={feeding(i) ? ISO_TONES[i] : undefined} dim={!feeding(i)} arrow="none" />
      ))}
      <IsoModel {...ENC} tone={opts.freezeEncoder ? 'sand' : 'teal'} active={training && !opts.freezeEncoder ? 3 : -1} />
      {LANGS.map((l, i) => (
        <IsoBlock key={l} {...headAt(i)} tone={ISO_TONES[i]} label={l} face="front" active={training && i === 3} />
      ))}
      {outs.map((r, i) => (
        <IsoWire key={i} {...r} tone={feeding(i) ? ISO_TONES[i] : undefined} dim={!feeding(i)} />
      ))}
      {ins.map((r, i) => feeding(i) && <Packets key={i} {...r} tone={ISO_TONES[i]} count={2} size={3.6} playing={playing} stepKey={stepKey} duration={opts.lr < 1 ? 2600 : 1400} />)}
      {outs.map((r, i) => feeding(i) && <Packets key={i} {...r} tone={ISO_TONES[i]} count={2} size={3.6} playing={playing} stepKey={stepKey} duration={opts.lr < 1 ? 2600 : 1400} />)}
      {LANGS.map((l, i) => (
        <IsoGauge key={l} at={[headAt(i).x + 1.9, headAt(i).y + 1.9, 0]} dy={20} value={acc[i]} tone={acc[i] > 0.75 ? 'green' : acc[i] > 0.5 ? 'amber' : 'red'} text={pct(acc[i])} />
      ))}
      {(training || opts.freezeEncoder) && <IsoBadge at={[ENC.x + ENC.w, ENC.y, 1.2]} dx={44} value={opts.freezeEncoder ? 'frozen' : `lr ${opts.lr}`} icon={opts.freezeEncoder ? Lock : undefined} tone="teal" />}
    </FitStage>
  )
}

function describe(o: FineTuneOptions) {
  const parts = [`learning rate ${o.lr}`]
  if (o.replay > 0) parts.push(`${Math.round(o.replay * 100)}% old data`)
  if (o.freezeEncoder) parts.push('encoder frozen')
  return parts.join(' · ')
}

function AccuracyChart({ history }: { history: { step: number; acc: number[] }[] }) {
  const series: PlotSeries[] = LANGS.map((l, i) => ({
    id: l,
    points: history.map(h => [h.step, h.acc[i] * 100] as [number, number]),
    tone: TONES[i],
  }))
  return (
    <LinePlot
      frame
      width={300}
      height={250}
      series={series}
      xLabel="fine-tuning steps"
      yLabel="accuracy %"
      x={[0, STEPS]}
      y={[0, 100]}
      xTicks={[0, 100, 200, 300].map(v => ({ value: v, label: String(v) }))}
      yTicks={[0, 33, 50, 100].map(v => ({ value: v, label: String(v) }))}
      hlines={[{ y: 33.3, label: 'chance', tone: 'accent', dash: '8 4', width: 1.4 }]}
      label="Accuracy of each language over fine-tuning steps."
    />
  )
}

function Problem({ acc, machine }: { acc: number[]; machine: ReactNode }) {
  return (
    <div className="tr-split is-even">
      {machine}
      <Figure label="Accuracy on test points never seen · chance is 33%">
        <div className="ft-bars">
          {LANGS.map((l, i) => (
            <div key={l} className="ft-bar">
              <span className="label">Language {l}</span>
              <div className="ft-track">
                <div className={`ft-fill ${toneClass(ISO_TONES[i])}`} style={{ width: `${acc[i] * 100}%` }} />
              </div>
              <span className="tabular">{pct(acc[i])}</span>
            </div>
          ))}
        </div>
      </Figure>
    </div>
  )
}

const CLASS_TONES = ['accent', 'data', 'mute'] as const

function Scatter({ points, wrong, title }: { points: Point[]; wrong?: (p: Point) => boolean; title: string }) {
  const s = 34
  return (
    <figure className="ft-scatter">
      <svg viewBox="-75 -75 150 150" role="img" aria-label={title}>
        <circle cx={0} cy={0} r={2 * s} className="ft-disk" />
        {points.map((p, i) =>
          wrong?.(p) ? (
            <g key={i} className="ft-wrong" transform={`translate(${p.x * s} ${-p.y * s})`}>
              <line x1={-3} y1={-3} x2={3} y2={3} />
              <line x1={-3} y1={3} x2={3} y2={-3} />
            </g>
          ) : (
            <circle key={i} cx={p.x * s} cy={-p.y * s} r={2.4} className={`ft-dot tone-${CLASS_TONES[p.cls]}`} />
          ),
        )}
      </svg>
      <figcaption className="label">{title}</figcaption>
    </figure>
  )
}

function Languages({ world, machine }: { world: NonNullable<typeof cache>; machine: ReactNode }) {
  const [classes, setClasses] = useState(true)
  return (
    <div className="tr-scene">
      <div className="tr-split is-even">
      {machine}
      <Figure label="The same sounds, sorted 3 ways by each language · colour = class">
        <div className={`ft-scatters${classes ? '' : ' is-plain'}`}>
          {LANGS.map((l, i) => (
            <Scatter key={l} points={world.test.filter(p => p.lang === i)} title={`Language ${l}${i === 3 ? ' · new' : ''}`} />
          ))}
        </div>
      </Figure>
      </div>
      <Controls>
        <Toggle label="Colour each sound by its class" checked={classes} onChange={setClasses} />
      </Controls>
    </div>
  )
}

function Why({ world, after, machine }: { world: NonNullable<typeof cache>; after: Model; machine: ReactNode }) {
  const a = world.test.filter(p => p.lang === 2)
  const wrongBefore = a.filter(p => predict(world.base, p) !== p.cls).length
  const wrongAfter = a.filter(p => predict(after, p) !== p.cls).length
  return (
    <div className="tr-split is-even">
      {machine}
      <Figure label="Language C, before and after fine-tuning on D" caption="Crosses are mistakes. C's head never changed; the shared encoder under it did.">
        <div className="ft-scatters ft-two">
          <Scatter points={a} wrong={p => predict(world.base, p) !== p.cls} title={`Before · ${wrongBefore} wrong`} />
          <Scatter points={a} wrong={p => predict(after, p) !== p.cls} title={`After · ${wrongAfter} wrong`} />
        </div>
      </Figure>
    </div>
  )
}

function Case({ playing, stepKey }: { playing: boolean; stepKey: unknown }) {
  return (
    <div className="tr-scene">
      <LineMachine
        stations={[
          { kind: 'cyl', label: '25 European', tone: 'sand', level: 0.9, w: 1.5, h: 1.2 },
          { kind: 'model', label: 'Parakeet v3 · 600M', tone: 'teal', layers: 4, on: true, w: 1.8, d: 1.8 },
          { kind: 'block', label: '8 192 pieces', tone: 'sand', icon: Lock },
          { kind: 'block', label: 'new Indic head', tone: 'blue', on: true, badge: '0 Indic pieces today', badgeTone: 'red' },
        ]}
        legs={[{ tone: 'blue', packets: 2 }, { tone: 'blue', packets: 2 }, { tone: 'blue', dashed: true }]}
        step={8}
        frame={[[-2.5, 2.5, 0], [8 * 3 + 2.5, -8 * 3 - 2.5, 0]]}
        unit={11}
        playing={playing}
        stepKey={stepKey}
        height={170}
        label="Parakeet v3 knows 25 European languages through one 8 192-piece tokenizer with no Indic script; sfs-indic adds a new head for Indian languages."
      />
      <ul className="tr-cards">
        <li><span className="label">Parakeet v3</span>600M parameters, 25 European languages, no Indian language.</li>
        <li><span className="label">Tokenizer</span>One 8 192-piece tokenizer for all 25 languages.</li>
        <li className="is-active"><span className="label">sfs-indic plan</span>Fine-tune it on Indian languages, with new tokens for their scripts.</li>
      </ul>
      <p className="kit-hint">Sources: <Cite bare to={['models:P1', 'models:P7']} />. The course scanned every piece of its tokenizer: none is in an Indian script.</p>
    </div>
  )
}

function Recap({ chart, machine }: { chart: ReactNode; machine: ReactNode }) {
  const rows = [
    { label: 'Mix in old data', text: 'Costs compute.' },
    { label: 'Lower learning rate', text: 'D learns slower.' },
    { label: 'Freeze the encoder', text: 'Less flexible.' },
  ]
  return (
    <div className="tr-scene">
      <div className="tr-split is-even">
        {machine}
        {chart}
      </div>
      <ul className="tr-cards">
        {rows.map(r => (
          <li key={r.label}>
            <span className="label">{r.label}</span> {r.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
