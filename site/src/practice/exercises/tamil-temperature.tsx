import { useEffect, useState } from 'react'
import { Controls, Figure, Slider } from '../../ui'
import { Bars, fmt } from '../../lessons/data/_shared/charts'
import { Result } from '../shared/figs'
import { see } from '../shared/see'
import type { Exercise, FigureProps } from '../types'

const SKEW = see('data/multilingual-balance', 1, 'One language fills every batch')
const UNIFORM = see('data/multilingual-balance', 3, 'Equal sampling')
const TEMP = see('data/multilingual-balance', 4, 'Temperature sampling')
const CHOOSE = see('data/multilingual-balance', 5, 'Choose α')
const PARAKEET = see('data/multilingual-balance', 7, 'Parakeet v3 in numbers')

/** An illustrative training mix of 10 000 hours. Tamil is 2% of it. */
const MIX = [
  { code: 'en', name: 'English', hours: 6000 },
  { code: 'hi', name: 'Hindi', hours: 2500 },
  { code: 'bn', name: 'Bengali', hours: 900 },
  { code: 'te', name: 'Telugu', hours: 400 },
  { code: 'ta', name: 'Tamil', hours: 200 },
]
/** Hours of audio the model hears over the whole run. */
const BUDGET = 50000

/** Temperature sampling: each language's share is proportional to hours ** alpha. */
function shares(hours: number[], alpha: number) {
  const w = hours.map(h => h ** alpha)
  const s = w.reduce((a, b) => a + b, 0)
  return w.map(x => x / s)
}

const ALPHA: Record<string, number> = { natural: 1, half: 0.5, equal: 0 }

function Fig({ choice }: FigureProps) {
  const [alpha, setAlpha] = useState(1)
  useEffect(() => {
    if (choice && choice in ALPHA) setAlpha(ALPHA[choice])
  }, [choice])
  const dup = choice === 'dup'
  const hours = MIX.map(m => (dup && m.code === 'ta' ? m.hours * 10 : m.hours))
  const p = shares(hours, dup ? 1 : alpha)
  const repeats = MIX.map((m, i) => (p[i] * BUDGET) / m.hours)
  const ta = MIX.findIndex(m => m.code === 'ta')
  const en = MIX.findIndex(m => m.code === 'en')
  const tone = (code: string) => (code === 'ta' ? 'accent' : code === 'en' ? 'ink' : 'data') as 'accent' | 'ink' | 'data'

  const verdict =
    repeats[ta] > 60
      ? { good: false, text: `Tamil gets ${Math.round(p[ta] * 100)}% of every batch, but its 200 hours are replayed ${Math.round(repeats[ta])} times. The model memorises them.` }
      : p[ta] < 0.05
        ? { good: false, text: `Tamil gets ${(p[ta] * 100).toFixed(1)}% of every batch. The model barely hears it.` }
        : { good: true, text: `Tamil gets ${(p[ta] * 100).toFixed(1)}% of every batch, each hour heard ${Math.round(repeats[ta])} times. English still gets ${Math.round(p[en] * 100)}%.` }

  return (
    <>
      <div className="pr-split">
        <Figure label={`Share of each batch · α = ${dup ? '1, Tamil ×10' : alpha.toFixed(2)}`}>
          <Bars max={0.65} labelWidth={80} format={v => `${(v * 100).toFixed(1)}%`} items={MIX.map((m, i) => ({ key: m.code, label: m.name, value: p[i], tone: tone(m.code) }))} label="Share of training samples per language." />
        </Figure>
        <Figure label={`Times each hour is heard · ${fmt(BUDGET)} h of training`}>
          <Bars scale="log" min={1} max={300} labelWidth={80} format={v => `${fmt(v, v < 10 ? 1 : 0)}×`} items={MIX.map((m, i) => ({ key: m.code, label: m.name, value: repeats[i], tone: tone(m.code) }))} label="How many times each language's audio is seen." />
        </Figure>
      </div>
      <Controls>
        <Slider label="Temperature α" min={0} max={1} step={0.05} value={alpha} onChange={setAlpha} format={v => v.toFixed(2)} hint="Share ∝ hours^α. 1 keeps the natural mix, 0 gives every language the same share." />
      </Controls>
      <Result good={verdict.good}>{verdict.text}</Result>
      <p className="sx-src">The hours in this mix are illustrative. Parakeet v3 sampled with α = 0.5 (docs/research/models.md).</p>
    </>
  )
}

const exercise: Exercise = {
  situation: (
    <>
      <p>Your 10 000-hour training mix has five languages. Tamil has 200 hours, 2% of it. You sample clips at random, so 2% of every batch is Tamil.</p>
      <p>The model works for English and Hindi. On Tamil it writes Hindi words, or nothing.</p>
    </>
  ),
  ask: 'How do you sample?',
  options: [
    {
      id: 'half',
      label: 'Temperature sampling with α = 0.5',
      verdict: 'right',
      why: <p>Raising each language’s hours to a power below 1 lifts small languages and trims big ones, without flattening the mix. At 0.5, Tamil gets several times its natural share and is repeated a reasonable number of times. Parakeet v3 trained with a sampling temperature of 0.5.</p>,
      see: [TEMP, CHOOSE, PARAKEET],
    },
    {
      id: 'equal',
      label: 'Give every language an equal share (α = 0)',
      verdict: 'partly',
      why: <p>Tamil is now heard as often as English, but it only has 200 hours. The model replays the same clips over and over and memorises them, while English, with 30 times more audio, is under-used.</p>,
      see: [UNIFORM],
    },
    {
      id: 'dup',
      label: 'Copy the Tamil clips ten times into the manifest',
      verdict: 'partly',
      why: <p>It is temperature sampling done by hand, for one language. It works, but you have to redo it every time the mix changes, and the copies inflate every count of your data. A sampling rule does it for all languages at once.</p>,
      see: [TEMP],
    },
    {
      id: 'natural',
      label: 'Keep the natural mix and train longer',
      verdict: 'wrong',
      why: <p>Tamil stays at 2% of every batch. Training longer gives English even more turns. The imbalance is in the sampling, not the length of the run.</p>,
      see: [SKEW],
    },
  ],
  Figure: Fig,
  takeaway: <p>Sample language i with weight hours^α. α = 1 drowns small languages, α = 0 makes them memorised. Something near 0.5 is the usual middle.</p>,
  see: [SKEW, TEMP, CHOOSE],
}

export default exercise
