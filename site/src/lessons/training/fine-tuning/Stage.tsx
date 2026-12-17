import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Slider, Toggle, useReducedMotion, usePlayhead, Legend, LinePlot, Verdicts, type PlotSeries } from '../../../ui'
import { LANGS, fineTune, makeData, predict, pretrain, type FineTuneOptions, type Model, type Point } from '../_shared/finetune'
import '../../encoders/_shared/figures.css'
import './finetune.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['problem', 'data', 'myth', 'guess', 'naive', 'why', 'check-why', 'replay', 'lowlr', 'frozen', 'try', 'check-fixes', 'case', 'recap'] as const
type Scene = (typeof SCENES)[number]

const STEPS = 300
const HIGH = 2
const LOW = 0.2
const TONES = ['ink', 'mute', 'data', 'accent'] as const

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

  // The myth leans on A, B and C sitting high before anything changes.
  if (scene === 'problem' || scene === 'myth' || scene === 'guess') return <Problem acc={before} />
  if (scene === 'data') return <Languages world={world} />
  if (scene === 'why' || scene === 'check-why') return <Why world={world} after={run.model} />
  if (scene === 'case') return <Case />

  const chart = (
    <Figure label={`Accuracy on held-out test points while fine-tuning on D · ${describe(opts)}`} caption={scene === 'try' ? undefined : 'Each line is one language. A, B and C were learned first. D is new.'}>
      <AccuracyChart history={visible} />
      <Legend items={LANGS.map((l, i) => ({ label: `Language ${l}`, tone: TONES[i] }))} />
    </Figure>
  )
  const verdicts = (
    <Verdicts
      items={[
        { label: 'Old languages, average', text: <span className={`fx-big${oldNow < oldBefore - 0.05 ? ' is-accent' : ''}`}>{pct(oldBefore)} → {pct(oldNow)}</span> },
        { label: 'New language D', text: <span className="fx-big">{pct(before[3])} → {pct(now[3])}</span> },
      ]}
    />
  )

  if (scene === 'try' || scene === 'check-fixes')
    return (
      <div className="fx-scene">
        {chart}
        {verdicts}
        <Controls>
          <Slider label="Old data mixed in" min={0} max={75} step={25} value={replay} onChange={setReplay} unit="%" />
          <Segmented label="Learning rate" value={lr} onChange={setLr} options={[{ value: 'high', label: `high · ${HIGH}` }, { value: 'low', label: `low · ${LOW}` }]} />
          <Toggle label="Freeze the encoder" checked={frozen} onChange={setFrozen} />
        </Controls>
      </div>
    )
  if (scene === 'recap') return <Recap chart={chart} />
  return (
    <div className="fx-scene">
      {chart}
      {verdicts}
      {fix && (
        <Controls>
          <Toggle label="Compare: fine-tune on D alone, no fix" checked={compare} onChange={setCompare} />
        </Controls>
      )}
    </div>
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
      width={640}
      height={210}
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

function Problem({ acc }: { acc: number[] }) {
  return (
    <div className="fx-scene">
      <Figure label="A small model, trained on languages A, B and C" caption="Accuracy on test points it has never seen. D is new, so the model guesses: three classes, chance is 33%.">
        <div className="ft-bars">
          {LANGS.map((l, i) => (
            <div key={l} className="ft-bar">
              <span className="label">Language {l}</span>
              <div className="ft-track">
                <div className={`ft-fill tone-${TONES[i]}`} style={{ width: `${acc[i] * 100}%` }} />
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

function Languages({ world }: { world: NonNullable<typeof cache> }) {
  const [classes, setClasses] = useState(true)
  return (
    <div className="fx-scene">
      <Figure label="The same sounds, sorted 3 ways by each language" caption="Every dot is a sound. Its colour is the class it belongs to in that language. The inputs overlap, the labels differ.">
        <div className={`ft-scatters${classes ? '' : ' is-plain'}`}>
          {LANGS.map((l, i) => (
            <Scatter key={l} points={world.test.filter(p => p.lang === i)} title={`Language ${l}${i === 3 ? ' · new' : ''}`} />
          ))}
        </div>
      </Figure>
      <Controls>
        <Toggle label="Colour each sound by its class" checked={classes} onChange={setClasses} />
      </Controls>
    </div>
  )
}

function Why({ world, after }: { world: NonNullable<typeof cache>; after: Model }) {
  const a = world.test.filter(p => p.lang === 2)
  const wrongBefore = a.filter(p => predict(world.base, p) !== p.cls).length
  const wrongAfter = a.filter(p => predict(after, p) !== p.cls).length
  return (
    <div className="fx-scene">
      <Figure label="Language C, before and after fine-tuning on D" caption="Crosses are mistakes. C's own head never changed. The shared encoder under it did.">
        <div className="ft-scatters ft-two">
          <Scatter points={a} wrong={p => predict(world.base, p) !== p.cls} title={`Before · ${wrongBefore} wrong`} />
          <Scatter points={a} wrong={p => predict(after, p) !== p.cls} title={`After · ${wrongAfter} wrong`} />
        </div>
      </Figure>
    </div>
  )
}

function Case() {
  return (
    <div className="fx-scene">
      <Verdicts
        items={[
          { label: 'Parakeet v3', text: '600M parameters, 25 European languages, no Indian language' },
          { label: 'Tokenizer', text: 'One 8 192-piece tokenizer for all 25 languages' },
          { label: 'sfs-indic plan', text: 'Fine-tune Parakeet v3 on Indian languages, with new tokens for their scripts' },
        ]}
      />
      <p className="kit-hint">Sources: <Cite bare to={['models:P1', 'models:P7']} />. The course scanned every piece of its tokenizer: none is in an Indian script.</p>
    </div>
  )
}

function Recap({ chart }: { chart: ReactNode }) {
  const rows = [
    { label: 'Mix in old data', text: 'Keeps the old languages in every batch. Costs extra compute.' },
    { label: 'Lower learning rate', text: 'Smaller steps, less drift. The new language learns more slowly.' },
    { label: 'Freeze the encoder', text: 'The shared part cannot move. Only the new head learns, from the features it already has.' },
  ]
  return (
    <div className="fx-scene">
      {chart}
      <ol className="fx-steps">
        {rows.map(r => (
          <li key={r.label}>
            <span className="label">{r.label}</span> {r.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
