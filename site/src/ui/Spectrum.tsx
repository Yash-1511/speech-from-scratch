import { useRef, useState } from 'react'
import { binFrequency } from './audio/dsp'
import { useFitHeight } from './fit'
import { useElementSize } from './hooks'
import { monoWidth } from './IsoParts'
import { SvgPill } from './Pill'
import { MIN_TEXT_PX } from './textScale'

export interface SpectrumProps {
  /** One value per FFT bin, 0 Hz to Nyquist, e.g. from `spectrum(frame)`. */
  values: ArrayLike<number>
  sampleRate: number
  nFft: number
  /** Highest frequency to show in Hz. */
  fMax?: number
  /** 'linear' bars, or 'db' (20·log10, floored at -floorDb). */
  scale?: 'linear' | 'db'
  floorDb?: number
  /** Label the n tallest peaks with their frequency. */
  peaks?: number
  height?: number
  /** Accessible description. */
  label: string
}

const PAD_L = 8
const PAD_B = 20
const PAD_T = 18

const tickLabel = (f: number) => `${f >= 1000 ? `${f / 1000}k` : f} Hz`

/** A bar chart of energy per frequency: the spectrum of one window. Hover a bar to read its frequency. */
export function Spectrum({ values, sampleRate, nFft, fMax = sampleRate / 2, scale = 'linear', floorDb = 60, peaks = 0, height: fullHeight = 180, label }: SpectrumProps) {
  const height = useFitHeight(fullHeight)
  const ref = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(ref)
  const [hover, setHover] = useState<number | null>(null)
  const nBins = Math.min(values.length, Math.floor((fMax / sampleRate) * nFft) + 1)
  let max = 0
  for (let k = 0; k < nBins; k++) max = Math.max(max, values[k])
  const norm = (v: number) => {
    if (max === 0) return 0
    if (scale === 'linear') return v / max
    const db = 20 * Math.log10(Math.max(v / max, 1e-12))
    return Math.max(0, 1 + db / floorDb)
  }
  const plotW = Math.max(1, width - PAD_L * 2)
  const plotH = height - PAD_B - PAD_T
  const barW = plotW / nBins

  const peakBins: number[] = []
  if (peaks > 0) {
    const local = []
    for (let k = 1; k < nBins - 1; k++) if (values[k] >= values[k - 1] && values[k] >= values[k + 1] && values[k] > max * 0.15) local.push(k)
    local.sort((a, b) => values[b] - values[a])
    // A pill such as "1000 Hz" is about 60 px wide, so skip peaks too close to a taller one.
    for (const k of local) if (peakBins.length < peaks && peakBins.every(p => Math.abs(p - k) * barW > 66 && Math.abs(p - k) > 3)) peakBins.push(k)
  }

  // Keep axis labels the widest label's width plus a gap apart.
  const ticksEvery = (step: number) => Array.from({ length: Math.floor(fMax / step) + 1 }, (_, i) => i * step)
  const roomFor = (step: number) => Math.max(...ticksEvery(step).map(f => monoWidth(tickLabel(f), MIN_TEXT_PX))) + 12
  const tickStep = [250, 500, 1000, 2000, 4000].find(step => (step / fMax) * plotW >= roomFor(step)) ?? 4000
  const ticks = ticksEvery(tickStep)

  return (
    <div className="kit-spectrum" ref={ref} data-fit>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} onPointerLeave={() => setHover(null)}>
          {Array.from({ length: nBins }, (_, k) => {
            const h = norm(values[k]) * plotH
            const isPeak = peakBins.includes(k)
            return (
              <rect
                key={k}
                x={PAD_L + k * barW}
                y={PAD_T + plotH - h}
                width={Math.max(1, barW - (barW > 3 ? 1 : 0))}
                height={h}
                className={`kit-spectrum-bar${isPeak || hover === k ? ' is-on' : ''}${barW > 3 ? ' is-wide' : ''}`}
                onPointerEnter={() => setHover(k)}
              />
            )
          })}
          <line x1={PAD_L} x2={width - PAD_L} y1={PAD_T + plotH + 0.5} y2={PAD_T + plotH + 0.5} className="kit-axis" />
          {peakBins.map(k => (
            <SvgPill key={k} x={PAD_L + (k + 0.5) * barW} y={PAD_T + plotH - norm(values[k]) * plotH - 12} anchor="middle" text={`${Math.round(binFrequency(k, sampleRate, nFft))} Hz`} />
          ))}
          {ticks.map(f => {
            const half = monoWidth(tickLabel(f), MIN_TEXT_PX) / 2
            return (
              <text key={f} x={Math.min(width - half - 2, Math.max(PAD_L + half - 6, PAD_L + (f / fMax) * plotW))} y={height - 5} textAnchor="middle" className="kit-svg-label">
                {tickLabel(f)}
              </text>
            )
          })}
          {hover !== null && (
            <text x={Math.min(width - 90, Math.max(PAD_L + 40, PAD_L + hover * barW))} y={12} textAnchor="middle" className="kit-svg-label kit-svg-accent">
              {Math.round(binFrequency(hover, sampleRate, nFft))} Hz · bin {hover}
            </text>
          )}
        </svg>
      )}
    </div>
  )
}
