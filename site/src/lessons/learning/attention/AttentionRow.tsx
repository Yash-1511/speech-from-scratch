import { IsoBadge, IsoBox, IsoStage, IsoWire, Packets, Pill, useIso, type Point3 } from '../../../ui'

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
  height?: number
  label: string
}

/**
 * The frames of the clip as a row of blocks. Each block grows with the share the
 * asking frame (green) takes from it, and blue wires carry those shares from the
 * biggest ones back to the asking frame.
 */
export function AttentionRow({ height = 130, label, ...rest }: AttentionRowProps) {
  return (
    <IsoStage width={640} height={height} unit={21} fit pad={8} label={label}>
      <Row {...rest} />
    </IsoStage>
  )
}

function Row({ labels, query, shares, arcs = 0, links, onSelect, playing, stepKey }: Omit<AttentionRowProps, 'height' | 'label'>) {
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
      {shares &&
        top.map(j => {
          const [x, y] = at(j)
          return <IsoBadge key={`b${j}`} at={[x + SIDE / 2, y + SIDE / 2, h(j)]} dy={-10} value={`${Math.round(shares[j] * 100)}%`} size={12} />
        })}
      {(() => {
        const [x, y] = at(query)
        const [px, py] = project([x + SIDE / 2, y + SIDE, 0])
        return <Pill x={px} y={py + 32} text={`frame ${query + 1} asks`} size={11} compact tone="green" />
      })()}
    </>
  )
}
