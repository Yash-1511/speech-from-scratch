import { useEffect, useState } from 'react'
import { useReadouts } from '../../../engine/readouts'
import type { StageProps } from '../../../engine/types'
import { Callout, Controls, Figure, PipelineRecap, Segmented, Slider, StackBar, Toggle, Verdicts } from '../../../ui'
import { Estimate, Scene, Source, Stat, StatRow, Table } from '../_shared/parts'
import { num, usd } from '../_shared/prices'
import { A100, BUDGET, MILESTONES, MIX, PARAMS, TIERS, type Group } from './plan'

/** One scene per step, in the same order as `steps` in index.tsx. */
export const SCENES = ['why', 'mix', 'balance', 'leftout', 'model', 'compute', 'budget', 'milestones', 'sponsor', 'ledger', 'licences', 'recap'] as const
type Scene = (typeof SCENES)[number]

const GROUP_TONE: Record<Group, 'accent' | 'data' | 'ink' | 'mute'> = { English: 'ink', European: 'data', Indian: 'accent', All: 'mute' }
const HOURS_STEPS = [5000, 10000, 25000, 50000, 100000, 200000, 400000]

export function FlagshipStage({ stepIndex, playing }: StageProps) {
  const scene: Scene = SCENES[stepIndex] ?? 'why'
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

  useEffect(() => {
    if (scene === 'mix' || scene === 'balance') setReadouts({ hours: num(total), a100: '—', cost: '—' })
    else if (scene === 'compute') setReadouts({ hours: num(hours), a100: num(gpuHours), cost: usd(cost) })
    else setReadouts({ hours: '—', a100: '—', cost: '—' })
  }, [scene, total, hours, gpuHours, cost, setReadouts])

  if (scene === 'why') {
    return (
      <Scene>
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
        <Callout tone="warn">This is a plan. No GPU has been rented and no number in this lesson has been measured.</Callout>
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
        <Figure label={`${planA ? 'Plan A' : 'Plan B'} · ${num(total)} hours`}>
          <StackBar parts={parts} capacity={total} capacityLabel={`${num(total)} h`} format={v => `${num(v)} h`} label={`Training hours by ${by}: ${parts.map(p => `${p.label} ${num(p.value)} h`).join(', ')}.`} />
        </Figure>
        <Table
          label="The data mix, one row per source"
          rows={rows}
          rowKey={r => String(r.row)}
          columns={[
            { key: 's', label: 'Source', cell: r => r.source },
            { key: 'l', label: 'Languages', cell: r => r.langs },
            { key: 'a', label: 'Available', align: 'right', cell: r => num(r.available) },
            { key: 'u', label: 'Used', align: 'right', cell: r => <b>{num(r.used)}</b> },
            { key: 'li', label: 'Licence', cell: r => r.licence },
          ]}
        />
        <Source>recipes/multilingual/data_mix.csv · docs/research/datasets.md · granary.md</Source>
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
        <StatRow>
          <Stat value="≥ 20%" label="English (Parakeet v3 used about 40%)" />
          <Stat value="~20%" label="Indian languages before their CV and FLEURS shares" tone="accent" />
          <Stat value="0.5" label="sampling temperature over languages, as Parakeet v3" />
        </StatRow>
        <p className="kit-hint">The IndicVoices row is an upper bound: hours per language were not collected. Milestone 0 measures them.</p>
        <Source>recipes/multilingual/README.md, section 2 · docs/research/models.md</Source>
      </Scene>
    )
  }

  if (scene === 'leftout') {
    return (
      <Scene>
        <Table
          label="Sources left out, and why"
          rows={[
            { s: 'YODAS', why: 'CC BY 3.0, 34.9 TB: storage alone would rival the GPU bill. Back in plan A.' },
            { s: 'YouTube-Commons', why: 'Transcripts only. The audio would have to come from YouTube.' },
            { s: 'People’s Speech (Granary v2)', why: 'CC BY-SA 4.0. Share-alike could bind the model’s licence.' },
            { s: 'GigaSpeech', why: 'The terms behind its access form were not verified.' },
            { s: 'Granary v2 Indian manifests', why: 'Only FLEURS and Common Voice audio, 6 to 45 h per language. Already covered.' },
          ]}
          rowKey={r => r.s}
          columns={[
            { key: 's', label: 'Source', cell: r => <b>{r.s}</b> },
            { key: 'w', label: 'Why not', cell: r => r.why },
          ]}
        />
        <Table
          label="Overlaps removed in milestone 0"
          rows={[
            { a: 'VoxPopuli transcribed', b: 'Granary VoxPopuli labels', rule: 'drop clips whose audio overlaps' },
            { a: 'LibriLight', b: 'LibriSpeech', rule: 'drop books that are in LibriSpeech' },
            { a: 'FLEURS train, any language', b: 'FLEURS test', rule: 'no test sentence id in any training manifest' },
          ]}
          rowKey={r => r.a}
          columns={[
            { key: 'a', label: 'Source', cell: r => r.a },
            { key: 'b', label: 'Overlaps with', cell: r => r.b },
            { key: 'r', label: 'Rule', cell: r => r.rule },
          ]}
        />
        <Source>recipes/multilingual/README.md, section 2</Source>
      </Scene>
    )
  }

  if (scene === 'model') {
    return (
      <Scene>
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
        <Table
          label="sfs-multilingual against Parakeet v3"
          rows={[
            { part: 'Encoder', ours: '24 layers, d_model 1 024, 8 heads, 8× subsampling', theirs: 'same' },
            { part: 'Decoder', ours: 'TDT, durations 0 to 4', theirs: 'same' },
            { part: 'Tokenizer', ours: '16 384 pieces, 36 languages', theirs: '8 192 pieces, 25 languages' },
            { part: 'Parameters', ours: num(PARAMS.total), theirs: num(PARAMS.parakeet) },
          ]}
          rowKey={r => r.part}
          columns={[
            { key: 'p', label: 'Part', cell: r => r.part },
            { key: 'o', label: 'sfs-multilingual', cell: r => r.ours },
            { key: 't', label: 'Parakeet v3', cell: r => r.theirs },
          ]}
        />
        <Source>recipes/multilingual/README.md, sections 3 and “Checked on a laptop”</Source>
      </Scene>
    )
  }

  if (scene === 'compute') {
    const low = (hours * epochs) / 700
    const high = (hours * epochs) / 200
    return (
      <Scene>
        <Controls>
          <Slider label="Training hours" min={0} max={HOURS_STEPS.length - 1} value={hoursIx} onChange={setHoursIx} format={i => `${num(HOURS_STEPS[i])} h`} />
          <Slider label="Epochs" min={1} max={20} value={epochs} onChange={setEpochs} />
          <Slider label="Throughput" min={200} max={700} step={50} value={speed} onChange={setSpeed} unit="audio-h per A100-h" hint="compute.md assumes 200 to 700" />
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
        <Figure label="hours × epochs ÷ throughput × price">
          <div className="bd-two">
            <div>
              <p className="bd-big">{num(gpuHours)} A100-h</p>
              <p className="kit-hint">
                {num(hours)} × {epochs} ÷ {speed}
                <Estimate />
              </p>
            </div>
            <div>
              <p className="bd-big">{usd(cost)}</p>
              <p className="kit-hint">
                about {num(gpuHours / 8 / 24, 1)} days on one 8-GPU pod
                <Estimate />
              </p>
            </div>
          </div>
        </Figure>
        <Verdicts
          items={[
            { label: 'Range at these hours and epochs', text: `${num(low)} to ${num(high)} A100-hours, ${usd(low * A100[cloud])} to ${usd(high * A100[cloud])}` },
            { label: 'Plan B, as written', text: '100 000 h × 10 epochs: $2.0k to $7.0k Community, $3.1k to $11.0k Secure' },
          ]}
        />
        <Source>docs/research/compute.md, budget (b) · throughput is an assumption until milestone 1 measures it</Source>
      </Scene>
    )
  }

  if (scene === 'budget') {
    const lo = BUDGET.reduce((s, b) => s + b.low, 0)
    const hi = BUDGET.reduce((s, b) => s + b.high, 0)
    const tones = ['accent', 'data', 'ink', 'mute', 'heat'] as const
    return (
      <Scene>
        <Figure label={`Low end · ${usd(lo)}`}>
          <StackBar parts={BUDGET.map((b, i) => ({ id: b.item, label: b.item, value: b.low, tone: tones[i] }))} capacity={hi} capacityLabel="high end" format={usd} label={`Low-end budget, ${usd(lo)}, drawn against the high end.`} />
        </Figure>
        <Figure label={`High end · ${usd(hi)}`}>
          <StackBar parts={BUDGET.map((b, i) => ({ id: b.item, label: b.item, value: b.high, tone: tones[i] }))} capacity={hi} capacityLabel="high end" format={usd} label={`High-end budget, ${usd(hi)}.`} />
        </Figure>
        <Table
          label="The plan B budget"
          rows={BUDGET}
          rowKey={b => b.item}
          columns={[
            { key: 'i', label: 'Item', cell: b => b.item },
            { key: 'b', label: 'Basis', cell: b => b.basis },
            { key: 'l', label: 'Low', align: 'right', cell: b => usd(b.low) },
            { key: 'h', label: 'High', align: 'right', cell: b => usd(b.high) },
          ]}
        />
        <Source>recipes/multilingual/README.md, section 4 (all estimates)</Source>
      </Scene>
    )
  }

  if (scene === 'milestones') {
    const m = MILESTONES[milestone]
    return (
      <Scene>
        <Controls>
          <Segmented label="Milestone" value={m.id} onChange={id => setMilestone(MILESTONES.findIndex(x => x.id === id))} options={MILESTONES.map(x => ({ value: x.id, label: x.id }))} />
        </Controls>
        <Table
          label="Milestones: each ends with a written check"
          rows={MILESTONES}
          rowKey={x => x.id}
          active={milestone}
          onSelect={setMilestone}
          columns={[
            { key: 'id', label: '#', cell: x => <b>{x.id}</b> },
            { key: 'n', label: 'Milestone', cell: x => x.name },
            { key: 's', label: 'Spend (est.)', cell: x => x.spend },
          ]}
        />
        <Verdicts items={[{ label: `${m.id} is done when`, text: m.done }]} />
        <Source>recipes/multilingual/README.md, section 5</Source>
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
        <Figure label={tier ? `$${num(tier.amount)} tier` : 'Below the first tier'}>
          <p className="bd-big">{tier ? `$${num(tier.amount)}` : '—'}</p>
          <p>{tier ? tier.buys : 'Every dollar still goes into the ledger and rolls into the next release.'}</p>
        </Figure>
        <Table
          label="Sponsor tiers (estimates at RunPod's December 2026 prices)"
          rows={TIERS}
          rowKey={t => String(t.amount)}
          active={tier ? TIERS.indexOf(tier) : undefined}
          columns={[
            { key: 'a', label: 'Tier', align: 'right', cell: t => `$${num(t.amount)}` },
            { key: 'b', label: 'What it pays for', cell: t => t.buys },
          ]}
        />
        <Verdicts items={[{ label: 'Next tier', text: next ? `$${num(next.amount - amount)} more` : 'This is the largest tier.' }]} />
        <Source>recipes/multilingual/README.md, section 7</Source>
      </Scene>
    )
  }

  if (scene === 'ledger') {
    const ledger = [
      { when: 'M0', item: 'Network volume, 2 to 5 TB', est: '$100 to $250 a month', measured: '—' },
      { when: 'M1', item: 'Rehearsal, 8 × A100', est: '$20 to $110', measured: '—' },
      { when: 'M3 to M4', item: 'Main run', est: '$1 986 to $10 950', measured: '—' },
      { when: 'M5', item: 'Evaluation', est: '$50 to $200', measured: '—' },
    ]
    return (
      <Scene>
        <Table
          label="The cost ledger for sfs-multilingual, as planned"
          rows={ledger}
          rowKey={r => r.when}
          columns={[
            { key: 'w', label: 'Milestone', cell: r => r.when },
            { key: 'i', label: 'Item', cell: r => r.item },
            { key: 'e', label: 'Estimate', align: 'right', cell: r => r.est },
            { key: 'm', label: 'Measured', align: 'right', cell: r => r.measured },
          ]}
        />
        <StatRow>
          <Stat value="$0" label="spent so far" tone="accent" />
          <Stat value="M2" label="re-plan with measured speed before the big spend" />
          <Stat value="rolls over" label="money not spent funds the next release" />
        </StatRow>
        <p className="kit-hint">Each row starts as an estimate. The measured cost replaces it when the bill arrives, next to the GPU-hours from metrics.</p>
        <Source>recipes/multilingual/README.md, sections 5 and 7 · models/sfs-multilingual.md</Source>
      </Scene>
    )
  }

  if (scene === 'licences') {
    return (
      <Scene>
        <Table
          label="What each licence in the mix asks"
          rows={[
            { l: 'CC0', rows: 'VoxPopuli, Common Voice', asks: 'Nothing', does: 'Credit them anyway' },
            { l: 'CC BY 4.0', rows: 'LibriSpeech, MLS, FLEURS, IndicVoices, Shrutilipi, Kathbath', asks: 'Attribution', does: 'Model card lists every dataset' },
            { l: 'OpenMDW-1.1', rows: 'Granary v2 labels', asks: 'Keep the licence text if you redistribute', does: 'Include it with any republished manifests' },
            { l: 'Access forms', rows: 'IndicVoices, Shrutilipi, Kathbath', asks: 'Whatever the form says', does: 'Read and record the terms before M0' },
          ]}
          rowKey={r => r.l}
          columns={[
            { key: 'l', label: 'Licence', cell: r => <b>{r.l}</b> },
            { key: 'r', label: 'Rows', cell: r => r.rows },
            { key: 'a', label: 'Asks', cell: r => r.asks },
            { key: 'd', label: 'The plan', cell: r => r.does },
          ]}
        />
        <Verdicts items={[{ label: 'Release licence', text: 'CC BY 4.0 for the weights, the strictest licence left in the mix. It changes before release if the IndicVoices terms are stricter.' }]} />
        <Source>recipes/multilingual/README.md, section 6. Not legal advice.</Source>
      </Scene>
    )
  }

  return (
    <PipelineRecap
      stations={[
        { label: 'Data', sub: '97 474 h', text: '36 languages, every source with its licence.' },
        { label: 'Model', sub: '637.5M', text: 'Parakeet v3’s shape, a 16 384-piece tokenizer.' },
        { label: 'Rehearse', sub: 'M1', text: 'Measure real speed before the big spend.' },
        { label: 'Train', sub: '1 to 4 weeks', text: 'Checkpoints every 5%. Stop if a language gets worse.' },
        { label: 'Ledger', sub: 'every $', text: 'Estimate, then measured. Results published win or lose.' },
      ]}
      here={4}
      stepIndex={stepIndex}
      playing={playing}
      label="The flagship run, as planned"
      caption="Every number in this lesson is an estimate until milestone 1 replaces the assumed speed with a measured one."
    />
  )
}
