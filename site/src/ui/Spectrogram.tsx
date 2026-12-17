import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { binFrequency, hzToMel, melToHz, range as specRange, type SpectrogramData } from './audio/dsp'
import { HEAT_VARS, makeRamp } from './colors'
import { useFitHeight } from './fit'
import { prepareCanvas, useCssVars, useElementSize } from './hooks'

export interface SpectrogramProps {
  /** Values in display units, e.g. from `toDb(stft(...))` or `logMel(...)`. data[t][row]. */
  spec: SpectrogramData
  /**
   * What the rows are. 'bins': FFT bins from 0 Hz to Nyquist (the default).
   * 'mel': mel bands spaced evenly in mel between melRange[0] and melRange[1] Hz.
   */
  rows?: 'bins' | 'mel'
  /** Frequency range of the mel bands, in Hz. Needed when rows is 'mel'. Defaults to 0 to Nyquist. */
  melRange?: [number, number]
  /** How to space the frequency axis for FFT bins: 'linear' Hz or 'mel' (stretches the low end). */
  axis?: 'linear' | 'mel'
  /** Highest frequency to show, in Hz (FFT bins only). */
  fMax?: number
  /** Value range mapped to the colour ramp. Defaults to the data's own range. */
  range?: [number, number]
  /** Show only the first n frames, for "build it column by column" animations. */
  reveal?: number
  /** Outline this frame. */
  highlightFrame?: number
  height?: number
  /** Unit for the hover readout, e.g. 'dB'. */
  valueUnit?: string
  /** Accessible description. */
  label: string
  /** Called with the frame under the pointer (or null), for linking to other figures. */
  onHoverFrame?: (frame: number | null) => void
}

const GUTTER_L = 46
const GUTTER_B = 18
const VARS = [...HEAT_VARS, '--ink-soft', '--rule-soft', '--accent', '--bg', '--stroke', '--font-mono'] as const

interface Hover {
  x: number
  y: number
  frame: number
  freq: number
  value: number
}

