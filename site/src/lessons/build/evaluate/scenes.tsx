import { Check, X } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoCylinder, IsoPlatform } from '../../../ui'
import { FitStage } from '../_shared/machines'

export interface FairRow {
  what: string
  value: string
  why: string
  ok: boolean
  /** The WER bar's height in WER points; a range draws its low part solid and the rest pale. */
  wer: number | [number, number] | null
}

const STEP = 5.4
const ROW = 9.2
const SHIFT = 2.6
const TALL = 5.6
const MAX = 13.2

/**
 * Four published Hindi numbers, one lane each, in two rows of two: a test-set
 * drum and a WER bar standing on a platform. Only the lane with the recipe's
 * own clips and rules stands on green; the others stand on red with the
 * mismatch named under them.
 */
export function FairScene({ rows, label }: { rows: FairRow[]; label: string }) {
  const h = (v: number) => (TALL * v) / MAX
  return (
    <FitStage width={640} height={400} unit={22} fit pad={8} label={label}>
      {[1, 0].map(r => (
        <IsoPlatform key={`row${r}`} x={-r * (ROW - SHIFT) - 1.4} y={-r * (ROW + SHIFT) - STEP - 1.2} z={-0.3} w={STEP + 6.2} d={STEP + 5.8} h={0.2} tone="sand" />
      ))}
      {[...rows.keys()].reverse().map(i => {
        const r = rows[i]
        const x = (i % 2) * STEP - (i >> 1) * (ROW - SHIFT)
        const y = -(i % 2) * STEP - (i >> 1) * (ROW + SHIFT)
        const low = Array.isArray(r.wer) ? r.wer[0] : r.wer
        const high = Array.isArray(r.wer) ? r.wer[1] : r.wer
        const top = r.wer === null ? 2.4 : h(high ?? 0)
        return (
          <g key={r.what}>
            <IsoPlatform x={x} y={y} w={3.6} d={3.4} h={0.3} tone={r.ok ? 'green' : 'red'} />
            <IsoCylinder x={x + 1} y={y + 1.7} z={0.3} r={0.85} h={1.2} tone="blue" rings={2} level={0.75} />
            {r.wer === null ? (
              <IsoBlock x={x + 2} y={y + 1} z={0.3} w={1.2} d={1.2} h={top} tone="green" state="idle" dim icon={Check} />
            ) : (
              <>
                <IsoBlock x={x + 2} y={y + 1} z={0.3} w={1.2} d={1.2} h={Math.max(0.2, h(low ?? 0))} tone={r.ok ? 'green' : 'red'} icon={r.ok ? Check : X} />
                {Array.isArray(r.wer) && <IsoBlock x={x + 2} y={y + 1} z={0.3 + h(low ?? 0)} w={1.2} d={1.2} h={h(high ?? 0) - h(low ?? 0)} tone="red" dim />}
              </>
            )}
            <IsoBadge at={[x + 2.6, y + 1.6, 0.3 + top]} dy={-24} value={r.value} tone={r.ok ? 'green' : 'red'} size={12} />
            <IsoBadge at={[x + 1.8, y + 3.4, 0]} dy={18} value={r.what} size={12} />
            <IsoBadge at={[x + 1.8, y + 3.4, 0]} dy={46} value={r.why} tone={r.ok ? 'green' : undefined} size={12} />
          </g>
        )
      })}
    </FitStage>
  )
}
