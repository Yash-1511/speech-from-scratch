import { useRef } from 'react'
import { monoWidth } from './IsoParts'
import { readable, useTextScale } from './textScale'

export interface SvgPillProps {
  x: number
  y: number
  text: string
  /** Which end of the pill sits on x. */
  anchor?: 'start' | 'middle' | 'end'
  /** Font size in the SVG's units. It grows when the SVG is drawn small, so the text never renders under 11 px. */
  size?: number
  /** Text colour, e.g. a series colour. The border stays ink. */
  color?: string
}

/** A small bordered label pill inside an SVG chart, centred on y. */
export function SvgPill({ x, y, text, anchor = 'start', size = 11, color }: SvgPillProps) {
  const ref = useRef<SVGGElement>(null)
  const fs = readable(size, useTextScale(ref))
  const w = monoWidth(text, fs) + fs
  const h = fs + 7
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2
  return (
    <g ref={ref} className="kit-svg-pill">
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} />
      <text x={left + w / 2} y={y + fs * 0.36} textAnchor="middle" style={{ fontSize: fs, fill: color }}>
        {text}
      </text>
    </g>
  )
}
