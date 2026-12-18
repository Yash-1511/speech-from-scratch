import { useEffect, useMemo, useRef } from 'react'
import { prepareCanvas, useCssVars, useElementSize } from '../../../ui'
import { HEAT_VARS, makeRamp } from '../../../ui/colors'
import { FRAME_S, VOCAB } from './align'

const VARS = [...HEAT_VARS, '--ink-soft', '--accent', '--bg'] as const
const GUTTER = 22
const ROW = 6
const FONT = 11

/**
 * Frames across, symbols down (blank on top). Colour is the probability the toy
 * model gives each symbol in each frame. With `path`, the aligned symbol of every
 * frame is outlined.
 */
export function EmissionMap({ logProbs, from, to, path, label }: { logProbs: number[][]; from: number; to: number; path?: number[]; label: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const { width } = useElementSize(wrap)
  const colors = useCssVars(VARS)
  const lut = useMemo(() => makeRamp(HEAT_VARS.map(v => colors[v] || '#000')), [colors])
  const height = VOCAB.length * ROW + FONT + 10

  useEffect(() => {
    if (!canvas.current || width === 0) return
    const ctx = prepareCanvas(canvas.current, width, height)
    const n = Math.max(1, to - from)
    const cw = (width - GUTTER) / n
    for (let t = from; t < to; t++) {
      const col = logProbs[t]
      if (!col) continue
      for (let v = 0; v < VOCAB.length; v++) {
        const i = Math.round(Math.min(1, Math.exp(col[v])) * 255) * 3
        ctx.fillStyle = `rgb(${lut[i]},${lut[i + 1]},${lut[i + 2]})`
        ctx.fillRect(GUTTER + (t - from) * cw, v * ROW, Math.ceil(cw), ROW)
      }
    }
    if (path) {
      ctx.strokeStyle = colors['--accent']
      ctx.lineWidth = 1.5
      for (let t = from; t < to; t++) {
        const v = path[t]
        if (v === undefined) continue
        ctx.strokeRect(GUTTER + (t - from) * cw + 0.75, v * ROW + 0.75, Math.max(1, cw - 1.5), ROW - 1.5)
      }
    }
    ctx.fillStyle = colors['--ink-soft']
    ctx.font = `${FONT}px "Google Sans Code", monospace`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    // Rows are closer than the text is tall, so every other symbol is named.
    VOCAB.forEach((s, v) => v % 2 === 0 && ctx.fillText(s, GUTTER - 5, v * ROW + ROW / 2 + 0.5))
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `${FONT}px "Google Sans Code", monospace`
    const step = Math.max(1, Math.round(0.5 / FRAME_S))
    for (let t = Math.ceil(from / step) * step; t < to; t += step) ctx.fillText(`${(t * FRAME_S).toFixed(1)} s`, GUTTER + (t - from) * cw, height - 4)
  }, [width, height, logProbs, from, to, path, colors, lut])

  return (
    <div ref={wrap} className="fa-emap">
      <canvas ref={canvas} style={{ width: '100%', height }} role="img" aria-label={label} />
    </div>
  )
}
