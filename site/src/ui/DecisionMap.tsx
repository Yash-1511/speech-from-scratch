import { useEffect, useRef } from 'react'
import { parseColor } from './colors'
import { prepareCanvas, useCssVars, useElementSize } from './hooks'
import './figures.css'

export interface DecisionMapProps {
  /** The model's answer at a point, 0 to 1. Leave out to draw the points alone. */
  fn?: (x: number, y: number) => number
  X: number[][]
  Y: number[]
  /** Half-width of the square shown, in data units. */
  extent?: number
  /** Index of one point to ring, e.g. the one being explained. */
  focus?: number
  /** Draw the 0.5 contour as a line. */
  boundary?: boolean
  /** Bumps when the function changes but its identity does not (training mutates the net). */
  version?: number
  size?: number
  label: string
}

const VARS = ['--accent', '--data-2', '--bg', '--ink'] as const
const GRID = 72

/**
 * A square map of a two-input classifier. Each pixel is coloured by the
 * model's answer there: stronger orange for "inside" (class 1), stronger teal
 * for "outside" (class 0). The dots are the training points.
 */
export function DecisionMap({ fn, X, Y, extent = 1.15, focus, boundary = true, version = 0, size = 300, label }: DecisionMapProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const { width } = useElementSize(wrap)
  const vars = useCssVars(VARS)
  const side = Math.min(size, width || size)

  useEffect(() => {
    const el = canvas.current
    if (!el || side <= 0) return
    const ctx = prepareCanvas(el, side, side)
    const one = parseColor(vars['--accent'] || '#b4441a')
    const zero = parseColor(vars['--data-2'] || '#2a6b67')
    const bg = parseColor(vars['--bg'] || '#f5f0e6')
    const toPx = (v: number) => ((v + extent) / (2 * extent)) * side
    if (fn) {
      const cell = side / GRID
      const vals: number[][] = []
      for (let gy = 0; gy < GRID; gy++) {
        const row: number[] = []
        for (let gx = 0; gx < GRID; gx++) {
          const x = -extent + ((gx + 0.5) / GRID) * 2 * extent
          const y = extent - ((gy + 0.5) / GRID) * 2 * extent
          const p = fn(x, y)
          row.push(p)
          const t = Math.min(1, Math.abs(p - 0.5) * 2) * 0.6
          const c = p >= 0.5 ? one : zero
          ctx.fillStyle = `rgb(${bg.map((b, k) => Math.round(b + (c[k] - b) * t)).join(',')})`
          ctx.fillRect(gx * cell, gy * cell, cell + 0.6, cell + 0.6)
        }
        vals.push(row)
      }
      if (boundary) {
        ctx.fillStyle = vars['--ink'] || '#000'
        for (let gy = 0; gy < GRID - 1; gy++)
          for (let gx = 0; gx < GRID - 1; gx++) {
            const a = vals[gy][gx] >= 0.5
            if (a !== vals[gy][gx + 1] >= 0.5 || a !== vals[gy + 1][gx] >= 0.5) ctx.fillRect((gx + 0.75) * cell, (gy + 0.75) * cell, 1.6, 1.6)
          }
      }
    } else {
      ctx.fillStyle = vars['--bg'] || '#fff'
      ctx.fillRect(0, 0, side, side)
    }
    X.forEach((pt, i) => {
      ctx.beginPath()
      ctx.arc(toPx(pt[0]), side - toPx(pt[1]), i === focus ? 6 : 3.6, 0, 2 * Math.PI)
      ctx.fillStyle = Y[i] > 0.5 ? vars['--accent'] : vars['--data-2']
      ctx.fill()
      ctx.lineWidth = i === focus ? 2.5 : 1
      ctx.strokeStyle = i === focus ? vars['--ink'] : vars['--bg']
      ctx.stroke()
    })
  }, [fn, X, Y, extent, focus, boundary, version, side, vars])

  return (
    <div ref={wrap} className="kit-decision-map">
      <canvas ref={canvas} style={{ width: side, height: side }} role="img" aria-label={label} />
    </div>
  )
}
