import { useEffect, useMemo, useRef } from 'react'
import { HEAT_VARS, makeRamp } from './colors'
import { prepareCanvas, useCssVars } from './hooks'
import './figures.css'

export interface FeatureColumnsProps {
  /** `[frames][bands]`, low bands first. */
  frames: number[][]
  /** Same as the FrameStrip below it, so columns sit right above their cells. */
  cellWidth: number
  height?: number
  /** Outline this frame. */
  active?: number
  label: string
}

/** The kit's FrameStrip puts 2 px between cells and 3 px of padding at the left. */
const GAP = 2
const PAD = 3

/** Log-mel features drawn one column per frame, lined up with a FrameStrip of the same cell width. */
export function FeatureColumns({ frames, cellWidth, height = 84, active, label }: FeatureColumnsProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const vars = useCssVars([...HEAT_VARS, '--accent'] as const)
  const lut = useMemo(() => makeRamp(HEAT_VARS.map(v => vars[v] || '#000')), [vars])
  const width = PAD * 2 + frames.length * (cellWidth + GAP) - GAP

  useEffect(() => {
    const el = ref.current
    if (!el || frames.length === 0) return
    const ctx = prepareCanvas(el, width, height)
    let lo = Infinity
    let hi = -Infinity
    for (const f of frames) for (const v of f) {
      lo = Math.min(lo, v)
      hi = Math.max(hi, v)
    }
    const nb = frames[0].length
    const bh = height / nb
    frames.forEach((f, t) => {
      const x = PAD + t * (cellWidth + GAP)
      f.forEach((v, b) => {
        const i = Math.max(0, Math.min(255, Math.round(((v - lo) / (hi - lo || 1)) * 255))) * 3
        ctx.fillStyle = `rgb(${lut[i]},${lut[i + 1]},${lut[i + 2]})`
        ctx.fillRect(x, height - (b + 1) * bh, cellWidth, bh + 0.5)
      })
    })
    if (active !== undefined) {
      ctx.strokeStyle = vars['--accent']
      ctx.lineWidth = 2
      ctx.strokeRect(PAD + active * (cellWidth + GAP) - 1, 1, cellWidth + 2, height - 2)
    }
  }, [frames, cellWidth, height, active, width, lut, vars])

  return <canvas ref={ref} className="kit-features" style={{ width, height }} role="img" aria-label={label} />
}
