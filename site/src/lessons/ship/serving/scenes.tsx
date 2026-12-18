import { Cpu, Laptop, Server } from 'lucide-react'
import { FitStage } from '../_shared/machines'
import { IsoBadge, IsoBlock, IsoCylinder, IsoGauge, IsoModel, IsoPlatform, IsoServer, IsoWaveRibbon, IsoWire, Packets, type Point3 } from '../../../ui'
import { fmt } from '../../data/_shared/charts'

export interface RtfItem {
  label: string
  rtfx: number
  ours: boolean
}

const STEP = 3.6
const GAP = 2
const TALL = 6.4
const DECADES = 4

/**
 * RTFx on a log scale, as blocks standing on a floor that is RTFx 1, real
 * time: a streaming server must clear it. Our two models, measured on a
 * laptop, stand on blue; the leaderboard's, on a GPU it does not name, stand
 * on pink after a gap. A dashed line across the tops marks RTFx 100.
 */
export function RtfScene({ items, label }: { items: RtfItem[]; label: string }) {
  const h = (v: number) => (TALL * Math.log10(v)) / DECADES
  const pos = (i: number) => {
    const gap = items.slice(0, i).filter((it, k) => k > 0 && it.ours !== items[k - 1].ours).length + (i > 0 && items[i].ours !== items[i - 1].ours ? 1 : 0)
    return { x: i * STEP + gap * GAP, y: -(i * STEP + gap * GAP) }
  }
  const first = pos(0)
  const lastPos = pos(items.length - 1)
  const line = h(100)
  const mid = (a: number, b: number) => (a + b) / 2
  return (
    <FitStage width={640} height={350} unit={22} fit pad={8} label={label}>
      {items.map((it, i) => {
        const p = pos(i)
        return <IsoPlatform key={`p${i}`} x={p.x - 0.4} y={p.y - 0.4} w={2.8} d={2.8} z={-0.2} h={0.2} tone={it.ours ? 'blue' : 'pink'} />
      })}
      {items.map((it, i) => {
        const p = pos(i)
        const hh = h(it.rtfx)
        return (
          <g key={it.label}>
            <IsoBlock x={p.x} y={p.y} w={2} d={2} h={hh} tone={it.ours ? 'blue' : 'pink'} icon={it.ours ? Laptop : Cpu} />
            <IsoBadge at={[p.x + 1, p.y + 1, hh]} dy={i % 2 ? -52 : -24} leader={i % 2 === 1} value={`RTFx ${fmt(it.rtfx)}`} tone={it.ours ? 'blue' : 'pink'} size={12} />
            <IsoBadge at={[p.x + 1, p.y + 2, 0]} dy={i % 2 ? 64 : 18} leader={i % 2 === 1} value={it.label} size={12} />
          </g>
        )
      })}
      <IsoWire from={[first.x, first.y + 2.4, line]} to={[lastPos.x + 2, lastPos.y + 2.4, line]} arrow="none" dashed label="RTFx 100 · 100 streams on one box" />
      <IsoBadge at={[mid(first.x, first.x + 1), first.y + 2.4, 0]} dx={-120} dy={-40} leader value="RTFx 1 · real time" tone="orange" size={12} />
    </FitStage>
  )
}

interface CostSceneProps {
  gpuLabel: string
  price: number
  modelLabel: string
  rtfx: number
  busy: number
  cost: number
  costText: string
  playing: boolean
  stepKey: unknown
  label: string
}

const LO = 1e-5
const HI = 1e-1

/**
 * What an hour of audio costs: an hour of audio feeds the server, whose busy
 * time is a gauge, and a coin stack on a log scale is the dollars per audio
 * hour. Change the GPU, the model or the busy time and the stack moves.
 */
export function ServeCostScene({ gpuLabel, price, modelLabel, rtfx, busy, cost, costText, playing, stepKey, label }: CostSceneProps) {
  const ribbon = { x: 0, y: 0.4, length: 4, depth: 1.8 }
  const server = { x: 5.6, y: -3.2, size: 1.7 }
  const model = { x: 9.6, y: -7.4, layers: 4, w: 2.4, d: 2.4, layerH: 0.5, gap: 0.2 }
  const stack = { x: 15.4, y: -9.6, r: 1.6 }
  const coins = Math.max(0.5, (6.4 * (Math.log10(Math.min(Math.max(cost, LO), HI)) - Math.log10(LO))) / (Math.log10(HI) - Math.log10(LO)))
  const toServer = { from: IsoWaveRibbon.anchor(ribbon, 'out'), to: IsoServer.anchor(server, 'in'), elbow: 'x' as const }
  const toModel = { from: IsoServer.anchor(server, 'out'), to: IsoModel.anchor(model, 'in'), elbow: 'x' as const }
  const toCoins = { from: IsoModel.anchor(model, 'out'), to: [stack.x - stack.r, stack.y + 0.6, 0.8] as Point3, elbow: 'x' as const }
  const rate = Math.min(6, Math.max(2, Math.round(Math.log10(rtfx))))
  return (
    <FitStage width={640} height={360} unit={22} fit pad={8} label={label}>
      <IsoWaveRibbon {...ribbon} tone="blue" progress={1} label="1 h of audio" />
      <IsoWire {...toServer} tone="blue" />
      <IsoServer {...server} tone="green" busy label={gpuLabel} labelIcon={Server} />
      <IsoWire {...toModel} tone="pink" />
      <IsoModel {...model} tone="sand" label={modelLabel} />
      <IsoWire {...toCoins} tone="amber" />
      <IsoCylinder x={stack.x} y={stack.y} r={stack.r} h={coins} tone="amber" rings={Math.max(2, Math.round(coins * 3))} level={1} />
      <Packets {...toServer} tone="blue" shape="square" count={rate} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <Packets {...toModel} tone="pink" count={rate} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <Packets {...toCoins} tone="amber" count={3} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <IsoBadge at={[server.x + 1.2, server.y + 0.6, 2.6]} dy={-24} value={`$${price.toFixed(2)} an hour`} tone="green" size={12} />
      <IsoGauge at={[server.x + 1.2, server.y + 0.6, 2.6]} dy={-50} value={busy} text={`busy ${Math.round(busy * 100)}%`} />
      <IsoBadge at={[model.x + 1.2, model.y + 1.2, 2.8]} dy={-24} value={`RTFx ${fmt(rtfx)}`} tone="pink" size={12} />
      <IsoBadge at={[stack.x, stack.y, coins]} dy={-24} value={`${costText} per audio hour`} tone="amber" size={12} />
      <IsoBadge at={[stack.x, stack.y + stack.r, 0]} dx={70} dy={26} value="estimate · log scale" size={12} />
    </FitStage>
  )
}
