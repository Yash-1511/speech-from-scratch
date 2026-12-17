import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react'
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { useFitHeight } from './fit'
import { prepareCanvas, useCssVars, useElementSize } from './hooks'
import { Icon } from './Icon'

export interface WaveWindow {
  /** Start of the window in seconds. */
  start: number
  /** Length in seconds. */
  length: number
  /** Text drawn above the window, e.g. "25 ms". */
  label?: string
}

export interface WaveformProps {
  samples: Float32Array
  sampleRate: number
  /** Height in CSS pixels. Width follows the container. */
  height?: number
  /** Visible time range in seconds. Leave out to let the component manage zoom itself. */
  view?: [number, number]
  onViewChange?: (view: [number, number]) => void
  /** Show zoom buttons and allow ⌘/Ctrl + wheel zoom and drag-to-pan. */
  zoomable?: boolean
  /** A highlighted window, for framing and STFT lessons. */
  window?: WaveWindow
  /** Called with a new start time (seconds) while the learner drags the window. Arrow keys move it too. */
  onWindowChange?: (start: number) => void
  /** Draw extra windows behind the main one, e.g. the hop pattern. */
  ghosts?: WaveWindow[]
  /** A vertical line at this time, in seconds. */
  playhead?: number
  tone?: 'ink' | 'accent' | 'data'
  /** Show a time axis along the bottom. */
  axis?: boolean
  /** Accessible description of what the wave shows. */
  label: string
}

const AXIS_H = 18
const VARS = ['--ink', '--ink-soft', '--accent', '--accent-tint', '--accent-tint-strong', '--data-1', '--data-1-fill', '--data-2', '--rule-soft', '--bg-raised', '--stroke', '--font-mono'] as const

/**
 * A waveform drawn on canvas, the way audio editors draw one. Far out each
 * device pixel shows the peak range of its samples as a faint band, with the
 * RMS (the typical size) as a stronger band inside it, so pure tones don't
 * fill into a solid slab. With 4 samples or fewer per pixel it draws the line
 * through the samples, and from 5px apart each sample is a dot on a stem, so
 * learners see that sound is a list of numbers.
 */
