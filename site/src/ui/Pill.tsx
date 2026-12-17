import { monoWidth } from './IsoParts'

export interface SvgPillProps {
  x: number
  y: number
  text: string
  /** Which end of the pill sits on x. */
  anchor?: 'start' | 'middle' | 'end'
  size?: number
  /** Text colour, e.g. a series colour. The border stays ink. */
  color?: string
}

/** A small bordered label pill inside an SVG chart, centred on y. */
export function SvgPill({ x, y, text, anchor = 'start', size = 10, color }: SvgPillProps) {
  const w = monoWidth(text, size) + 10
  const h = size + 7
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2
  return (
    <g className="kit-svg-pill">
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} />
      <text x={left + w / 2} y={y + size * 0.36} textAnchor="middle" style={{ fontSize: size, fill: color }}>
        {text}
      </text>
    </g>
  )
}
