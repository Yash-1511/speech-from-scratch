import { useEffect, useState } from 'react'
import { Dices } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, IsoBadge, IsoBlock, IsoBounds, IsoCylinder, IsoWire, Packets, Segmented, Slider, boxAnchor, seededRandom, toneClass, usePlayhead, useReducedMotion, type IsoTone } from '../../../ui'
import { Bars, Scene, Source, fmt } from '../_shared/charts'
import { CV27 } from '../datasets/datasets'
import { FitStage, pillReach, usePillFont } from '../_shared/machines'
import './balance.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['skew', 'natural', 'myth', 'guess', 'uniform', 'check-equal', 'formula', 'try', 'two-level', 'parakeet', 'check-alpha', 'recap'] as const
type Scene = (typeof SCENES)[number]

const HOURS = CV27.map(c => c.validated)
const TOTAL = HOURS.reduce((a, b) => a + b, 0)

/** Temperature sampling: p_i is proportional to n_i ** alpha. */
export function sampleShares(hours: number[], alpha: number) {
  const w = hours.map(h => Math.pow(h, alpha))
  const s = w.reduce((a, b) => a + b, 0)
  return w.map(x => x / s)
}

const pct = (p: number) => (p >= 0.1 ? `${(p * 100).toFixed(1)}%` : `${(p * 100).toFixed(2)}%`)
const TONE = (locale: string) => (locale === 'en' ? 'ink' : locale === 'hi' ? 'accent' : 'data') as 'ink' | 'accent' | 'data'

interface Pool {
  name: string
  hours: number
  tone: IsoTone
  /** Pin the hours over this one. */
  show?: boolean
}

const SOURCES: Pool[] = CV27.map(c => ({ name: c.name, hours: c.validated, tone: c.locale === 'en' ? 'sand' : c.locale === 'hi' ? 'blue' : 'pink', show: ['en', 'hi', 'te'].includes(c.locale) }))

/**
 * The sampler on the bench: one cylinder per language, its height to scale on a
 * log axis, each wired to the sampler. Packets on a wire are that language's
 * share of the batch, so a starved language sends none. The sampler fills the
 * batch tray on the right.
 */
interface SamplerProps {
  sources?: Pool[]
  shares: number[]
  knob: string
  hours?: boolean
  width?: number
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}

function Sampler({ width = 640, height = 110, label, ...rest }: SamplerProps) {
  return (
    <FitStage width={width} height={height} unit={16} fit pad={8} label={label}>
      <SamplerScene label={label} {...rest} />
    </FitStage>
  )
}

