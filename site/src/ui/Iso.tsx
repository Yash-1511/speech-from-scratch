import { createContext, useContext, useId, type ReactNode } from 'react'

/**
 * Simple isometric scenes in SVG for pipelines such as
 * audio → features → encoder → decoder.
 *
 * Coordinates are in grid units: x runs down-right, y runs down-left, z runs up.
 * Place blocks on the grid with IsoBlock, join them with IsoArrow, and add
 * floating text with IsoLabel. Everything sits inside one IsoStage.
 */
type Point3 = [number, number, number?]

interface IsoContextValue {
  project: (p: Point3) => [number, number]
  markerId: string
}

const IsoContext = createContext<IsoContextValue | null>(null)

function useIso() {
  const ctx = useContext(IsoContext)
  if (!ctx) throw new Error('Iso components must be inside <IsoStage>')
  return ctx
}

const COS30 = Math.cos(Math.PI / 6)

export interface IsoStageProps {
  /** viewBox width and height. The SVG scales to its container width. */
  width?: number
  height?: number
  /** Pixels per grid unit. */
  unit?: number
  /** Screen position of grid point (0, 0, 0). Defaults to the top centre. */
  origin?: [number, number]
  /** Draw a dotted floor grid of this many units. */
  grid?: number
  /** Accessible description of the whole scene. */
  label: string
  children: ReactNode
}

export function IsoStage({ width = 640, height = 360, unit = 26, origin, grid = 0, label, children }: IsoStageProps) {
  const markerId = useId().replace(/:/g, '')
  const [ox, oy] = origin ?? [width / 2, height * 0.18]
  const project = ([x, y, z = 0]: Point3): [number, number] => [ox + (x - y) * unit * COS30, oy + (x + y) * unit * 0.5 - z * unit]
  const lines = []
  for (let i = 0; i <= grid; i++) {
    const [a, b] = [project([i, 0]), project([i, grid])]
    const [c, d] = [project([0, i]), project([grid, i])]
    lines.push(<line key={`x${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />, <line key={`y${i}`} x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} />)
  }
  return (
    <IsoContext.Provider value={{ project, markerId }}>
      <svg className="kit-iso" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <defs>
          <marker id={`${markerId}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="kit-iso-head" />
          </marker>
          <marker id={`${markerId}-arrow-on`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="kit-iso-head is-on" />
          </marker>
        </defs>
        {grid > 0 && <g className="kit-iso-grid">{lines}</g>}
        {children}
      </svg>
    </IsoContext.Provider>
  )
}

export interface IsoBlockProps {
  x: number
  y: number
  z?: number
  /** Size along x, y and z in grid units. */
  w?: number
  d?: number
  h?: number
  label?: string
  /** Second line of text, under the block. */
  sublabel?: string
  /** Accent outline and a small lift: "this is the station working now". */
  active?: boolean
  /** Faded: "not reached yet". */
  dim?: boolean
  tone?: 'paper' | 'accent' | 'data'
}

/** A box on the grid. The label sits on the top face, the sublabel under the front corner. */
export function IsoBlock({ x, y, z = 0, w = 2, d = 2, h = 1, label, sublabel, active = false, dim = false, tone = 'paper' }: IsoBlockProps) {
  const { project } = useIso()
  const top = [project([x, y, z + h]), project([x + w, y, z + h]), project([x + w, y + d, z + h]), project([x, y + d, z + h])]
  const right = [project([x + w, y, z + h]), project([x + w, y + d, z + h]), project([x + w, y + d, z]), project([x + w, y, z])]
  const left = [project([x, y + d, z + h]), project([x + w, y + d, z + h]), project([x + w, y + d, z]), project([x, y + d, z])]
  const pts = (p: [number, number][]) => p.map(q => q.join(',')).join(' ')
  const [cx, cy] = project([x + w / 2, y + d / 2, z + h])
  const [, by] = project([x + w, y + d, z])
  return (
    <g className={`kit-iso-block tone-${tone}${active ? ' is-active' : ''}${dim ? ' is-dim' : ''}`}>
      <polygon className="face-left" points={pts(left)} />
      <polygon className="face-right" points={pts(right)} />
      <polygon className="face-top" points={pts(top)} />
      {label && (
        <text x={cx} y={cy + 4} textAnchor="middle" className="kit-iso-label">
          {label}
        </text>
      )}
      {sublabel && (
        <text x={cx} y={by + 16} textAnchor="middle" className="kit-iso-sublabel">
          {sublabel}
        </text>
      )}
    </g>
  )
}

export interface IsoArrowProps {
  from: Point3
  to: Point3
  /** Accent colour and moving dashes: "data is flowing here now". */
  active?: boolean
  dashed?: boolean
  /** Text at the middle of the arrow. */
  label?: string
}

/** A straight arrow between two grid points. */
export function IsoArrow({ from, to, active = false, dashed = false, label }: IsoArrowProps) {
  const { project, markerId } = useIso()
  const [x1, y1] = project(from)
  const [x2, y2] = project(to)
  return (
    <g className={`kit-iso-arrow${active ? ' is-active' : ''}${dashed ? ' is-dashed' : ''}`}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} markerEnd={`url(#${markerId}-arrow${active ? '-on' : ''})`} />
      {label && (
        <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8} textAnchor="middle" className="kit-iso-sublabel">
          {label}
        </text>
      )}
    </g>
  )
}

/** Text at a grid point, for captions beside blocks. */
export function IsoLabel({ at, children, tone = 'soft' }: { at: Point3; children: ReactNode; tone?: 'soft' | 'accent' }) {
  const { project } = useIso()
  const [x, y] = project(at)
  return (
    <text x={x} y={y} textAnchor="middle" className={tone === 'accent' ? 'kit-iso-label kit-svg-accent' : 'kit-iso-sublabel'}>
      {children}
    </text>
  )
}
