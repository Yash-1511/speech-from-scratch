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
  const at = (i: number) => ({ x: 4 + i * STEP, y: -i * STEP + 1.4 })
  const filling = Math.max(0, rows.findIndex((r, i) => amount - rows.slice(0, i).reduce((s, x) => s + x.low, 0) < r.low))
  const active = amount <= 0 ? -1 : rows.every((r, i) => amount - rows.slice(0, i).reduce((s, x) => s + x.low, 0) >= r.low) ? rows.length - 1 : filling
  const route = (i: number) => ({ from: [1.6, 1, 0.9] as Point3, to: [at(i).x - R, at(i).y + 0.6, 0.6] as Point3, elbow: 'x' as const })
  return (
    <FitStage width={640} height={360} unit={22} fit pad={8} label={label}>
      <IsoPlatform x={-1} y={-(rows.length - 1) * STEP - 0.4} z={-0.2} w={(rows.length - 1) * STEP + 7} d={(rows.length - 1) * STEP + 4.2} h={0.2} tone="sand" />
      <IsoPerson x={0} y={0} tone="blue" size={1.7} gesture />
      <IsoBadge at={[0.2, 0.2, 0]} dy={30} value="sponsor" size={12} />
      {active >= 0 && <IsoWire {...route(active)} tone="green" active />}
      {rows.map((r, i) => {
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
