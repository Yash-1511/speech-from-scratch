import { GitCompareArrows } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoCylinder, IsoDocument, IsoStage, IsoWire, Packets, boxAnchor, pct, type ErrorCounts, type Point3 } from '../../../ui'

const REF_DOC = { x: -3, y: -0.2 }
const HYP_DOC = { x: -3.4, y: 1.8 }
const ALIGN = { x: 0, y: -0.8, w: 1.4, d: 1.4, h: 1.1 }
const BINS = [
  { key: 'substitutions', letter: 'S', what: 'wrong word' },
  { key: 'deletions', letter: 'D', what: 'left out' },
  { key: 'insertions', letter: 'I', what: 'extra' },
] as const

/**
 * Scoring as a machine: the reference (teal) and the model output (blue) go
 * into the aligner, which drops each mistake into one of three orange bins. A
 * bin is as tall as its count, so the three heights add up to the errors.
 */
export function WerMachine({ c, n, playing, stepKey, height = 150, label }: { c: ErrorCounts; n: number; playing: boolean; stepKey: unknown; height?: number; label: string }) {
  const bins = BINS.map((b, k) => ({ ...b, count: c[b.key], x: 3.4 + k * 3.1, y: -2.9 - k * 3.1, r: 0.55, h: 0.25 + 0.3 * c[b.key] }))
  const refIn = { from: IsoDocument.anchor(REF_DOC, 'out'), to: boxAnchor(ALIGN, 'in', 0.6), elbow: 'x' as const }
  const hypIn = { from: IsoDocument.anchor(HYP_DOC, 'out'), to: boxAnchor(ALIGN, 'in', 0.3), elbow: 'x' as const }
  // The wires enter the bins from the front, so each bin's pill sits above it, clear of them.
  const out = bins.map(b => ({ from: boxAnchor(ALIGN, 'out', 0.4), to: IsoCylinder.anchor(b, 'in', 0.5) as Point3, elbow: 'x' as const }))
  return (
    <IsoStage width={640} height={height} unit={24} fit pad={8} label={label}>
      <IsoDocument {...REF_DOC} tone="teal" lines={4} />
      <IsoDocument {...HYP_DOC} tone="blue" lines={4} />
      <IsoBlock {...ALIGN} tone="pink" icon={GitCompareArrows} sublabel="align" active />
      {bins.map(b => (
        <IsoCylinder key={b.key} x={b.x} y={b.y} r={b.r} h={b.h} tone="orange" glow={b.count > 0} dim={b.count === 0} />
      ))}
      {out.map((r, k) => (
        <g key={k}>
          <IsoWire {...r} tone="orange" dim={bins[k].count === 0} />
          {bins[k].count > 0 && <Packets {...r} tone="orange" count={1} playing={playing} stepKey={stepKey} duration={1400} />}
        </g>
      ))}
      {bins.map(b => (
        <IsoBadge key={b.key} at={[b.x, b.y, b.h]} dy={-22} value={`${b.letter} ${b.count} · ${b.what}`} tone={b.count ? 'orange' : undefined} />
      ))}
      <IsoWire {...refIn} tone="teal" />
      <Packets {...refIn} tone="teal" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoWire {...hypIn} tone="blue" />
      <Packets {...hypIn} tone="blue" shape="square" count={2} size={3.4} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoBadge at={[ALIGN.x + ALIGN.w / 2, ALIGN.y + ALIGN.d / 2, ALIGN.h]} dx={-44} dy={-24} value={`N = ${n} words`} tone="teal" />
      <IsoBadge at={[bins[2].x, bins[2].y, 0]} dx={84} dy={-8} value={`WER ${pct(c.rate)}`} tone={c.rate === 0 ? 'green' : 'orange'} />
    </IsoStage>
  )
}