/** A time × frequency heatmap on canvas with labelled axes and a hover readout. */
export function Spectrogram({
  spec,
  rows = 'bins',
  melRange,
  axis = 'linear',
  fMax,
  range,
  reveal,
  highlightFrame,
  height: fullHeight = 240,
  valueUnit = '',
  label,
  onHoverFrame,
}: SpectrogramProps) {
  const height = useFitHeight(fullHeight)
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width } = useElementSize(wrapRef)
  const colors = useCssVars(VARS)
  const lut = useMemo(() => makeRamp(HEAT_VARS.map(v => colors[v] || '#000')), [colors])
  const [hover, setHover] = useState<Hover | null>(null)

  const nyquist = spec.sampleRate / 2
  const [melLo, melHi] = melRange ?? [0, nyquist]
  const top = rows === 'mel' ? melHi : Math.min(fMax ?? nyquist, nyquist)
  const bottom = rows === 'mel' ? melLo : 0
  const useMelAxis = rows === 'mel' || axis === 'mel'
  const plotW = Math.max(1, width - GUTTER_L)
  const plotH = height - GUTTER_B
  const [lo, hi] = range ?? specRange(spec)
  const shown = Math.min(spec.nFrames, reveal ?? spec.nFrames)

  /** Frequency in Hz at pixel row y (0 = top). */
  const freqAtY = (y: number) => {
    const f = 1 - y / plotH
    if (!useMelAxis) return bottom + f * (top - bottom)
    return melToHz(hzToMel(bottom) + f * (hzToMel(top) - hzToMel(bottom)))
  }
  const yOfFreq = (hz: number) => {
    const f = useMelAxis ? (hzToMel(hz) - hzToMel(bottom)) / (hzToMel(top) - hzToMel(bottom)) : (hz - bottom) / (top - bottom)
    return (1 - f) * plotH
  }
  /** Data row for a frequency. */
  const rowOf = (hz: number) => {
    if (rows === 'mel') {
      const m = (hzToMel(hz) - hzToMel(melLo)) / (hzToMel(melHi) - hzToMel(melLo))
      return Math.max(0, Math.min(spec.nBins - 1, Math.round(m * (spec.nBins + 1) - 1)))
    }
    return Math.max(0, Math.min(spec.nBins - 1, Math.round((hz / spec.sampleRate) * spec.nFft)))
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || width === 0) return
    const ctx = prepareCanvas(canvas, width, height)
    const w = Math.max(1, Math.floor(plotW))
    const h = Math.max(1, Math.floor(plotH))
    const img = new ImageData(w, h)
    const rowForY = Array.from({ length: h }, (_, y) => rowOf(freqAtY(y + 0.5)))
    const scale = hi > lo ? 255 / (hi - lo) : 0
    const bg = lut.slice(0, 3)
    for (let x = 0; x < w; x++) {
      const t = Math.floor((x / w) * spec.nFrames)
      const col = t < shown ? spec.data[t] : null
      for (let y = 0; y < h; y++) {
        const o = (y * w + x) * 4
        if (col) {
          const i = Math.max(0, Math.min(255, Math.round((col[rowForY[y]] - lo) * scale))) * 3
          img.data[o] = lut[i]
          img.data[o + 1] = lut[i + 1]
          img.data[o + 2] = lut[i + 2]
        } else {
          img.data[o] = bg[0]
          img.data[o + 1] = bg[1]
          img.data[o + 2] = bg[2]
        }
        img.data[o + 3] = 255
      }
    }
    const off = document.createElement('canvas')
    off.width = w
    off.height = h
    off.getContext('2d')!.putImageData(img, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(off, GUTTER_L, 0, plotW, plotH)

    const ink = colors['--stroke'] || colors['--ink-soft']
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(GUTTER_L + 0.75, 0.75, plotW - 1.5, plotH - 1.5, 4)
    ctx.stroke()

    const frameW = plotW / spec.nFrames
    if (highlightFrame !== undefined && highlightFrame >= 0 && highlightFrame < spec.nFrames) {
      ctx.strokeStyle = ink
      ctx.lineWidth = 2
      ctx.strokeRect(GUTTER_L + highlightFrame * frameW, 1, Math.max(2, frameW), plotH - 2)
      ctx.strokeStyle = colors['--bg']
      ctx.lineWidth = 1
      ctx.strokeRect(GUTTER_L + highlightFrame * frameW + 2, 3, Math.max(0, frameW - 4), plotH - 6)
    }
    ctx.lineWidth = 1

    ctx.fillStyle = colors['--ink-soft']
    ctx.font = `10px ${colors['--font-mono'] || 'monospace'}`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    for (const hz of freqTicks(bottom, top, useMelAxis)) {
      const y = yOfFreq(hz)
      if (y < 6 || y > plotH - 4) continue
      ctx.fillText(hz >= 1000 ? `${+(hz / 1000).toFixed(1)}k` : `${hz}`, GUTTER_L - 6, y)
      ctx.fillRect(GUTTER_L - 4, Math.round(y), 3, 1)
    }
    ctx.save()
    ctx.translate(10, plotH / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.textAlign = 'center'
    ctx.fillText(useMelAxis ? 'Hz (mel spaced)' : 'Hz', 0, 0)
    ctx.restore()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    const secs = (spec.nFrames * spec.hop) / spec.sampleRate
    const step = secs > 4 ? 1 : secs > 1.5 ? 0.5 : secs > 0.6 ? 0.2 : 0.1
    for (let t = 0; t <= secs + 1e-9; t += step) {
      const x = GUTTER_L + (t / secs) * plotW
      if (x > width - 12) continue
      ctx.fillText(`${+t.toFixed(1)} s`, Math.max(GUTTER_L + 12, x), height - 4)
    }
  })

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left - GUTTER_L
    const y = e.clientY - rect.top
    if (x < 0 || x >= plotW || y < 0 || y >= plotH) {
      leave()
      return
    }
    const frame = Math.min(spec.nFrames - 1, Math.floor((x / plotW) * spec.nFrames))
    const freq = freqAtY(y)
    const value = frame < shown ? spec.data[frame][rowOf(freq)] : NaN
    setHover({ x: x + GUTTER_L, y, frame, freq, value })
    onHoverFrame?.(frame)
  }
  const leave = () => {
    setHover(null)
    onHoverFrame?.(null)
  }

  const shownFreq = (hz: number) => (rows === 'mel' ? hz : binFrequency(rowOf(hz), spec.sampleRate, spec.nFft))

  return (
    <div className="kit-spec" ref={wrapRef} data-fit>
      <canvas ref={canvasRef} style={{ width: '100%', height }} role="img" aria-label={label} onPointerMove={onMove} onPointerLeave={leave} />
      {hover && (
        <div className="kit-tooltip" style={{ left: Math.min(hover.x + 12, width - 170), top: Math.max(0, hover.y - 40) }} aria-hidden="true">
          {(((hover.frame + 0.5) * spec.hop) / spec.sampleRate).toFixed(2)} s · {Math.round(shownFreq(hover.freq))} Hz
          {Number.isFinite(hover.value) && ` · ${hover.value.toFixed(1)}${valueUnit ? ` ${valueUnit}` : ''}`}
        </div>
      )}
    </div>
  )
}

function freqTicks(lo: number, hi: number, mel: boolean) {
  const candidates = mel ? [100, 250, 500, 1000, 2000, 4000, 8000, 16000] : []
  if (mel) return candidates.filter(f => f > lo && f < hi)
  const span = hi - lo
  const step = span > 6000 ? 2000 : span > 3000 ? 1000 : span > 1200 ? 500 : 200
  const out: number[] = []
  for (let f = Math.ceil(lo / step) * step; f < hi; f += step) if (f > 0) out.push(f)
  return out
}
