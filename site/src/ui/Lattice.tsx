import { useId, useMemo, useRef } from 'react'
import { HEAT_VARS, makeRamp, rampCss } from './colors'
import { useCssVars } from './hooks'
import { monoWidth } from './IsoParts'
import { labelStride, MIN_TEXT_PX, readable, textScaleStyle, useSvgScale } from './textScale'
import './figures.css'

export interface GridPoint {
  t: number
  u: number
}

export interface LatticeProps {
  /** Number of encoder frames: columns. */
  T: number
  /** The tokens to write, bottom to top. Row u means "u tokens written so far". */
  tokens: string[]
  /** Optional shading per node, `values[u][t]` from 0 to 1. */
  values?: number[][]
  /** Nodes visited in order. A step up writes a token, a step right moves to a later frame. */
  path?: GridPoint[]
  /** The node the decoder is at now. */
  current?: GridPoint
  /** Faint extra moves, e.g. every jump a TDT joint could choose from one point. */
  options?: [GridPoint, GridPoint][]
  /** Draw the token written by each upward move next to it. */
  labelMoves?: boolean
  cell?: number
  label: string
}

const TOP = 16

/**
 * The transducer grid: frames run left to right, tokens written so far run
 * bottom to top. Decoding starts at the bottom left and must finish past the
 * top right, having written every token and read every frame. Each token is
 * written beside the move that emits it: to the right of a straight move up,
 * above a move that also skips frames. "end" sits above the box past the last frame.
 */
export function Lattice({ T, tokens, values, path = [], options = [], current, labelMoves = true, cell = 34, label }: LatticeProps) {
  const id = useId().replace(/:/g, '')
  const U = tokens.length
  const sep = tokens.some(x => x.length > 1) ? ' ' : ''
  const rowLabels = Array.from({ length: U + 1 }, (_, u) => (u === 0 ? 'nothing' : `"${tokens.slice(0, u).join(sep)}"`))
  const ref = useRef<SVGSVGElement>(null)
  const k = useSvgScale(ref)
  const fs = readable(MIN_TEXT_PX, k)
  const LEFT = 16 + Math.max(...rowLabels.map(l => monoWidth(l, fs)))
  // Frame numbers, then the axis title a line below them: both grow as the figure is drawn smaller.
  const tickY = 6 + fs
  const BOTTOM = tickY + fs * 1.4 + 4
  const vars = useCssVars(HEAT_VARS)
  const lut = useMemo(() => makeRamp(HEAT_VARS.map(v => vars[v] || '#000')), [vars])
  const width = LEFT + (T + 1) * cell + 10
  const height = TOP + (U + 1) * cell + BOTTOM
  const cx = (t: number) => LEFT + t * cell + cell / 2
  const cy = (u: number) => TOP + (U - u) * cell + cell / 2
  const tickEvery = labelStride(Array.from({ length: T }, (_, t) => cx(t)), monoWidth(String(T), fs) + 6)

  return (
    <svg ref={ref} className="kit-lattice" viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width, ...textScaleStyle(k) }} role="img" aria-label={label}>
      <defs>
        <marker id={`up-${id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" />
        </marker>
        <marker id={`right-${id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--ink-soft)" />
        </marker>
      </defs>
      {Array.from({ length: U + 1 }, (_, u) =>
        Array.from({ length: T }, (_, t) => {
          const v = values?.[u]?.[t]
          return (
            <rect
              key={`${u}-${t}`}
              x={LEFT + t * cell + 2}
              y={TOP + (U - u) * cell + 2}
              width={cell - 4}
              height={cell - 4}
              rx={3}
              fill={v === undefined ? 'var(--bg)' : rampCss(lut, v)}
              stroke="var(--rule-soft)"
            />
          )
        }),
      )}
      <rect x={LEFT + T * cell + 2} y={TOP + 2} width={cell - 4} height={cell - 4} rx={3} fill="none" stroke="var(--ink-soft)" strokeDasharray="3 3" />
      <text x={cx(T)} y={TOP - 3} textAnchor="middle" className="kit-lattice-tick">
        end
      </text>
      {Array.from({ length: T }, (_, t) =>
        t % tickEvery === 0 ? (
          <text key={t} x={cx(t)} y={height - BOTTOM + tickY} textAnchor="middle" className="kit-lattice-tick">
            {t + 1}
          </text>
        ) : null,
      )}
      <text x={LEFT + (T * cell) / 2} y={height - 4} textAnchor="middle" className="kit-lattice-tick">
        audio frame →
      </text>
      {rowLabels.map((l, u) => (
        <text key={u} x={LEFT - 8} y={cy(u) + 4} textAnchor="end" className="kit-lattice-tick">
          {l}
        </text>
      ))}
      {options.map(([a, b], k) => (
        <line key={k} x1={cx(a.t)} y1={cy(a.u)} x2={cx(b.t)} y2={cy(b.u)} stroke={b.u > a.u ? 'var(--accent)' : 'var(--ink-soft)'} strokeOpacity={0.45} strokeWidth={1.5} strokeDasharray="4 3" />
      ))}
      {path.slice(1).map((b, k) => {
        const a = path[k]
        const emit = b.u > a.u
        const x1 = cx(a.t)
        const y1 = cy(a.u)
        const x2 = cx(b.t)
        const y2 = cy(b.u)
        const len = Math.hypot(x2 - x1, y2 - y1) || 1
        const shrink = 9 / len
        return (
          <g key={k}>
            <line
              x1={x1 + (x2 - x1) * shrink}
              y1={y1 + (y2 - y1) * shrink}
              x2={x2 - (x2 - x1) * shrink}
              y2={y2 - (y2 - y1) * shrink}
              stroke={emit ? 'var(--accent)' : 'var(--ink-soft)'}
              strokeWidth={emit ? 3 : 2}
              markerEnd={`url(#${emit ? 'up' : 'right'}-${id})`}
            />
            {emit && labelMoves && (
              <text
                x={(x1 + x2) / 2 + (x2 === x1 ? 8 : ((y2 - y1) / len) * 11)}
                y={(y1 + y2) / 2 + 4 - (x2 === x1 ? 0 : ((x2 - x1) / len) * 11)}
                textAnchor={x2 === x1 ? 'start' : 'middle'}
                className="kit-lattice-move"
              >
                {tokens[b.u - 1]}
              </text>
            )}
          </g>
        )
      })}
      {path.map((p, k) => (
        <circle key={k} cx={cx(p.t)} cy={cy(p.u)} r={4} fill={p.t >= T ? 'var(--accent)' : 'var(--ink)'} />
      ))}
      {current && current.t < T && <circle cx={cx(current.t)} cy={cy(current.u)} r={9} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
    </svg>
  )
}
