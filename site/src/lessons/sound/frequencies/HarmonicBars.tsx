import { useRef } from 'react'
import { SvgPill, TextScale, binFrequency, textScaleStyle, useSvgScale } from '../../../ui'
import { VOWEL_FORMANTS } from '../../../ui/audio/synth'

const W = 640
const H = 300
const L = 12
const R = 12
const T = 56
const B = 52
const F_MAX = 4000

interface HarmonicBarsProps {
  /** FFT magnitudes of the vowel, one per bin. */
  values: ArrayLike<number>
  sampleRate: number
  nFft: number
  f0: number
  voice: keyof typeof VOWEL_FORMANTS
  label: string
}

/** A resonance curve: the loudness the mouth gives a sine at each frequency, as the synth sums it. */
const envelope = (formants: readonly number[], f: number) => formants.reduce((sum, fc, k) => sum + Math.exp(-0.5 * ((f - fc) / 90) ** 2) / (k + 1), 0)

/**
 * The vowel's spectrum as chunky bars, one per multiple of the pitch, with the
 * mouth's formant hump behind them in orange. Bar heights are the measured FFT
 * peaks; the hump is the curve the synth weights each sine by.
 */
export function HarmonicBars({ values, sampleRate, nFft, f0, voice, label }: HarmonicBarsProps) {
  const ref = useRef<SVGSVGElement>(null)
  const k = useSvgScale(ref)
  const formants = VOWEL_FORMANTS[voice]
  const plotW = W - L - R
  const plotH = H - T - B
  const x = (f: number) => L + (f / F_MAX) * plotW
  const nHarm = Math.floor(F_MAX / f0)
  const bin = (f: number) => Math.round(f / binFrequency(1, sampleRate, nFft))
  const heights = Array.from({ length: nHarm }, (_, i) => {
    const b = bin((i + 1) * f0)
    return Math.max(values[b - 1] ?? 0, values[b] ?? 0, values[b + 1] ?? 0)
  })
  const top = Math.max(...heights, 1e-9)
  const humpTop = Math.max(...Array.from({ length: 160 }, (_, i) => envelope(formants, (i / 159) * F_MAX)))
  const hump = Array.from({ length: 161 }, (_, i) => {
    const f = (i / 160) * F_MAX
    return `${x(f).toFixed(1)},${(T + plotH - (envelope(formants, f) / humpTop) * plotH * 0.95).toFixed(1)}`
  })
  const barW = Math.min(18, (f0 / F_MAX) * plotW * 0.7)
  return (
    <svg ref={ref} className="snd-harmonics" viewBox={`0 0 ${W} ${H}`} style={textScaleStyle(k)} role="img" aria-label={label}>
      <TextScale.Provider value={k}>
        <polygon points={`${x(0)},${T + plotH} ${hump.join(' ')} ${x(F_MAX)},${T + plotH}`} className="snd-hump" />
        {heights.map((h, i) => {
          const bh = (h / top) * plotH * 0.95
          return <rect key={i} x={x((i + 1) * f0) - barW / 2} y={T + plotH - bh} width={barW} height={bh} rx={3} className="snd-harm-bar" />
        })}
        <line x1={L} x2={W - R} y1={T + plotH + 0.5} y2={T + plotH + 0.5} className="snd-harm-axis" />
        {[0, 1000, 2000, 3000, 4000].map(f => (
          <text key={f} x={Math.min(W - 26, Math.max(L + 10, x(f)))} y={H - 8} textAnchor="middle" className="snd-harm-tick">
            {f ? `${f / 1000}k Hz` : '0'}
          </text>
        ))}
        {[1, 2, 3].map(m => (
          <SvgPill key={m} x={x(m * f0)} y={T + plotH + 20} anchor="middle" text={`×${m}`} />
        ))}
        {formants.map((fc, i) => (
          <SvgPill key={fc} x={x(fc)} y={14 + (i % 2) * 22} anchor="middle" text={`F${i + 1} ${fc} Hz`} />
        ))}
      </TextScale.Provider>
    </svg>
  )
}
