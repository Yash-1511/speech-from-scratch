import { Cpu, Laptop, Server } from 'lucide-react'
import { FitStage } from '../_shared/machines'
import { IsoBadge, IsoBlock, IsoCylinder, IsoGauge, IsoModel, IsoPlatform, IsoServer, IsoWaveRibbon, IsoWire, Packets, type Point3 } from '../../../ui'
import { fmt } from '../../data/_shared/charts'

export interface RtfItem {
  label: string
  rtfx: number
  ours: boolean
}

const STEP = 4.4
const ROW = 8.5
const TALL = 6.4
const DECADES = 4
const SIDE = 2.6

/**
 * RTFx on a log scale, as blocks standing on a floor that is RTFx 1, real
 * time: a streaming server must clear it. Two shelves: ours, measured on a
 * laptop, stand on blue in front; the leaderboard's, on a GPU it does not
 * name, stand on pink behind. A dashed line across the tops marks RTFx 100.
 */
export function RtfScene({ items, label }: { items: RtfItem[]; label: string }) {
  const h = (v: number) => (TALL * Math.log10(v)) / DECADES
  const rows = [items.filter(it => it.ours), items.filter(it => !it.ours)]
  const pos = (row: number, col: number) => ({ x: col * STEP - row * ROW + row * 2, y: -col * STEP - row * ROW - row * 2 })
  const line = h(100)
  return (
    <FitStage width={640} height={400} unit={22} fit pad={8} label={label}>
      {rows.map((row, r) => {
        const last = pos(r, row.length - 1)
        const first = pos(r, 0)
        return <IsoPlatform key={`p${r}`} x={first.x - 0.8} y={last.y - 0.8} w={last.x - first.x + SIDE + 1.6} d={first.y - last.y + SIDE + 1.6} z={-0.2} h={0.2} tone={r === 0 ? 'blue' : 'pink'} />
      })}
      {[1, 0].map(r =>
        rows[r].map((it, c) => {
          const p = pos(r, c)
          const hh = h(it.rtfx)
          return (
            <g key={it.label}>
              <IsoBlock x={p.x} y={p.y} w={SIDE} d={SIDE} h={hh} tone={it.ours ? 'blue' : 'pink'} icon={it.ours ? Laptop : Cpu} />
              <IsoBadge at={[p.x + SIDE / 2, p.y + SIDE / 2, hh]} dy={-24} value={`RTFx ${fmt(it.rtfx)}`} tone={it.ours ? 'blue' : 'pink'} size={12} />
              <IsoBadge at={[p.x + SIDE / 2, p.y + SIDE, 0]} dy={c % 2 ? 46 : 18} leader={c % 2 === 1} value={it.label} size={12} />
            </g>
          )
        }),
      )}
      {rows.map((row, r) => {
        const a = pos(r, 0)
        const b = pos(r, row.length - 1)
        return <IsoWire key={`l${r}`} from={[a.x, a.y + SIDE + 0.4, line]} to={[b.x + SIDE, b.y + SIDE + 0.4, line]} arrow="none" dashed />
      })}
      <IsoBadge at={[pos(1, rows[1].length - 1).x + SIDE, pos(1, rows[1].length - 1).y + SIDE + 0.4, line]} dx={96} dy={-30} leader value="RTFx 100 · 100 streams on one box" size={12} />
      <IsoBadge at={[pos(0, 0).x - 0.8, pos(0, 0).y + SIDE + 0.4, 0]} dx={-96} dy={-12} leader value="RTFx 1 · real time" tone="orange" size={12} />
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
    <FitStage width={640} height={400} unit={22} fit pad={8} label={label}>
      <IsoPlatform x={-1} y={-2.6} z={-0.2} w={6} d={4} h={0.2} tone="blue" />
      <IsoPlatform x={4.6} y={-5.6} z={-0.2} w={4} d={4} h={0.2} tone="green" />
      <IsoPlatform x={8.4} y={-9.4} z={-0.2} w={4.4} d={5.4} h={0.2} tone="sand" />
      <IsoPlatform x={13} y={-12.2} z={-0.2} w={5.6} d={5.2} h={0.2} tone="amber" />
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