function SamplerScene({ sources = SOURCES, shares, knob, hours = false, playing, stepKey }: SamplerProps) {
  const n = sources.length
  const r = n > 4 ? 0.3 : 0.7
  const maxH = Math.log10(Math.max(...sources.map(x => x.hours)) * 10)
  const tall = (h: number) => 0.2 + (1.4 * Math.log10(Math.max(0.1, h) * 10)) / maxH
  const text = (src: Pool, i: number) => `${src.name} ${hours ? `${fmt(src.hours, 1)} h` : pct(shares[i])}`
  const font = usePillFont()
  const wide = sources.map((src, i) => (src.show ? pillReach(text(src, i), font, 16) : 0))
  const gap = n > 4 ? 0.78 : Math.max(5, ...wide.slice(1).map((w, i) => (w + wide[i]) / 2 + 0.3))
  const at = (i: number) => ({ x: i * gap, y: -i * gap })
  // With many cylinders the pinned pills sit close: every other one rises a row.
  const lift = (i: number) => (n > 4 ? sources.slice(0, i).filter(x => x.show).length % 2 : 0) * (font + 26)
  const mid = (n - 1) / 2
  const box = { x: mid * gap + 1.4, y: -mid * gap + 1.4, w: 1.3, d: 1.3, h: 0.9 }
  const tray = { x: box.x + (n > 4 ? 4.2 : 6), y: box.y - (n > 4 ? 2.6 : 4.4), w: 1.5, d: 1.5, h: 0.45 }
  const into = boxAnchor(box, 'top')
  const out = { from: boxAnchor(box, 'out', 0.4), to: boxAnchor(tray, 'in', 0.5), elbow: 'x' as const }
  const last = at(n - 1)
  const end = (i: number) => Math.max(r, wide[i] / 2)
  return (
    <>
      <IsoBounds points={[[-end(0), end(0), 0], [-r, -r, 1.8 + (n > 4 ? 2 * font + 40 : font + 14) / 16], [last.x + end(n - 1), last.y - end(n - 1), 0], [last.x + r, last.y - r, 2.6], [tray.x + tray.w, tray.y, 0.5], [box.x + box.w / 2, box.y + box.d, -(font + 26) / 16]]} pad={10} />
      {sources.map((src, i) => (
        <g key={src.name}>
          <title>{`${src.name}: ${fmt(src.hours, 1)} h, ${pct(shares[i])} of each batch`}</title>
          <IsoCylinder {...at(i)} r={r} h={tall(src.hours)} tone={src.tone} pill={false} />
        </g>
      ))}
      {sources.map((src, i) => {
        const from: [number, number, number] = [at(i).x + r * 0.7, at(i).y + r * 0.7, 0.15]
        const k = Math.round(shares[i] * 8)
        return (
          <g key={`w${src.name}`}>
            <IsoWire from={from} to={into} tone={src.tone} dashed={k === 0} arrow="none" />
            {k > 0 && <Packets from={from} to={into} tone={src.tone} count={k} size={3.4} playing={playing} stepKey={stepKey} duration={2200} />}
          </g>
        )
      })}
      <IsoBlock {...box} tone="amber" icon={Dices} active />
      <IsoBlock {...tray} tone="green" />
      <IsoWire {...out} tone="green" />
      <Packets {...out} tone="green" shape="square" count={4} size={3.6} playing={playing} stepKey={stepKey} duration={1600} />
      <IsoBadge at={[box.x + box.w / 2, box.y + box.d, 0]} dy={22} value={knob} tone="amber" />
      <IsoBadge at={[tray.x + 0.75, tray.y + 0.75, tray.h]} dy={-14} value="batch" tone="green" />
      {sources.map((src, i) => (src.show ? <IsoBadge key={`b${i}`} at={[at(i).x, at(i).y, tall(src.hours)]} dy={-12 - lift(i)} value={text(src, i)} tone={src.tone} leader={lift(i) > 0} /> : null))}
    </>
  )
}

