import { useContext } from 'react'
import { IsoBadge, IsoBox, IsoStage, IsoWire, Packets, Pill, TextScale, readable, useIso, type Point3 } from '../../../ui'

const STEP = 0.62
const SIDE = 0.48
const at = (i: number): [number, number] => [i * STEP, -i * STEP]

export interface AttentionRowProps {
  labels: string[]
  /** The frame asking: lifted and green. */
  query: number
  /** The asking frame's share of each frame, 0 to 1. Leave out for frames on their own. */
  shares?: number[]
  /** How many of the biggest shares get a wire from the asking frame. */
  arcs?: number
  /** Or name the frames to wire yourself. */
  links?: number[]
  onSelect?: (i: number) => void
  playing: boolean
  stepKey: unknown
  width?: number
  height?: number
  label: string
}

/**
 * The frames of the clip as a row of blocks. Each block grows with the share the
 * asking frame (green) takes from it, and blue wires carry those shares from the
 * biggest ones back to the asking frame.
 */
export function AttentionRow({ width = 640, height = 130, label, ...rest }: AttentionRowProps) {
  return (
    <IsoStage width={width} height={height} unit={21} fit pad={8} label={label}>
      <Row {...rest} />
    </IsoStage>
  )
}

/**
 * Centres as close to `want` as they can be while keeping `size` apart plus
 * `gap`, in the same order, and kept between `lo` and `hi` when they fit.
 */
function spread(want: number[], size: number[], gap: number, lo: number, hi: number) {
  const order = want.map((_, i) => i).sort((a, b) => want[a] - want[b])
  const pos = [...want]
  order.forEach((i, k) => {
    if (k > 0) pos[i] = Math.max(want[i], pos[order[k - 1]] + (size[order[k - 1]] + size[i]) / 2 + gap)
  })
  const back = want.reduce((sum, v, i) => sum + pos[i] - v, 0) / want.length
  const out = pos.map(p => p - back)
  const under = lo - Math.min(...out.map((p, i) => p - size[i] / 2))
  const over = Math.max(...out.map((p, i) => p + size[i] / 2)) - hi
  const shift = under > 0 ? under : over > 0 ? -over : 0
  return out.map(p => p + shift)
}

/** The share pills in one row above the frames, spread so neighbours never touch, each with a leader to its frame. */
function SharePills({ pills, ends }: { pills: { at: Point3; text: string }[]; ends: [Point3, Point3] }) {
  const { project } = useIso()
  const fs = readable(12, useContext(TextScale) ?? 1)
  const pts = pills.map(p => project(p.at))
  if (!pts.length) return null
  // The kit pill: mono text plus 10 px each side, 12 px taller than its text.
  const w = pills.map(p => p.text.length * fs * 0.6 + 20)
  const y = Math.min(...pts.map(p => p[1])) - 14 - (fs + 12) / 2
  const [lo, hi] = ends.map(e => project(e)[0]).sort((a, b) => a - b)
  const xs = spread(pts.map(p => p[0]), w, 6, lo, hi)
  return (
    <>
      {pills.map((p, i) => (
        <IsoBadge key={i} at={p.at} dx={xs[i] - pts[i][0]} dy={y - pts[i][1]} value={p.text} size={12} leader />
      ))}
    </>
  )
}

function Row({ labels, query, shares, arcs = 0, links, onSelect, playing, stepKey }: Omit<AttentionRowProps, 'width' | 'height' | 'label'>) {
  const { project } = useIso()
  const max = shares ? Math.max(...shares) : 1
  const h = (i: number) => (shares ? 0.18 + 1.5 * (shares[i] / max) : 0.4) + (i === query ? 0.25 : 0)
  const top = links
    ? links
    : shares
    ? shares
        .map((v, j) => [v, j] as const)
        .filter(([, j]) => j !== query)
        .sort((a, b) => b[0] - a[0])
        .slice(0, arcs)
        .map(([, j]) => j)
    : []
  const route = (j: number) => {
    const [qx, qy] = at(query)
    const [tx, ty] = at(j)
    const lift = 1.5 + 0.05 * Math.abs(j - query)
    const c = SIDE / 2
    const points: Point3[] = [
      [tx + c, ty + c, h(j)],
      [tx + c, ty + c, lift],
      [qx + c, qy + c, lift],
      [qx + c, qy + c, h(query)],
    ]
    return { from: points[0], to: points[3], points }
  }
  return (
    <>
      {labels.map((l, i) => {
        const [x, y] = at(i)
        const share = shares?.[i]
        const strength = share === undefined ? 1 : 0.35 + 0.65 * (share / max)
        const [lx, ly] = project([x + SIDE / 2, y + SIDE, 0])
        const name = `Frame ${i + 1}: ${l}${share !== undefined ? `, ${Math.round(share * 100)}%` : ''}`
        const pick = onSelect ? () => onSelect(i) : undefined
        return (
          <g
            key={i}
            className={onSelect ? 'at-frame is-pickable' : 'at-frame'}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-label={onSelect ? name : undefined}
            aria-pressed={onSelect ? i === query : undefined}
            onClick={pick}
            onKeyDown={pick ? e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick()) : undefined}
          >
            <g opacity={i === query ? 1 : strength}>
              <IsoBox x={x} y={y} w={SIDE} d={SIDE} h={h(i)} tone={i === query ? 'green' : l === '·' ? 'sand' : 'blue'} round={2} shadow={false} />
            </g>
            <text x={lx} y={ly + 12} textAnchor="middle" className="at-frame-label">
              {l}
            </text>
          </g>
        )
      })}
      {top.map(j => (
        <IsoWire key={`w${j}`} {...route(j)} tone="blue" />
      ))}
      {top.map(j => (
        <Packets key={`p${j}`} {...route(j)} tone="blue" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1600 + 40 * Math.abs(j - query)} />
      ))}
      {shares && (
        <SharePills
          pills={top.map(j => {
            const [x, y] = at(j)
            return { at: [x + SIDE / 2, y + SIDE / 2, h(j)] as Point3, text: `${Math.round(shares[j] * 100)}%` }
          })}
          ends={[[0, SIDE, 0], [at(labels.length - 1)[0] + SIDE, at(labels.length - 1)[1], 0]]}
        />
      )}
      {(() => {
        const [x, y] = at(query)
        const [px, py] = project([x + SIDE / 2, y + SIDE, 0])
        return <Pill x={px} y={py + 32} text={`frame ${query + 1} asks`} size={11} compact tone="green" />
      })()}
    </>
  )
}
