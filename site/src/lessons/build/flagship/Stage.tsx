import { useEffect, useState } from 'react'
import { Ban, Check, ClipboardCheck, Cpu, FlaskConical, HardDrive } from 'lucide-react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Cite, Controls, Figure, Segmented, Slider, StackBar, Toggle, Verdicts, usePlayhead, useReducedMotion, type IsoTone } from '../../../ui'
import { BenchMachine, MixMachine, ParakeetMachine, RecapCards, Towers, Track, type BenchMachineProps } from '../_shared/machines'
import { Scene, Source, Stat, StatRow } from '../_shared/parts'
import { num, usd } from '../_shared/prices'
import { A100, BUDGET, MILESTONES, MIX, PARAMS, TIERS, type Group } from './plan'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['why', 'mix', 'balance', 'myth', 'predict', 'model', 'check-pieces', 'leftout', 'compute', 'budget', 'milestones', 'sponsor', 'check-sponsor', 'recap'] as const
type Scene = (typeof SCENES)[number]

const GROUP_TONE: Record<Group, 'accent' | 'data' | 'ink' | 'mute'> = { English: 'ink', European: 'data', Indian: 'accent', All: 'mute' }
/** The same groups as iso tones, for the drums. */
const GROUP_ISO: Record<Group, IsoTone> = { English: 'sand', European: 'pink', Indian: 'blue', All: 'sand' }
const GROUPS: Group[] = ['English', 'European', 'Indian', 'All']
const HOURS_STEPS = [5000, 10000, 25000, 50000, 100000, 200000, 400000]
const LEDGER = [
  { when: 'M0', item: 'storage', est: '$100 to $250 a month', low: 100, icon: HardDrive },
  { when: 'M1', item: 'rehearsal', est: '$20 to $110', low: 20, icon: FlaskConical },
  { when: 'M3–M4', item: 'main run', est: '$1 986 to $10 950', low: 1986, icon: Cpu },
  { when: 'M5', item: 'evaluation', est: '$50 to $200', low: 50, icon: ClipboardCheck },
]
/** Main run, rehearsal, restarts, evaluation, storage: the tones of the budget towers and their legend. */
const BUDGET_TONES: IsoTone[] = ['blue', 'amber', 'orange', 'green', 'sand']