export function BalanceStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'skew'
  const setReadouts = useReadouts()
  const [alpha, setAlpha] = useState(0.5)
  const [budget, setBudget] = useState<'100' | '1000' | '10000'>('1000')
  const [draw, setDraw] = useState(0)

  const a = scene === 'skew' || scene === 'natural' ? 1 : scene === 'uniform' || scene === 'guess' || scene === 'myth' || scene === 'check-equal' ? 0 : scene === 'try' || scene === 'check-alpha' ? alpha : 0.5
  const shares = sampleShares(HOURS, a)
  const B = Number(budget)
  const live = { playing, stepKey: stepIndex }
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing: playing && scene === 'recap', duration: 9000, loop: true })
  const recapAlpha = reduced ? 0.5 : [1, 0.5, 0][Math.min(2, Math.floor(t * 3))]

  useEffect(() => {
    if (scene === 'two-level' || scene === 'parakeet' || scene === 'recap') {
      setReadouts({ alpha: 0.5, en: '—', hi: '—', te: '—' })
      return
    }
    const s = sampleShares(HOURS, a)
    const i = (loc: string) => CV27.findIndex(c => c.locale === loc)
    const te = Math.round(((s[i('te')] * B) / HOURS[i('te')]) * 10) / 10
    setReadouts({ alpha: a, en: Math.round(s[i('en')] * 1000) / 10, hi: Math.round(s[i('hi')] * 1000) / 10, te: scene === 'guess' || scene === 'myth' ? '—' : te })
  }, [scene, a, B, setReadouts])

  if (scene === 'skew') {
    return (
      <Scene>
        <div className="dm-split bl-tight">
          <Figure label={`Common Voice 27.0 · ${fmt(TOTAL, 1)} h · log heights`}>
            <Sampler shares={shares} hours knob="α = 1 · natural" width={340} height={215} {...live} label={`Eleven languages feed the sampler in proportion to their hours. English, 2 826.8 hours, is ${pct(HOURS[0] / TOTAL)} of it; Telugu has 0.9.`} />
          </Figure>
          <div>
            <Batch shares={shares} draw={draw} title="A batch of 100 clips drawn at random from all of it" />
            <Controls>
              <button type="button" className="kit-btn" onClick={() => setDraw(d => d + 1)}>
                Draw another batch
              </button>
            </Controls>
          </div>
        </div>
        <Source><Cite bare to={['datasets:D2']} /></Source>
      </Scene>
    )
  }

  // The myth shows the equal shares that look fair; the guess and the check keep the repeats hidden or covered.
  if (scene === 'natural' || scene === 'uniform' || scene === 'guess' || scene === 'myth' || scene === 'check-equal') {
    const guess = scene === 'guess' || scene === 'myth'
    return (
      <Scene>
        <Sampler shares={shares} knob={`α = ${a}`} {...live} height={190} label={`The sampler at alpha ${a}: packets on each wire are that language's share of the batch.`} />
        <div className="dm-split bl-tight">
          <Figure label={scene === 'natural' ? 'Share of each batch · alpha = 1' : 'Share of each batch · alpha = 0'}>
            <Bars max={scene === 'natural' ? 1 : 0.2} labelWidth={80} format={pct} items={CV27.map((c, i) => ({ key: c.locale, label: c.name, value: shares[i], tone: TONE(c.locale) }))} label="Share of training samples per language." />
          </Figure>
          <Figure label={`Times each hour is repeated · ${fmt(B)} h of training`}>
            <Bars
              scale="log"
              min={0.1}
              max={2000}
              labelWidth={80}
              format={v => `${fmt(v, v < 10 ? 1 : 0)}×`}
              items={CV27.map((c, i) => (guess ? { key: c.locale, label: c.name, value: null, text: '?' } : { key: c.locale, label: c.name, value: (shares[i] * B) / c.validated, tone: TONE(c.locale) }))}
              label={guess ? 'Repeats hidden until you guess.' : "How many times each language's audio is seen."}
            />
          </Figure>
        </div>
      </Scene>
    )
  }

  if (scene === 'formula') {
    const natural = sampleShares(HOURS, 1)
    const hi = CV27.findIndex(c => c.locale === 'hi')
    return (
      <Scene>
        <Figure label="Temperature sampling: p = n^α / Σ n^α · share of each batch, α = 1 (pale) and α = 0.5 (solid)">
          <ShareChart natural={natural} tempered={shares} highlight={hi} />
          <details className="bl-numbers">
            <summary>The numbers</summary>
            <div className="dm-table-wrap">
              <table className="dm-table bl-table">
                <thead>
                  <tr>
                    <th>Language</th>
                    <th>Hours n</th>
                    <th>Share at alpha 1</th>
                    <th>n ^ 0.5</th>
                    <th>Share at alpha 0.5</th>
                  </tr>
                </thead>
                <tbody>
                  {CV27.map((c, i) => (
                    <tr key={c.locale} className={c.locale === 'hi' ? 'is-active' : undefined}>
                      <td>{c.name}</td>
                      <td className="num">{fmt(c.validated, 1)}</td>
                      <td className="num">{pct(c.validated / TOTAL)}</td>
                      <td className="num">{Math.sqrt(c.validated).toFixed(2)}</td>
                      <td className="num">{pct(shares[i])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Figure>
      </Scene>
    )
  }

  if (scene === 'try' || scene === 'check-alpha') {
    return (
      <Scene>
        <Controls>
          <Slider label="Temperature alpha" min={0} max={1} step={0.05} value={alpha} onChange={setAlpha} format={v => v.toFixed(2)} />
          <Segmented label="Training budget" value={budget} onChange={setBudget} options={[{ value: '100', label: '100 h' }, { value: '1000', label: '1 000 h' }, { value: '10000', label: '10 000 h' }]} />
        </Controls>
        <div className="dm-split bl-tight bl-roomy">
          <Figure label={`Share of each batch · alpha = ${alpha.toFixed(2)}`}>
            <Bars max={1} labelWidth={80} format={pct} items={CV27.map((c, i) => ({ key: c.locale, label: c.name, value: shares[i], tone: TONE(c.locale) }))} label="Share of training samples per language at the chosen alpha." />
          </Figure>
          <Figure label={`Times each hour is repeated · ${fmt(B)} h`}>
            <Bars scale="log" min={0.1} max={20000} labelWidth={80} format={v => `${fmt(v, v < 10 ? 1 : 0)}×`} items={CV27.map((c, i) => ({ key: c.locale, label: c.name, value: (shares[i] * B) / c.validated, tone: (shares[i] * B) / c.validated > 50 ? 'error' : TONE(c.locale) }))} label="How many times each language's audio is repeated." />
          </Figure>
        </div>
      </Scene>
    )
  }

  if (scene === 'two-level') {
    const corpora = [
      { label: 'Granary pseudo-labels', hours: 660000 },
      { label: 'NeMo ASR Set 3.0', hours: 10000 },
    ]
    const nat = sampleShares(corpora.map(c => c.hours), 1)
    const half = sampleShares(corpora.map(c => c.hours), 0.5)
    return (
      <Scene>
        <Sampler sources={corpora.map((c, i) => ({ name: i ? 'NeMo ASR Set' : 'Granary', hours: c.hours, tone: i ? 'pink' : 'blue', show: true }))} shares={half} knob="β = 0.5" {...live} height={130} label="Level 1: the sampler picks a corpus with beta 0.5, lifting the small human-transcribed set." />
        <Figure label="Level 1 · pick a corpus · the human-transcribed set is 1.5% of the hours, about 11% of the samples at β = 0.5">
          <div className="bl-tight">
          <Bars
            max={1}
            labelWidth={190}
            format={pct}
            items={corpora.flatMap((c, i) => [
              { key: `${c.label}-n`, label: c.label, note: `${fmt(c.hours)} h · natural`, value: nat[i], tone: 'mute' as const },
              { key: `${c.label}-h`, label: '', note: 'β = 0.5', value: half[i], tone: 'accent' as const },
            ])}
            label="Corpus shares, natural and with beta 0.5."
          />
          </div>
        </Figure>
        <Source><Cite bare to={['models:P1', 'models:P7']} />: ≈660 000 h Granary and ≈10 000 h NeMo ASR Set 3.0, α = β = 0.5</Source>
      </Scene>
    )
  }

  if (scene === 'parakeet') {
    const nat = 285000 / 790
    return (
      <Scene>
        <Sampler sources={[{ name: 'English', hours: 285000, tone: 'sand', show: true }, { name: 'Ukrainian', hours: 790, tone: 'pink', show: true }]} shares={sampleShares([285000, 790], 0.5)} knob="α = 0.5 · stage 1" {...live} hours height={170} label="Parakeet v3's largest language, English, about 285 thousand hours and 40% of its ASR data, and its smallest, Ukrainian, about 790 hours, at alpha 0.5." />
        <div className="dm-split">
          <Figure label="How much more often English is sampled than Ukrainian">
            <Bars
              scale="log"
              min={1}
              max={400}
              labelWidth={150}
              format={v => `${fmt(v)}×`}
              items={[
                { label: 'Natural mix, alpha = 1', value: nat, tone: 'mute' },
                { label: 'Parakeet v3, alpha = 0.5', value: Math.sqrt(nat), tone: 'accent' },
              ]}
              label="English is sampled 361 times as often as Ukrainian naturally, 19 times as often at alpha 0.5."
            />
          </Figure>
          <p className="kit-hint">Stage 1 ran 150 000 steps on 128 A100 GPUs. For most of the smaller languages, VoxPopuli supplied over 95% of the data.</p>
        </div>
        <Source><Cite bare to={['models:P1', 'models:P7']} />. The ratios are computed here from those hours.</Source>
      </Scene>
    )
  }

  return (
    <Scene>
      <Sampler shares={sampleShares(HOURS, recapAlpha)} knob={`α = ${recapAlpha}`} {...live} height={104} label={`The sampler at alpha ${recapAlpha}.`} />
      <Figure label="The same 11 languages at three temperatures">
        <div className="bl-three">
          {[1, 0.5, 0].map(al => (
            <div key={al}>
              <p className={`label${al === recapAlpha ? ' bl-on' : ''}`}>alpha = {al}</p>
              <Batch shares={sampleShares(HOURS, al)} title="" />
            </div>
          ))}
        </div>
      </Figure>
    </Scene>
  )
}

/** Each language's share of a batch at alpha 1 (pale bar behind) and at the chosen alpha (solid bar in front), drawn to the same scale. */
function ShareChart({ natural, tempered, highlight }: { natural: number[]; tempered: number[]; highlight: number }) {
  const top = Math.max(...natural, ...tempered)
  return (
    <div className="bl-shares">
      {CV27.map((c, i) => {
        const tone = c.locale === 'en' ? 'sand' : c.locale === 'hi' ? 'blue' : 'pink'
        return (
          <div key={c.locale} className={`bl-share ${toneClass(tone)}${i === highlight ? ' is-on' : ''}`}>
            <span className="bl-share-name">{c.name}</span>
            <span className="bl-share-track">
              <span className="bl-share-ghost" style={{ width: `${(natural[i] / top) * 100}%` }} />
              <span className="bl-share-solid" style={{ width: `${(tempered[i] / top) * 100}%` }} />
            </span>
            <span className="bl-share-value">
              {pct(natural[i])} → {pct(tempered[i])}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function expectedCounts(shares: number[]) {
  const raw = shares.map(s => s * 100)
  const counts = raw.map(Math.floor)
  let left = 100 - counts.reduce((a, b) => a + b, 0)
  raw
    .map((r, i) => [r - Math.floor(r), i] as const)
    .sort((x, y) => y[0] - x[0])
    .forEach(([, i]) => {
      if (left > 0) {
        counts[i]++
        left--
      }
    })
  return counts
}

/** 100 clips drawn at random by share. The same `seed` always gives the same batch. */
function drawCounts(shares: number[], seed: number) {
  const rand = seededRandom(seed + 1)
  const counts = shares.map(() => 0)
  for (let k = 0; k < 100; k++) {
    let r = rand()
    let i = 0
    while (i < shares.length - 1 && r >= shares[i]) r -= shares[i++]
    counts[i]++
  }
  return counts
}

/** 100 cells coloured by language: rounded so they add to 100, or 100 random draws when `draw` is set. */
function Batch({ shares, title, draw }: { shares: number[]; title: string; draw?: number }) {
  const counts = draw === undefined ? expectedCounts(shares) : drawCounts(shares, draw)
  const cells = counts.flatMap((n, i) => Array(n).fill(i) as number[])
  return (
    <figure className="bl-batch" aria-label={`${title}. ${CV27.map((c, i) => `${c.name} ${counts[i]}`).join(', ')}.`}>
      {title && <figcaption className="kit-control-label">{title}</figcaption>}
      <div className="bl-cells">
        {cells.map((lang, k) => (
          <span key={k} className={`bl-cell l${lang}`} title={CV27[lang].name} />
        ))}
      </div>
    </figure>
  )
}
