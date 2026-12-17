import type { Net } from './mlp'

export interface NetDiagramProps {
  net: Net
  /** Node values to print and shade, one array per layer (from `forward(...).acts`). */
  acts?: Float64Array[]
  /** Per-weight values to draw instead of the weights, e.g. gradients. */
  edges?: Float64Array[]
  /** Which layer to draw in full colour. The others fade back. */
  activeLayer?: number
  inputLabels?: string[]
  outputLabel?: string
  height?: number
  label: string
}

const W = 440

/**
 * Circles are neurons, lines are weights. A thicker line is a bigger weight.
 * Blue lines push the next neuron up, violet lines push it down.
 */
export function NetDiagram({ net, acts, edges, activeLayer, inputLabels, outputLabel, height = 260, label }: NetDiagramProps) {
  const layers = net.sizes
  const x = (l: number) => 64 + (l / (layers.length - 1)) * (W - 150)
  const y = (l: number, j: number) => {
    const n = layers[l]
    const gap = Math.min(22, (height - 30) / Math.max(1, n))
    return height / 2 + (j - (n - 1) / 2) * gap
  }
  const source = edges ?? net.W
  let maxAbs = 1e-9
  for (const w of source) for (const v of w) maxAbs = Math.max(maxAbs, Math.abs(v))

  return (
    <svg className="ln-net" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      {source.map((w, l) => {
        const nIn = layers[l]
        const faded = activeLayer !== undefined && activeLayer !== l
        return (
          <g key={l} opacity={faded ? 0.25 : 1}>
            {Array.from(w, (v, k) => {
              const j = Math.floor(k / nIn)
              const i = k % nIn
              const t = Math.abs(v) / maxAbs
              return (
                <line
                  key={k}
                  x1={x(l)}
                  y1={y(l, i)}
                  x2={x(l + 1)}
                  y2={y(l + 1, j)}
                  stroke={v >= 0 ? 'var(--accent)' : 'var(--data-2)'}
                  strokeWidth={0.4 + 3.2 * t}
                  strokeOpacity={0.15 + 0.75 * t}
                />
              )
            })}
          </g>
        )
      })}
      {layers.map((n, l) =>
        Array.from({ length: n }, (_, j) => {
          const a = acts?.[l]?.[j]
          const shade = a === undefined ? 0 : Math.min(1, Math.abs(a))
          return (
            <g key={`${l}-${j}`}>
              <circle
                cx={x(l)}
                cy={y(l, j)}
                r={l === 0 || l === layers.length - 1 ? 9 : 6.5}
                fill={a === undefined ? 'var(--bg-raised)' : a >= 0 ? `color-mix(in srgb, var(--accent) ${Math.round(shade * 100)}%, var(--bg-raised))` : `color-mix(in srgb, var(--data-2) ${Math.round(shade * 100)}%, var(--bg-raised))`}
                stroke="var(--ink)"
                strokeWidth={1.2}
              />
              {l === 0 && inputLabels?.[j] && (
                <text x={x(l) - 16} y={y(l, j) + 4} textAnchor="end" className="ln-tick">
                  {inputLabels[j]}
                  {a !== undefined ? ` = ${a.toFixed(2)}` : ''}
                </text>
              )}
              {l === layers.length - 1 && (
                <text x={x(l) + 16} y={y(l, j) + 4} className="ln-tick">
                  {outputLabel ?? 'out'}
                  {a !== undefined ? ` = ${a.toFixed(2)}` : ''}
                </text>
              )}
            </g>
          )
        }),
      )}
      {layers.map((n, l) => (
        <text key={l} x={x(l)} y={height - 4} textAnchor="middle" className="ln-tick">
          {l === 0 ? 'input' : l === layers.length - 1 ? 'output' : `layer ${l} · ${n}`}
        </text>
      ))}
    </svg>
  )
}
