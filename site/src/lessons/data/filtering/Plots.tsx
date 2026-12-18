import { useRef } from 'react'
import { SvgPill, readable, useSvgScale } from '../../../ui'
import type { Clip } from '../_shared/pool'

const W = 640

/** Tick size and margins for a plot drawn at scale `k`: ticks never render under 11 px, and the margins grow with them. */
function frame(k: number) {
  const f = readable(11, k)
  return { f, L: f * 3.4 + 12, B: f * 2.6 + 14, T: f + 12 }
}

/** Each clip as a dot: duration across, label length up. The two lines are the character-rate limits. */
export function RateScatter({ clips, lo, hi, kept }: { clips: Clip[]; lo: number; hi: number; kept: (c: Clip) => boolean }) {
  const ref = useRef<SVGSVGElement>(null)
  const H = 180
  const { f, L, B, T } = frame(useSvgScale(ref))
  const maxX = 22
  const maxY = Math.max(...clips.map(c => c.label.length)) * 1.05
  const x = (d: number) => L + (d / maxX) * (W - L - 10)
  const y = (n: number) => H - B - (n / maxY) * (H - B - T)
  const line = (rate: number) => {
    const x2 = Math.min(maxX, maxY / rate)
    return { x1: x(0), y1: y(0), x2: x(x2), y2: y(rate * x2) }
  }
  const xs = Array.from({ length: 41 }, (_, i) => (i / 40) * maxX)
  const band = [...xs.map(d => `${x(d)},${y(Math.min(maxY, hi * d))}`), ...xs.reverse().map(d => `${x(d)},${y(Math.min(maxY, lo * d))}`)].join(' ')
  const tick = { fontSize: f }
  return (
    <svg ref={ref} className="fl-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Scatter of clip duration against label length. Clips between ${lo} and ${hi} characters per second are kept.`}>
      <line className="fl-axis" x1={L} y1={H - B} x2={W - 10} y2={H - B} />
      <line className="fl-axis" x1={L} y1={T} x2={L} y2={H - B} />
      {[0, 5, 10, 15, 20].map(s => (
        <text key={s} className="fl-tick" style={tick} x={x(s)} y={H - B + f + 4} textAnchor="middle">
          {s} s
        </text>
      ))}
      {[200, 400, 600].filter(n => n < maxY).map(n => (
        <text key={n} className="fl-tick" style={tick} x={L - 6} y={y(n) + f * 0.36} textAnchor="end">
          {n}
        </text>
      ))}
      <polygon className="fl-band" points={band} />
      <line className="fl-limit" {...line(hi)} />
      <line className="fl-limit" {...line(lo)} />
      <text className="fl-tick fl-strong" style={tick} x={line(hi).x2 - 4} y={line(hi).y2 + f + 4} textAnchor="end">
        {hi} chars/s
      </text>
      <text className="fl-tick fl-strong" style={tick} x={x(maxX) - 4} y={y(Math.min(maxY, lo * maxX)) - 6} textAnchor="end">
        {lo} chars/s
      </text>
      {clips.map(c => (
        <circle key={c.id} className={kept(c) ? 'fl-dot' : 'fl-dot is-out'} cx={x(Math.min(c.duration, maxX))} cy={y(c.label.length)} r={3.2}>
          <title>{`${c.duration.toFixed(1)} s, ${c.label.length} chars: ${c.label.slice(0, 60)}`}</title>
        </circle>
      ))}
      <text className="fl-tick" style={tick} x={W - 10} y={H - 4} textAnchor="end">
        duration →
      </text>
      <text className="fl-tick" style={tick} x={4} y={f}>
        chars ↑
      </text>
    </svg>
  )
}

/** The combinations no other one beats on both counts: more audio kept and a lower label error. */
function front(points: { kept: number; wer: number }[]) {
  const out: { kept: number; wer: number }[] = []
  for (const p of [...points].sort((a, b) => b.kept - a.kept || a.wer - b.wer)) if (!out.length || p.wer < out[out.length - 1].wer) out.push(p)
  return out
}

/** Every on/off combination of the filters as a point: audio kept across, label error up. */
export function Frontier({ points, current }: { points: { kept: number; wer: number; label: string }[]; current: { kept: number; wer: number } }) {
  const ref = useRef<SVGSVGElement>(null)
  const H = 196
  const { f, L, B, T } = frame(useSvgScale(ref))
  const maxY = Math.max(...points.map(p => p.wer), current.wer) * 1.1
  const x = (k: number) => L + 12 + k * (W - L - 36)
  const y = (w: number) => H - B - (w / maxY) * (H - B - T)
  const tick = { fontSize: f }
  const readout = `your choice · ${Math.round(current.kept * 100)}% kept · ${(current.wer * 100).toFixed(1)}% WER`
  const right = x(current.kept) > W * 0.55
  return (
    <svg ref={ref} className="fl-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Every combination of filters as a point. Further right keeps more audio, lower has cleaner labels. The inked line joins the combinations nothing beats.">
      <line className="fl-axis" x1={L} y1={H - B} x2={W - 10} y2={H - B} />
      <line className="fl-axis" x1={L} y1={T} x2={L} y2={H - B} />
      {[0, 0.25, 0.5, 0.75, 1].map(k => (
        <text key={k} className="fl-tick" style={tick} x={x(k)} y={H - B + f + 4} textAnchor="middle">
          {k * 100}%
        </text>
      ))}
      {[0.1, 0.2, 0.3].filter(w => w < maxY).map(w => (
        <text key={w} className="fl-tick" style={tick} x={L - 6} y={y(w) + f * 0.36} textAnchor="end">
          {w * 100}%
        </text>
      ))}
      <polyline className="fl-pareto" points={front(points).map(p => `${x(p.kept)},${y(p.wer)}`).join(' ')} />
      {points.map(p => (
        <circle key={p.label} className="fl-dot is-option" cx={x(p.kept)} cy={y(p.wer)} r={5}>
          <title>{p.label}</title>
        </circle>
      ))}
      <circle className="fl-current" cx={x(current.kept)} cy={y(current.wer)} r={12} />
      <SvgPill x={x(current.kept) + (right ? -18 : 18)} y={y(current.wer) - 22 < T ? y(current.wer) + 24 : y(current.wer) - 22} text={readout} anchor={right ? 'end' : 'start'} />
      <text className="fl-tick" style={tick} x={W - 10} y={H - 4} textAnchor="end">
        audio kept →
      </text>
      <text className="fl-tick" style={tick} x={4} y={f}>
        label WER ↑
      </text>
    </svg>
  )
}
