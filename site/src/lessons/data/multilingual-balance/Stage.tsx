import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Controls, Figure, Segmented, Slider } from '../../../ui'
import { Bars, Scene, Source, Stat, StatRow, fmt } from '../_shared/charts'
import { CV27 } from '../datasets/datasets'
import './balance.css'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['skew', 'natural', 'uniform', 'formula', 'try', 'two-level', 'parakeet', 'recap'] as const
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

export function BalanceStage({ stepIndex }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'skew'
  const setReadouts = useReadouts()
  const [alpha, setAlpha] = useState(0.5)
  const [budget, setBudget] = useState<'100' | '1000' | '10000'>('1000')

  const a = scene === 'skew' || scene === 'natural' ? 1 : scene === 'uniform' ? 0 : scene === 'try' ? alpha : 0.5
  const shares = sampleShares(HOURS, a)
  const B = Number(budget)

  useEffect(() => {
    if (scene === 'two-level' || scene === 'parakeet' || scene === 'recap') {
      setReadouts({ alpha: 0.5, en: '—', hi: '—', te: '—' })
      return
    }
    const s = sampleShares(HOURS, a)
    const i = (loc: string) => CV27.findIndex(c => c.locale === loc)
    setReadouts({ alpha: a, en: Math.round(s[i('en')] * 1000) / 10, hi: Math.round(s[i('hi')] * 1000) / 10, te: Math.round(((s[i('te')] * B) / HOURS[i('te')]) * 10) / 10 })
  }, [scene, a, B, setReadouts])

  if (scene === 'skew') {
    return (
      <Scene>
        <Figure label="Common Voice 27.0 · validated hours" caption={`${fmt(TOTAL, 1)} hours in total. English is ${pct(HOURS[0] / TOTAL)} of it.`}>
          <Bars items={CV27.map(c => ({ key: c.locale, label: c.name, note: c.locale, value: c.validated, text: `${fmt(c.validated, 1)} h`, tone: TONE(c.locale) }))} labelWidth={110} label="Validated hours per language. English has 2826.8, Telugu 0.9." />
        </Figure>
        <Batch shares={shares} title="A batch of 100 clips drawn at random from all of it" />
        <Source>docs/research/datasets.md [D2]</Source>
      </Scene>
    )
  }

  if (scene === 'natural' || scene === 'uniform') {
    return (
      <Scene>
        <div className="dm-split">
          <Figure label={scene === 'natural' ? 'Share of each batch · alpha = 1' : 'Share of each batch · alpha = 0'}>
            <Bars max={scene === 'natural' ? 1 : 0.2} labelWidth={90} format={pct} items={CV27.map((c, i) => ({ key: c.locale, label: c.name, value: shares[i], tone: TONE(c.locale) }))} label="Share of training samples per language." />
          </Figure>
          <Figure label={`Times each hour is repeated · ${fmt(B)} h of training`}>
            <Bars scale="log" min={0.1} max={2000} labelWidth={90} format={v => `${fmt(v, v < 10 ? 1 : 0)}×`} items={CV27.map((c, i) => ({ key: c.locale, label: c.name, value: (shares[i] * B) / c.validated, tone: TONE(c.locale) }))} label="How many times each language's audio is seen." />
          </Figure>
        </div>
        <p className="kit-hint">
          {scene === 'natural'
            ? 'Telugu gets almost no turns. The model barely hears it.'
            : 'Every language gets the same turns. Telugu has only 0.9 hours, so the model hears the same few clips over and over and memorises them.'}
        </p>
      </Scene>
    )
  }

  if (scene === 'formula') {
    return (
      <Scene>
        <Figure label="Temperature sampling with alpha = 0.5" caption="Raise each language's hours to the power α, then divide by the total so the shares add up to 100%.">
          <div className="dm-table-wrap">
            <table className="dm-table">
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
        </Figure>
        <p className="bl-formula" aria-label="p sub i equals n sub i to the alpha, divided by the sum over j of n sub j to the alpha">
          p<sub>i</sub> = n<sub>i</sub>
          <sup>α</sup> / Σ<sub>j</sub> n<sub>j</sub>
          <sup>α</sup>
        </p>
      </Scene>
    )
  }

  if (scene === 'try') {
    const natural = sampleShares(HOURS, 1)
    return (
      <Scene>
        <Controls>
          <Slider label="Temperature alpha" min={0} max={1} step={0.05} value={alpha} onChange={setAlpha} format={v => v.toFixed(2)} hint="1 keeps the natural mix. 0 gives every language the same share." />
          <Segmented label="Training budget" value={budget} onChange={setBudget} options={[{ value: '100', label: '100 h' }, { value: '1000', label: '1 000 h' }, { value: '10000', label: '10 000 h' }]} />
        </Controls>
        <div className="dm-split">
          <Figure label={`Share of each batch · alpha = ${alpha.toFixed(2)}`}>
            <Bars max={1} labelWidth={90} format={pct} items={CV27.map((c, i) => ({ key: c.locale, label: c.name, note: `natural ${pct(natural[i])}`, value: shares[i], tone: TONE(c.locale) }))} label="Share of training samples per language at the chosen alpha." />
          </Figure>
          <Figure label={`Times each hour is repeated · ${fmt(B)} h`}>
            <Bars scale="log" min={0.1} max={20000} labelWidth={90} format={v => `${fmt(v, v < 10 ? 1 : 0)}×`} items={CV27.map((c, i) => ({ key: c.locale, label: c.name, value: (shares[i] * B) / c.validated, tone: (shares[i] * B) / c.validated > 50 ? 'error' : TONE(c.locale) }))} label="How many times each language's audio is repeated." />
          </Figure>
        </div>
        <Batch shares={shares} title="A batch of 100 clips at this alpha" />
        <p className="kit-hint">Striped bars repeat their audio more than 50 times: a sign the model will memorise it.</p>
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
        <Figure label="Level 1 · pick a corpus · Parakeet v3's two data sources" caption="The human-transcribed set is 1.5% of the hours. With β = 0.5 it gets about 11% of the samples.">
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
        </Figure>
        <Figure label="Level 2 · pick a language inside that corpus, with alpha = 0.5">
          <p className="kit-hint">Inside each corpus the same formula balances the languages. Sampling corpus first, then language, keeps a small high-quality corpus from being drowned out too.</p>
        </Figure>
        <Source>docs/research/models.md, "parakeet-tdt-0.6b-v3 in detail": ≈660 000 h Granary and ≈10 000 h NeMo ASR Set 3.0, α = β = 0.5 [P1][P7]</Source>
      </Scene>
    )
  }

  if (scene === 'parakeet') {
    const nat = 285000 / 790
    return (
      <Scene>
        <StatRow>
          <Stat value="≈285k h" label="English, about 40% of Parakeet v3's ASR data" />
          <Stat value="≈790 h" label="Ukrainian, the smallest language" tone="data" />
          <Stat value="0.5" label="language sampling temperature in stage 1" tone="accent" />
        </StatRow>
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
        <Source>docs/research/models.md [P1][P7]. The ratios are computed here from those hours.</Source>
      </Scene>
    )
  }

  return (
    <Scene>
      <Figure label="The same 11 languages at three temperatures">
        <div className="bl-three">
          {[1, 0.5, 0].map(al => (
            <div key={al}>
              <p className="label">alpha = {al}</p>
              <Batch shares={sampleShares(HOURS, al)} title="" />
            </div>
          ))}
        </div>
      </Figure>
    </Scene>
  )
}

/** 100 cells coloured by language, rounded so they add to 100. */
function Batch({ shares, title }: { shares: number[]; title: string }) {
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
  const cells = counts.flatMap((n, i) => Array(n).fill(i) as number[])
  return (
    <figure className="bl-batch" aria-label={`${title}. ${CV27.map((c, i) => `${c.name} ${counts[i]}`).join(', ')}.`}>
      {title && <figcaption className="kit-control-label">{title}</figcaption>}
      <div className="bl-cells">
        {cells.map((lang, k) => (
          <span key={k} className={`bl-cell l${lang}`} title={CV27[lang].name}>
            {CV27[lang].locale.slice(0, 2)}
          </span>
        ))}
      </div>
    </figure>
  )
}