export function Waveform({
  samples,
  sampleRate,
  height: fullHeight = 160,
  view: viewProp,
  onViewChange,
  zoomable = false,
  window: win,
  onWindowChange,
  ghosts,
  playhead,
  tone = 'ink',
  axis = true,
  label,
}: WaveformProps) {
  const height = useFitHeight(fullHeight)
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width } = useElementSize(wrapRef)
  const colors = useCssVars(VARS)
  const duration = samples.length / sampleRate
  const [ownView, setOwnView] = useState<[number, number]>([0, duration])
  const view = viewProp ?? ownView
  const setView = (v: [number, number]) => {
    const span = Math.min(duration, Math.max(v[1] - v[0], 8 / sampleRate))
    const start = Math.max(0, Math.min(duration - span, v[0]))
    const next: [number, number] = [start, start + span]
    if (!viewProp) setOwnView(next)
    onViewChange?.(next)
  }

  useEffect(() => {
    if (!viewProp) setOwnView([0, duration])
  }, [duration, viewProp])

  const plotH = height - (axis ? AXIS_H : 0)
  const span = Math.max(1e-9, view[1] - view[0])
  const xOf = (t: number) => ((t - view[0]) / span) * width
  const tOf = (x: number) => view[0] + (x / width) * span

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || width === 0) return
    const ctx = prepareCanvas(canvas, width, height)
    const mid = plotH / 2
    const amp = plotH / 2 - 6
    const lineColor = tone === 'accent' ? colors['--accent'] : tone === 'data' ? colors['--data-2'] : colors['--data-1']
    const ink = colors['--stroke'] || colors['--ink']
    const font = colors['--font-mono'] || 'monospace'
    const dpr = window.devicePixelRatio || 1

    const drawWindow = (w: WaveWindow, ghost: boolean) => {
      const x0 = xOf(w.start)
      const x1 = xOf(w.start + w.length)
      ctx.fillStyle = ghost ? colors['--accent-tint'] : colors['--data-1-fill'] || colors['--accent-tint-strong']
      ctx.fillRect(x0, 0, x1 - x0, plotH)
      ctx.strokeStyle = ink
      ctx.lineWidth = ghost ? 1 : 1.5
      ctx.setLineDash(ghost ? [3, 3] : [])
      ctx.beginPath()
      ctx.roundRect(x0 + 0.75, 0.75, x1 - x0 - 1.5, plotH - 1.5, 4)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ghosts?.forEach(g => drawWindow(g, true))
    if (win) drawWindow(win, false)

    const first = Math.max(0, Math.floor(view[0] * sampleRate))
    const last = Math.min(samples.length - 1, Math.ceil(view[1] * sampleRate))
    const pxPerSample = width / ((last - first + 1) || 1)
    ctx.strokeStyle = lineColor
    ctx.fillStyle = lineColor

    if (pxPerSample < 1 / 4) {
      // One column per device pixel: the peak range and the RMS of its samples.
      // Far out each column also takes in a CSS pixel either side, which keeps tones from shimmering.
      const pad = pxPerSample < 1 / 8 ? 1 : 0
      const cols = Math.round(width * dpr)
      const xs = new Float32Array(cols)
      const his = new Float32Array(cols)
      const los = new Float32Array(cols)
      const rmss = new Float32Array(cols)
      let n = 0
      for (let c = 0; c < cols; c++) {
        const a = Math.max(first, Math.floor(tOf(c / dpr - pad) * sampleRate))
        const b = Math.min(last, Math.max(a, Math.floor(tOf((c + 1) / dpr + pad) * sampleRate)))
        if (a > b) continue
        let lo = Infinity
        let hi = -Infinity
        let sq = 0
        for (let i = a; i <= b; i++) {
          const v = samples[i]
          if (v < lo) lo = v
          if (v > hi) hi = v
          sq += v * v
        }
        xs[n] = (c + 0.5) / dpr
        his[n] = hi
        los[n] = lo
        rmss[n] = Math.sqrt(sq / (b - a + 1))
        n++
      }
      const band = (top: (k: number) => number, bottom: (k: number) => number) => {
        ctx.beginPath()
        for (let k = 0; k < n; k++) ctx[k === 0 ? 'moveTo' : 'lineTo'](xs[k], mid - top(k) * amp)
        for (let k = n - 1; k >= 0; k--) ctx.lineTo(xs[k], mid - bottom(k) * amp)
        ctx.closePath()
        ctx.fill()
      }
      ctx.globalAlpha = 0.25
      band(k => his[k], k => los[k])
      ctx.globalAlpha = 0.6
      band(
        k => Math.min(his[k], rmss[k]),
        k => Math.max(los[k], -rmss[k]),
      )
      ctx.globalAlpha = 1
    } else {
      ctx.lineWidth = 1.5
      ctx.beginPath()
      for (let i = first; i <= last; i++) {
        const x = xOf(i / sampleRate)
        const y = mid - samples[i] * amp
        if (i === first) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      if (pxPerSample >= 5) {
        ctx.lineWidth = 1
        ctx.globalAlpha = 0.45
        ctx.beginPath()
        for (let i = first; i <= last; i++) {
          const x = xOf(i / sampleRate)
          ctx.moveTo(x, mid)
          ctx.lineTo(x, mid - samples[i] * amp)
        }
        ctx.stroke()
        ctx.globalAlpha = 1
        const r = Math.min(4, pxPerSample / 3)
        for (let i = first; i <= last; i++) {
          ctx.beginPath()
          ctx.arc(xOf(i / sampleRate), mid - samples[i] * amp, r, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    ctx.strokeStyle = lineColor
    ctx.globalAlpha = 0.6
    ctx.lineWidth = 1 / dpr
    ctx.beginPath()
    ctx.moveTo(0, Math.round(mid * dpr) / dpr + 0.5 / dpr)
    ctx.lineTo(width, Math.round(mid * dpr) / dpr + 0.5 / dpr)
    ctx.stroke()
    ctx.globalAlpha = 1

    if (win?.label) {
      ctx.font = `600 11px ${font}`
      ctx.textAlign = 'center'
      const tw = ctx.measureText(win.label).width + 14
      const cx = Math.max(tw / 2 + 2, Math.min(width - tw / 2 - 2, xOf(win.start + win.length / 2)))
      ctx.beginPath()
      ctx.roundRect(cx - tw / 2, 3, tw, 17, 8.5)
      ctx.fillStyle = colors['--bg-raised']
      ctx.fill()
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = colors['--ink']
      ctx.fillText(win.label, cx, 15.5)
    }

    if (playhead !== undefined) {
      const x = xOf(playhead)
      ctx.strokeStyle = ink
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, plotH)
      ctx.stroke()
    }

    if (axis) {
      ctx.fillStyle = colors['--ink-soft']
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(0, plotH + 0.5)
      ctx.lineTo(width, plotH + 0.5)
      ctx.stroke()
      ctx.font = `10px ${font}`
      ctx.textAlign = 'center'
      const step = niceStep(span / Math.max(2, width / 90))
      for (let t = Math.ceil(view[0] / step) * step; t <= view[1] + 1e-9; t += step) {
        const x = xOf(t)
        ctx.beginPath()
        ctx.moveTo(x + 0.5, plotH)
        ctx.lineTo(x + 0.5, plotH + 4)
        ctx.stroke()
        if (x > 14 && x < width - 14) ctx.fillText(formatTime(t, step), x, plotH + 14)
      }
    }
  })

  const dragging = useRef<null | { mode: 'window' | 'pan'; x: number; view: [number, number]; offset: number }>(null)

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    if (onWindowChange && win) {
      const t = tOf(x)
      const inside = t >= win.start && t <= win.start + win.length
      const offset = inside ? t - win.start : win.length / 2
      if (!inside) onWindowChange(clampStart(t - offset))
      dragging.current = { mode: 'window', x, view, offset }
    } else if (zoomable) {
      dragging.current = { mode: 'pan', x, view, offset: 0 }
    } else return
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const clampStart = (s: number) => Math.max(0, Math.min(duration - (win?.length ?? 0), s))

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = dragging.current
    if (!d) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    if (d.mode === 'window') onWindowChange?.(clampStart(tOf(x) - d.offset))
    else {
      const dt = ((x - d.x) / width) * (d.view[1] - d.view[0])
      setView([d.view[0] - dt, d.view[1] - dt])
    }
  }

  const onWheel = (e: WheelEvent<HTMLCanvasElement>) => {
    if (!zoomable || !(e.ctrlKey || e.metaKey)) return
    e.preventDefault()
    const rect = e.currentTarget.getBoundingClientRect()
    zoomAt(tOf(e.clientX - rect.left), e.deltaY > 0 ? 1.25 : 0.8)
  }

  const zoomAt = (t: number, factor: number) => {
    const a = t - (t - view[0]) * factor
    const b = t + (view[1] - t) * factor
    setView([a, b])
  }

  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!onWindowChange || !win) return
    const stepS = e.shiftKey ? win.length : win.length / 4
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      e.stopPropagation()
      onWindowChange(clampStart(win.start + (e.key === 'ArrowLeft' ? -stepS : stepS)))
    }
  }

  const interactiveWindow = Boolean(onWindowChange && win)

  return (
    <div className="kit-wave" ref={wrapRef} data-fit>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height, cursor: interactiveWindow ? 'ew-resize' : zoomable ? 'grab' : 'default', touchAction: interactiveWindow || zoomable ? 'none' : 'auto' }}
        role={interactiveWindow ? 'slider' : 'img'}
        aria-label={label}
        tabIndex={interactiveWindow ? 0 : undefined}
        aria-valuemin={interactiveWindow ? 0 : undefined}
        aria-valuemax={interactiveWindow ? Math.round(duration * 1000) : undefined}
        aria-valuenow={interactiveWindow && win ? Math.round(win.start * 1000) : undefined}
        aria-valuetext={interactiveWindow && win ? `Window starts at ${Math.round(win.start * 1000)} ms` : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (dragging.current = null)}
        onPointerCancel={() => (dragging.current = null)}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
      />
      {zoomable && (
        <div className="kit-wave-zoom">
          <button type="button" onClick={() => zoomAt((view[0] + view[1]) / 2, 0.5)} aria-label="Zoom in">
            <Icon icon={ZoomIn} />
          </button>
          <button type="button" onClick={() => zoomAt((view[0] + view[1]) / 2, 2)} aria-label="Zoom out">
            <Icon icon={ZoomOut} />
          </button>
          <button type="button" onClick={() => setView([0, duration])} aria-label="Show the whole sound">
            <Icon icon={Maximize2} />
          </button>
        </div>
      )}
    </div>
  )
}

function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw))
  const n = raw / p
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p
}

function formatTime(t: number, step: number) {
  if (step >= 1) return `${t.toFixed(0)} s`
  if (step >= 0.1) return `${t.toFixed(1)} s`
  return `${(t * 1000).toFixed(step >= 0.001 ? 0 : 1)} ms`
}
