import type { LucideIcon } from 'lucide-react'
import { IsoBadge, IsoCylinder, IsoPerson, IsoPlatform, IsoWire, Packets, type Point3 } from '../../../ui'
import { FitStage } from '../_shared/machines'

export interface LedgerRow {
  when: string
  item: string
  est: string
  /** Low and high estimate, in dollars: the drum is as tall as the high one. */
  low: number
  high: number
  icon: LucideIcon
}

const STEP = 4.8
const TALL = 6.4
const FLOOR = 0.9
const R = 0.9

/**
 * The cost ledger as four drums on a shelf. Each is as tall as its high
 * estimate (the small ones keep a minimum height), filled green by the money
 * sponsored so far at the low estimate, in milestone order. A sponsor on the
 * left sends coins to the drum that is filling.
 */
export function SponsorScene({ rows, amount, playing, stepKey, label }: { rows: LedgerRow[]; amount: number; playing: boolean; stepKey: unknown; label: string }) {
  const top = Math.max(...rows.map(r => r.high))
  // Two shelves of two drums: the first two entries in front, the last two behind and a little to the right.
  const at = (i: number) => ({ x: 4 + (i % 2) * STEP - (i >> 1) * 2.8, y: 1.4 - (i % 2) * STEP - (i >> 1) * 10 })
  const filling = Math.max(0, rows.findIndex((r, i) => amount - rows.slice(0, i).reduce((s, x) => s + x.low, 0) < r.low))
  const active = amount <= 0 ? -1 : rows.every((r, i) => amount - rows.slice(0, i).reduce((s, x) => s + x.low, 0) >= r.low) ? rows.length - 1 : filling
  const route = (i: number) => ({ from: [-0.4, 1, 0.9] as Point3, to: [at(i).x - R, at(i).y + 0.6, 0.6] as Point3, elbow: i < 2 ? ('x' as const) : ('y' as const) })
  return (
    <FitStage width={640} height={400} unit={22} fit pad={8} label={label}>
      <IsoPlatform x={at(2).x - 2.2} y={at(3).y - 2.2} z={-0.3} w={at(3).x - at(2).x + 4.4} d={at(2).y - at(3).y + 4.4} h={0.2} tone="sand" />
      <IsoPlatform x={at(0).x - 2.2} y={at(1).y - 2.2} z={-0.3} w={at(1).x - at(0).x + 4.4} d={at(0).y - at(1).y + 4.4} h={0.2} tone="sand" />
      {rows.map((r, i) => {
        const p = at(i)
        const before = rows.slice(0, i).reduce((s, x) => s + x.low, 0)
        return <IsoPlatform key={`t${i}`} x={p.x - R - 0.9} y={p.y - R - 0.9} z={-0.2} w={2 * R + 1.8} d={2 * R + 1.8} h={0.2} tone={amount - before >= r.low ? 'green' : 'sand'} />
      })}
      <IsoPerson x={-2} y={1} tone="blue" size={1.9} gesture />
      <IsoBadge at={[-2, 1, 3.4]} dy={-8} value="sponsor" size={12} />
      {active >= 0 && <IsoWire {...route(active)} tone="green" active />}
      {[...rows.keys()].reverse().map(i => {
        const r = rows[i]
        const before = rows.slice(0, i).reduce((s, x) => s + x.low, 0)
        const level = Math.max(0, Math.min(1, (amount - before) / r.low))
        const h = Math.max(FLOOR, (TALL * r.high) / top)
        const p = at(i)
        const full = level >= 1
        return (
          <g key={r.when}>
            <IsoCylinder x={p.x} y={p.y} r={R} h={h} tone={full ? 'green' : 'sand'} rings={Math.max(1, Math.round(h))} level={level} icon={r.icon} glow={i === active} label={r.item} />
            <IsoBadge at={[p.x, p.y, h]} dy={i % 2 ? -52 : -24} leader={i % 2 === 1} value={`${r.when} · ${r.est}`} tone={full ? 'green' : undefined} size={12} />
          </g>
        )
      })}
      {active >= 0 && <Packets {...route(active)} tone="green" count={4} size={4} playing={playing} stepKey={`${String(stepKey)}-${active}`} duration={1500} />}
    </FitStage>
  )
}