export function FlagshipStage({ stepIndex, playing }: StageProps) {
  const named: Scene = SCENES[stepIndex] ?? 'why'
  // The myth sees the tokenizer doubling, as the predict step does. A check shows the figure it asks about once it is answered.
  const scene = named === 'myth' ? 'predict' : named === 'check-pieces' ? 'model' : named === 'check-sponsor' ? 'sponsor' : named
  const setReadouts = useReadouts()
  const [planA, setPlanA] = useState(false)
  const [by, setBy] = useState<'source' | 'group' | 'licence'>('group')
  const [hoursIx, setHoursIx] = useState(4)
  const [epochs, setEpochs] = useState(10)
  const [speed, setSpeed] = useState(700)
  const [cloud, setCloud] = useState<'community' | 'secure'>('community')
  const [milestone, setMilestone] = useState(1)
  const [amount, setAmount] = useState(3000)

  const rows = MIX.filter(r => r.plan === 'B' || planA)
  const total = rows.reduce((s, r) => s + r.used, 0)
  const hours = HOURS_STEPS[hoursIx]
  const gpuHours = (hours * epochs) / speed
  const cost = gpuHours * A100[cloud]
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 6000, loop: true })
  const rack = (props: Omit<BenchMachineProps, 'device' | 'playing' | 'stepKey' | 'store' | 'deviceLabel'> & { store?: string }) => <BenchMachine device="rack" store="97 474 h" deviceLabel="8 × A100" out="sfs-multilingual" playing={playing} stepKey={stepIndex} height={150} unit={17} {...props} />
  const groups = GROUPS.map(g => ({ label: g === 'All' ? 'All 36' : g, hours: rows.filter(r => r.group === g).reduce((s, r) => s + r.used, 0), tone: GROUP_ISO[g] })).map(g => ({ ...g, share: g.hours / total }))

  useEffect(() => {
    if (scene === 'mix' || scene === 'balance') setReadouts({ hours: num(total), a100: '—', cost: '—' })
    else if (scene === 'compute') setReadouts({ hours: num(hours), a100: num(gpuHours), cost: usd(cost) })
    else setReadouts({ hours: '—', a100: '—', cost: '—' })
  }, [scene, total, hours, gpuHours, cost, setReadouts])

  if (scene === 'why') {
    return (
      <Scene>
        {rack({ values: ['36 languages', 'plan only', '637.5M, from scratch'], busy: false, height: 240, label: 'sfs-multilingual as planned: 97 474 hours in 36 languages, eight A100s, a model trained from random weights. Nothing has run yet.' })}
        <div className="bd-two">
          <Figure label="sfs-indic · lesson 3">
            <StatRow>
              <Stat value="fine-tune" label="start from Parakeet v3" />
              <Stat value="+11" label="Indian languages added" />
            </StatRow>
          </Figure>
          <Figure label="sfs-multilingual · this lesson">
            <StatRow>
              <Stat value="from scratch" label="random weights, open data" tone="accent" />
              <Stat value="36" label="25 European + 11 Indian languages" tone="accent" />
            </StatRow>
          </Figure>
        </div>
        <Source>recipes/multilingual/README.md, section 1</Source>
      </Scene>
    )
  }

  if (scene === 'mix') {
    const parts =
      by === 'source'
        ? rows.map(r => ({ id: String(r.row), label: r.source, value: r.used, tone: GROUP_TONE[r.group] }))
        : by === 'group'
          ? (['English', 'European', 'Indian', 'All'] as Group[]).map(g => ({ id: g, label: g === 'All' ? 'All 36 (CV, FLEURS)' : g, value: rows.filter(r => r.group === g).reduce((s, r) => s + r.used, 0), tone: GROUP_TONE[g] }))
          : ['CC BY 4.0', 'CC0', 'OpenMDW-1.1 labels', 'CC BY 3.0']
              .map((l, i) => ({ id: l, label: l, value: rows.filter(r => r.licence === l).reduce((s, r) => s + r.used, 0), tone: (['accent', 'mute', 'data', 'ink'] as const)[i] }))
              .filter(p => p.value > 0)
    return (
      <Scene>
        <Controls>
          <Segmented
            label="Group by"
            value={by}
            onChange={setBy}
            options={[
              { value: 'group', label: 'Languages' },
              { value: 'source', label: 'Source' },
              { value: 'licence', label: 'Licence' },
            ]}
          />
          <Toggle label="Plan A: Parakeet's step count" checked={planA} onChange={setPlanA} />
        </Controls>
        <MixMachine sources={groups} playing={playing} stepKey={stepIndex} height={240} label={`${planA ? 'Plan A' : 'Plan B'}: ${groups.map(g => `${g.label} ${num(g.hours)} hours`).join(', ')}.`} />
        <Figure label={`${planA ? 'Plan A' : 'Plan B'} · ${num(total)} hours`}>
          <StackBar parts={parts} capacity={total} capacityLabel={`${num(total)} h`} format={v => `${num(v)} h`} label={`Training hours by ${by}: ${parts.map(p => `${p.label} ${num(p.value)} h`).join(', ')}.`} />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'balance') {
    const en = 960 + 10000 + 9000
    const indic = 11200 + 6400 + 1684
    const planB = 97474
    return (
      <Scene>
        <Figure label="Plan B · shares of the 97 474 hours">
          <StackBar
            parts={[
              { id: 'en', label: 'English only', value: en, tone: 'ink' },
              { id: 'in', label: 'Indian only', value: indic, tone: 'accent' },
              { id: 'rest', label: 'European and shared', value: planB - en - indic, tone: 'data' },
            ]}
            capacity={planB}
            capacityLabel="97 474 h"
            format={v => `${num(v)} h · ${((v / planB) * 100).toFixed(0)}%`}
            label="English-only rows 19 960 hours, Indian-only rows 19 284 hours, the rest European or shared."
          />
        </Figure>
        <Figure label="English at least 20% (Parakeet v3 used about 40%) · Indian about 20% · temperature 0.5 over languages, as Parakeet v3">
          <MixMachine sources={[{ label: 'English', hours: en, share: en / planB, tone: 'sand' }, { label: 'Indian', hours: indic, share: indic / planB, tone: 'blue' }, { label: 'European + shared', hours: planB - en - indic, share: (planB - en - indic) / planB, tone: 'pink' }]} playing={playing} stepKey={stepIndex} height={240} label="Plan B as three drums: English-only rows 19 960 hours, Indian-only rows 19 284 hours, and the European and shared rest." />
        </Figure>
        <Source>recipes/multilingual/README.md, section 2 · <Cite bare to={['models:P1', 'models:P7']} /></Source>
      </Scene>
    )
  }

  if (scene === 'leftout') {
    return (
      <Scene>
        <Figure label="Sources left out, and why · README section 2" caption="YODAS is 34.9 TB: storage alone would rival the GPU bill, so it comes back only in plan A. YouTube-Commons has no audio of its own.">
          <Track
            drums
            wires={false}
            stops={[
              { label: 'YODAS', value: 'CC BY 3.0 · 34.9 TB', tone: 'red', icon: Ban, dim: true },
              { label: 'YouTube-Commons', value: 'transcripts only', tone: 'red', icon: Ban, dim: true },
              { label: 'People’s Speech', value: 'CC BY-SA: share-alike', tone: 'red', icon: Ban, dim: true },
              { label: 'GigaSpeech', value: 'terms not verified', tone: 'red', icon: Ban, dim: true },
            ]}
            playing={playing}
            stepKey={stepIndex}
            height={210}
            label="Four sources stay out: YODAS (CC BY 3.0, 34.9 terabytes), YouTube-Commons (transcripts only), People's Speech (share-alike licence) and GigaSpeech (terms not verified)."
          />
        </Figure>
        <Verdicts
          items={[
            { label: 'VoxPopuli ↔ Granary VoxPopuli', text: 'drop clips whose audio overlaps' },
            { label: 'LibriLight ↔ LibriSpeech', text: 'drop books that are in LibriSpeech' },
            { label: 'FLEURS train ↔ FLEURS test', text: 'no test sentence id in any training manifest' },
          ]}
        />
      </Scene>
    )
  }

  if (scene === 'predict') {
    return (
      <Scene>
        <Figure label="Same architecture, a bigger tokenizer">
          <ParakeetMachine jointTone="blue" values={{ encoder: 'same 24 layers', joint: '8 192 → 16 384 pieces', out: '? parameters' }} outTone="blue" playing={playing} stepKey={stepIndex} height={170} label={`The same encoder with a tokenizer twice the size. Parakeet v3 has ${num(PARAMS.parakeet)} parameters; how many does sfs-multilingual have?`} />
          <StatRow>
            <Stat value="8 192 → 16 384" label="tokenizer pieces" tone="accent" />
            <Stat value={num(PARAMS.parakeet)} label="Parakeet v3 parameters" />
            <Stat value="?" label="sfs-multilingual parameters" />
          </StatRow>
        </Figure>
        <Source>recipes/multilingual/README.md, section 3</Source>
      </Scene>
    )
  }

  if (scene === 'model') {
    return (
      <Scene>
        <ParakeetMachine jointTone="blue" values={{ encoder: '608.9M · 96%', joint: '16 384 pieces · +1.7%', out: '637.5M in all' }} outTone="blue" playing={playing} stepKey={stepIndex} height={150} label="The encoder holds 96% of the 637.5 million parameters; the bigger tokenizer grows only the decoder and joint." />
        <Figure label={`FastConformer-TDT · ${num(PARAMS.total)} parameters`} caption="Counted by check_configs.py, which builds the NeMo config on a laptop CPU with the 16 384-piece vocabulary.">
          <StackBar
            parts={[
              { id: 'e', label: 'Encoder: 24 FastConformer layers', value: PARAMS.encoder, tone: 'accent' },
              { id: 'd', label: 'Decoder', value: PARAMS.decoder, tone: 'data' },
              { id: 'j', label: 'Joint', value: PARAMS.joint, tone: 'ink' },
            ]}
            capacity={PARAMS.total}
            capacityLabel="total"
            format={v => num(v)}
            label="Encoder 608 879 616, decoder 17 050 240, joint 11 572 230 parameters."
          />
        </Figure>
        <Source>recipes/multilingual/README.md, sections 3 and “Checked on a laptop”</Source>
      </Scene>
    )
  }

  if (scene === 'compute') {
    return (
      <Scene>
        <Controls>
          <Slider label="Training hours" min={0} max={HOURS_STEPS.length - 1} value={hoursIx} onChange={setHoursIx} format={i => `${num(HOURS_STEPS[i])} h`} />
          <Slider label="Epochs" min={1} max={20} value={epochs} onChange={setEpochs} />
          <Slider label="Throughput" min={200} max={700} step={50} value={speed} onChange={setSpeed} unit="h/A100-h" hint="compute.md assumes 200 to 700" />
          <Segmented
            label="Cloud"
            value={cloud}
            onChange={setCloud}
            options={[
              { value: 'community', label: 'Community $1.39' },
              { value: 'secure', label: 'Secure $2.19' },
            ]}
          />
        </Controls>
        <Figure label={`hours × epochs ÷ throughput × price · ${num(hours)} × ${epochs} ÷ ${speed} · about ${num(gpuHours / 8 / 24, 1)} days on one 8-GPU pod`}>
          {rack({ store: `${num(hours)} h × ${epochs}`, values: [undefined, `${num(gpuHours)} A100-h`, usd(cost)], out: 'estimate', height: 240, label: `${num(hours)} hours × ${epochs} epochs ÷ ${speed} audio-hours per A100-hour = ${num(gpuHours)} A100-hours, about ${usd(cost)}.` })}
        </Figure>
        <Source>prices: <Cite bare to={['compute:R1']} /> · throughput is the course’s assumption until milestone 1 measures it</Source>
      </Scene>
    )
  }

  if (scene === 'budget') {
    const lo = BUDGET.reduce((s, b) => s + b.low, 0)
    const hi = BUDGET.reduce((s, b) => s + b.high, 0)
    return (
      <Scene>
        <Figure label={`Low end ${usd(lo)} · high end ${usd(hi)} · heights to scale`} caption="recipes/multilingual/README.md, section 4. All estimates. The legend gives each part's range.">
          <Towers
            parts={BUDGET.map((b, i) => ({ label: b.item, tone: BUDGET_TONES[i] }))}
            towers={[
              { label: 'low end', values: BUDGET.map(b => b.low) },
              { label: 'high end', values: BUDGET.map(b => b.high) },
            ]}
            format={usd}
            height={260}
            label={`Budget as two stacked towers: low end ${usd(lo)}, high end ${usd(hi)}. ${BUDGET.map(b => `${b.item} ${usd(b.low)} to ${usd(b.high)}`).join(', ')}.`}
          />
        </Figure>
      </Scene>
    )
  }

  if (scene === 'milestones') {
    const m = MILESTONES[milestone]
    return (
      <Scene>
        <Controls>
          <Segmented label="Milestone" value={String(milestone)} onChange={v => setMilestone(Number(v))} options={MILESTONES.map((x, i) => ({ value: String(i), label: x.id }))} />
        </Controls>
        <Figure label="Milestones: each ends with a written check · README section 5">
          <Track
            stops={MILESTONES.map((x, i) => ({ label: `${x.id} · ${x.name}`, value: i === milestone ? x.spend : undefined, tone: i < milestone ? 'green' : i === milestone ? 'amber' : 'sand', icon: i < milestone ? Check : undefined, active: i === milestone }))}
            playing={playing}
            stepKey={stepIndex}
            height={200}
            unit={18}
            label={`Seven milestones in a row, M0 to M6. ${m.id}, ${m.name}, is lit: spend ${m.spend}.`}
          />
        </Figure>
        <Verdicts items={[{ label: `${m.id} is done when`, text: m.done }]} />
      </Scene>
    )
  }

  if (scene === 'sponsor') {
    const tier = [...TIERS].reverse().find(t => amount >= t.amount)
    const next = TIERS.find(t => t.amount > amount)
    return (
      <Scene>
        <Controls>
          <Slider label="Sponsorship" min={0} max={40000} step={250} value={amount} onChange={setAmount} format={v => `$${num(v)}`} />
        </Controls>
        <Figure label={`${tier ? `$${num(tier.amount)} tier` : 'Below the first tier'} · ${next ? `next tier $${num(next.amount - amount)} more` : 'the largest tier'}`} caption="Estimates at RunPod's December 2026 prices. recipes/multilingual/README.md, sections 5 and 7.">
          <p>{tier ? tier.buys : 'Every dollar still goes into the ledger and rolls into the next release.'}</p>
        </Figure>
        <Figure label={`The cost ledger, as planned: $0 spent so far · drums fill in order at the low estimate with $${num(amount)}`}>
          <Track
            drums
            stops={LEDGER.map((r, i) => {
              const before = LEDGER.slice(0, i).reduce((s, x) => s + x.low, 0)
              const level = Math.max(0, Math.min(1, (amount - before) / r.low))
              return { label: `${r.when} · ${r.item}`, value: r.est, tone: level >= 1 ? ('green' as const) : ('sand' as const), icon: r.icon, level }
            })}
            playing={playing}
            stepKey={stepIndex}
            height={210}
            unit={18}
            label={`The cost ledger as four drums, filled in order by $${num(amount)}: ${LEDGER.map(r => `${r.when} ${r.item}, ${r.est}`).join('; ')}. Nothing is measured yet.`}
          />
        </Figure>
      </Scene>
    )
  }

  const at = reduced ? 4 : Math.floor(t * RECAP.length)
  return (
    <Scene>
      <Figure label="The flagship run, as planned" caption="Every number in this lesson is an estimate until milestone 1 replaces the assumed speed with a measured one.">
        {rack({ values: [at === 0 ? '36 languages' : undefined, at === 2 ? 'M1 rehearsal' : at === 3 ? '1 to 4 weeks' : at === 1 ? '637.5M' : undefined, at === 4 ? 'every $ in the ledger' : undefined], busy: at >= 2, height: 170, label: 'The flagship run as planned: data, model, rehearsal, training and the cost ledger.' })}
      </Figure>
      <RecapCards items={RECAP} active={at} />
    </Scene>
  )
}

const RECAP = [
  { label: 'Data', text: '97 474 h in 36 languages, every source with its licence.' },
  { label: 'Model', text: 'Parakeet v3’s shape, a 16 384-piece tokenizer.' },
  { label: 'Rehearse', text: 'Measure real speed before the big spend.' },
  { label: 'Train', text: 'Checkpoints every 5%. Stop if a language gets worse.' },
  { label: 'Ledger', text: 'Estimate, then measured. Results published win or lose.' },
]
