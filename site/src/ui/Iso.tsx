import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { fitStep, frameView, frameViewIn, measureScene, type ViewBox } from './isoFit'
import { useStageBox } from './stageBox'
import { readable, TextScale, textScaleStyle, useSvgScale } from './textScale'

/**
 * Isometric scenes in SVG: blocks, cylinders, people, wires and packets on a
 * paper canvas with an iso grid (see docs/KIT.md for every part).
 *
 * Coordinates are in grid units: x runs down-right, y runs down-left, z runs up.
 * Moving +x and -y by the same amount moves straight right on screen. SVG has no
 * depth buffer, so draw far things first: a smaller x + y is further back.
 */
export type Point3 = [number, number, number?]
export type P2 = [number, number]

/** The DESIGN.md tones. Each has a fill (top), a shade (sides) and an ink (text and strokes on the fill). */
export type IsoTone = 'green' | 'blue' | 'violet' | 'orange' | 'amber' | 'red' | 'teal' | 'pink' | 'sand'
/** The first kit's names, still accepted: paper is sand, accent is blue, data is pink. */
export type LegacyTone = 'paper' | 'accent' | 'data'

const LEGACY: Record<LegacyTone, IsoTone> = { paper: 'sand', accent: 'blue', data: 'pink' }

/** Class names that set --t-fill, --t-shade, --t-ink and --t-dot for a tone. */
export function toneClass(tone: IsoTone | LegacyTone) {
  return `kit-tone kit-t-${tone in LEGACY ? LEGACY[tone as LegacyTone] : tone}`
}

interface IsoContextValue {
  project: (p: Point3) => P2
  unit: number
  markerId: string
  /** CSS px per user unit: labels pass it to `readable` so they never render under 11 px. */
  textScale: number
}

const IsoContext = createContext<IsoContextValue | null>(null)

export function useIso() {
  const ctx = useContext(IsoContext)
  if (!ctx) throw new Error('Iso components must be inside <IsoStage>')
  return ctx
}

export const COS30 = Math.cos(Math.PI / 6)

export const pts = (p: P2[]) => p.map(q => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ')

/** A closed path through the points with each corner rounded by up to `r` px. */
export function roundedPath(p: P2[], r: number) {
  const n = p.length
  let d = ''
  for (let i = 0; i < n; i++) {
    const [px, py] = p[(i + n - 1) % n]
    const [vx, vy] = p[i]
    const [nx, ny] = p[(i + 1) % n]
    const la = Math.hypot(px - vx, py - vy) || 1
    const lb = Math.hypot(nx - vx, ny - vy) || 1
    const k = Math.min(r, la / 2.2, lb / 2.2)
    const a: P2 = [vx + ((px - vx) * k) / la, vy + ((py - vy) * k) / la]
    const b: P2 = [vx + ((nx - vx) * k) / lb, vy + ((ny - vy) * k) / lb]
    d += `${i ? 'L' : 'M'}${a[0].toFixed(1)},${a[1].toFixed(1)} Q${vx.toFixed(1)},${vy.toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)} `
  }
  return d + 'Z'
}

/** Convex hull of screen points, for flat cast shadows. */
export function hull(points: P2[]) {
  const s = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cr = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: P2[] = []
  const up: P2[] = []
  for (const q of s) {
    while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop()
    lo.push(q)
  }
  for (const q of s.reverse()) {
    while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop()
    up.push(q)
  }
  return lo.slice(0, -1).concat(up.slice(0, -1))
}

/** Where a box's flat shadow falls: its footprint dragged a little down-right, as by a light behind the viewer's left shoulder. */
export function shadowOf(project: (p: Point3) => P2, x: number, y: number, w: number, d: number, h: number) {
  const s = Math.min(h, 2.5)
  const foot: Point3[] = [[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]]
  return hull(foot.flatMap(([a, b]) => [project([a, b, 0]), project([a + 0.45 * s, b - 0.2 * s, 0])]))
}

/** Screen points of a circle lying in a grid plane: 'z' is a floor circle, 'x' faces down-right, 'y' faces down-left. */
export function isoCircle(project: (p: Point3) => P2, c: Point3, r: number, plane: 'x' | 'y' | 'z' = 'z', n = 28) {
  const [cx, cy, cz = 0] = c
  const out: P2[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const u = Math.cos(a) * r
    const v = Math.sin(a) * r
    out.push(project(plane === 'z' ? [cx + u, cy + v, cz] : plane === 'x' ? [cx, cy + u, cz + v] : [cx + u, cy, cz + v]))
  }
  return out
}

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
  /** Draw the faded isometric paper grid behind the scene. On by default. */
  canvas?: boolean
  /** Camera zoom about the middle of the view: 1.5 is closer, 0.8 further away. */
  zoom?: number
  /**
   * Frame the scene: the view zooms to the content's bounds plus `pad` px, keeping
   * the stage's shape. It frames shapes, and text by its font size; put an
   * `IsoBounds` in the scene to frame a fixed region instead.
   *
   * When the stage is the only thing in a lesson's figure slot, it also takes
   * the slot's height: the SVG fills the slot and the content is framed into
   * the band the readouts and legend leave clear (see `useStageBox`), so a
   * diagonal machine grows until it touches either axis. `width` and `height`
   * then only set the first frame and the scale of the units.
   */
  fit?: boolean
  pad?: number
  /** Accessible description of the whole scene. */
  label: string
  children: ReactNode
}

/** The most a filled stage magnifies a scene: CSS px per user unit, so a small scene is not blown up past a readable size. */
const MAX_PX_PER_UNIT = 2

export function IsoStage({ width = 640, height = 360, unit = 26, origin, grid = 0, canvas = true, zoom = 1, fit = false, pad = 16, label, children }: IsoStageProps) {
  const id = useId().replace(/:/g, '')
  const [ox, oy] = origin ?? [width / 2, height * 0.18]
  const project = ([x, y, z = 0]: Point3): P2 => [ox + (x - y) * unit * COS30, oy + (x + y) * unit * 0.5 - z * unit]
  const content = useRef<SVGGElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const textScale = useSvgScale(svg)
  const [box, setBox] = useState<ViewBox | null>(null)
  const passes = useRef(0)
  const slot = useStageBox()
  const [alone, setAlone] = useState(false)
  // Alone in the slot: every ancestor up to it has no other element, and none of them is positioned.
  useLayoutEffect(() => {
    const el = svg.current
    let up = el?.parentElement ?? null
    let sole = !!el && !!slot.height
    while (sole && up && !up.classList.contains('stage-figure')) {
      sole = up.childElementCount === 1 && getComputedStyle(up).position === 'static'
      up = up.parentElement
    }
    setAlone(sole && !!up)
  }, [fit, slot.height > 0])
  const filled = fit && alone && slot.width > 0 && slot.height > 0

  useLayoutEffect(() => {
    if (!fit || !content.current) return
    const b = measureScene(content.current)
    if (!b) return
    const view = filled ? frameViewIn(b, slot.width, slot.height, pad, slot.insetTop, slot.insetBottom, 1 / MAX_PX_PER_UNIT) : frameView(b, width, height, pad)
    const next = fitStep(box, view, passes.current)
    if (next) {
      passes.current++
      setBox(next)
    }
  })
  // A new burst of layout may re-fit again once the browser has painted.
  useEffect(() => {
    passes.current = 0
  })

  const [bx, by, bw, bh] = fit && box ? box : [0, 0, width, height]
  const vw = bw / zoom
  const vh = bh / zoom
  const vx = bx + (bw - vw) / 2
  const vy = by + (bh - vh) / 2

  const lines = []
  for (let i = 0; i <= grid; i++) {
    const [a, b] = [project([i, 0]), project([i, grid])]
    const [c, d] = [project([0, i]), project([grid, i])]
    lines.push(<line key={`x${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />, <line key={`y${i}`} x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} />)
  }
  const cw = unit * COS30
  return (
    <IsoContext.Provider value={{ project, unit, markerId: id, textScale }}>
      <TextScale.Provider value={textScale}>
        <svg ref={svg} className={`kit-iso${filled ? ' is-filled' : ''}`} viewBox={`${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`} style={textScaleStyle(textScale)} role="img" aria-label={label}>
          <defs>
            <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="5.2" markerHeight="5.2" markerUnits="strokeWidth" orient="auto-start-reverse">
              <path d="M1,1.2 L9,5 L1,8.8 Z" className="kit-iso-head" />
            </marker>
            <marker id={`${id}-arrow-on`} viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="5.2" markerHeight="5.2" markerUnits="strokeWidth" orient="auto-start-reverse">
              <path d="M1,1.2 L9,5 L1,8.8 Z" className="kit-iso-head is-on" />
            </marker>
            {canvas && (
              <>
                <pattern id={`${id}-grid`} patternUnits="userSpaceOnUse" x={ox - cw} y={oy} width={cw * 2} height={unit}>
                  <path d={`M${cw} 0 L${cw * 2} ${unit / 2} L${cw} ${unit} L0 ${unit / 2} Z`} className="kit-iso-canvas-line" />
                </pattern>
                <radialGradient id={`${id}-fade`} gradientUnits="objectBoundingBox" cx="0.5" cy="0.5" r="0.62">
                  <stop offset="0" stopColor="white" />
                  <stop offset="0.55" stopColor="white" stopOpacity="0.85" />
                  <stop offset="1" stopColor="white" stopOpacity="0" />
                </radialGradient>
                <mask id={`${id}-mask`} maskContentUnits="userSpaceOnUse">
                  <rect x={vx} y={vy} width={vw} height={vh} fill={`url(#${id}-fade)`} />
                </mask>
              </>
            )}
          </defs>
          {canvas && <rect className="kit-iso-canvas" x={vx} y={vy} width={vw} height={vh} fill={`url(#${id}-grid)`} mask={`url(#${id}-mask)`} />}
          {grid > 0 && <g className="kit-iso-grid">{lines}</g>}
          <g ref={content}>{children}</g>
        </svg>
      </TextScale.Provider>
    </IsoContext.Provider>
  )
}

/**
 * An invisible frame for `fit`: with one or more in the scene, the stage frames
 * them (their grid points plus `pad` px) and ignores everything else, so moving
 * packets and badges at the edge never shift the view. Draws nothing.
 */
export function IsoBounds({ points, pad = 0 }: { points: Point3[]; pad?: number }) {
  const { project } = useIso()
  const p = points.map(project)
  const xs = p.map(q => q[0])
  const ys = p.map(q => q[1])
  const x0 = Math.min(...xs) - pad
  const y0 = Math.min(...ys) - pad
  return <rect className="kit-iso-bounds" x={x0} y={y0} width={Math.max(...xs) + pad - x0} height={Math.max(...ys) + pad - y0} fill="none" stroke="none" aria-hidden="true" />
}

/**
 * Where a wire meets a part. A row that reads left to right on screen runs +x and
 * -y, so a wire leaves from the `out` face (x + w, facing down-right) and enters the
 * next part's `in` face (y + d, facing down-left): route it with `elbow="x"`.
 * `back-in` and `back-out` are the hidden faces opposite them; `top` is the lid.
 */
export type AnchorSide = 'in' | 'out' | 'top' | 'back-in' | 'back-out'

export interface AnchorBox {
  x: number
  y: number
  z?: number
  w?: number
  d?: number
  h?: number
}

/** The middle of one face of a box, `at` of the way up it. */
export function boxAnchor({ x, y, z = 0, w = 1, d = 1, h = 1 }: AnchorBox, side: AnchorSide, at = 0.5): Point3 {
  const zz = z + h * at
  switch (side) {
    case 'in':
      return [x + w / 2, y + d, zz]
    case 'out':
      return [x + w, y + d / 2, zz]
    case 'back-in':
      return [x, y + d / 2, zz]
    case 'back-out':
      return [x + w / 2, y, zz]
    case 'top':
      return [x + w / 2, y + d / 2, z + h]
  }
}

/** Corner points of a box, for parts that draw on its faces. `right` is the x + w face, `left` the y + d face. */
export function boxFaces(project: (p: Point3) => P2, x: number, y: number, z: number, w: number, d: number, h: number) {
  const P = (a: number, b: number, c: number) => project([a, b, c])
  return {
    top: [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)],
    right: [P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)],
    left: [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)],
    outline: [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z), P(x, y + d, z + h)],
  } satisfies Record<string, P2[]>
}

export interface IsoBoxProps {
  x: number
  y: number
  z?: number
  w?: number
  d?: number
  h?: number
  tone?: IsoTone | LegacyTone
  /** Corner rounding in px; defaults to a size-aware bevel. */
  round?: number
  /** Flat cast shadow on the floor. */
  shadow?: boolean
  /** The ink line down the front corner. Leave it out under text that sits on that corner. */
  edge?: boolean
  className?: string
  children?: ReactNode
}

/**
 * The shaded solid every block-like part is made of: fill top, shade on the
 * left side, a darker band on the right side, a white bevel on the top edge, a
 * heavy ink silhouette and finer inner lines. Children draw on top of it.
 */
export function IsoBox({ x, y, z = 0, w = 1, d = 1, h = 1, tone = 'sand', round, shadow = true, edge = true, className, children }: IsoBoxProps) {
  const { project, unit } = useIso()
  const clip = useId().replace(/:/g, '')
  const f = boxFaces(project, x, y, z, w, d, h)
  const r = round ?? Math.min(7, 0.16 * Math.min(w, d, h * 1.6) * unit + 1.5)
  const sil = roundedPath(f.outline, r)
  const front = f.top[2]
  const bottom = f.left[2]
  return (
    <g className={`kit-iso-box ${toneClass(tone)}${className ? ` ${className}` : ''}`}>
      {shadow && <polygon className="kit-iso-shadow" points={pts(shadowOf(project, x, y, w, d, z + h))} />}
      <clipPath id={clip}>
        <path d={sil} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d={sil} className="kit-iso-side" />
        <polygon points={pts(f.right)} className="kit-iso-side-dark" />
      </g>
      <path d={roundedPath(f.top, r * 0.8)} className="kit-iso-top" />
      <polyline points={pts([f.top[3], front, f.top[1]].map(([a, b]) => [a, b + 1.6] as P2))} className="kit-iso-bevel" />
      {edge && <line x1={front[0]} y1={front[1] + r * 0.4} x2={bottom[0]} y2={bottom[1] - r} className="kit-iso-edge" />}
      <path d={sil} className="kit-iso-outline" />
      {children}
    </g>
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
  /** Second line of the label on the front face. */
  caption?: string
  /** Text under the block. */
  sublabel?: string
  /** A lucide icon on the top face. With an icon or a caption the label moves to the front. */
  icon?: LucideIcon
  /** Where the label sits. Defaults to the front when there is an icon or caption, else the top. */
  face?: 'top' | 'front'
  /** Lift, a thicker outline and a glow: "this is the station working now". */
  active?: boolean
  /** Faded: "not reached yet". */
  dim?: boolean
  /** A soft halo in the block's tone. */
  glow?: boolean
  /** busy pulses amber, fail turns red with a red halo, idle greys out. */
  state?: 'busy' | 'fail' | 'idle'
  tone?: IsoTone | LegacyTone
  shadow?: boolean
}

/** A box on the grid with an optional icon, a one- or two-line label, and a state. */
export function IsoBlock({ x, y, z = 0, w = 2, d = 2, h = 1, label, caption, sublabel, icon: Glyph, face, active = false, dim = false, glow = false, state, tone = 'paper', shadow = true }: IsoBlockProps) {
  const { project, unit, textScale } = useIso()
  const f = boxFaces(project, x, y, z, w, d, h)
  const [cx, cy] = project([x + w / 2, y + d / 2, z + h])
  const [fx, fy] = project([x + w, y + d, z + h])
  const [, by] = project([x + w, y + d, z])
  const onFront = face ? face === 'front' : Boolean(Glyph || caption)
  const t = state === 'fail' ? 'red' : tone
  const r = Math.min(7, 0.16 * Math.min(w, d, h * 1.6) * unit + 1.5)
  const iconSize = Math.min(28, Math.max(14, Math.min(w, d) * unit * 0.4))
  const fontSize = readable(Math.max(11, Math.min(16, Math.min(w, d) * unit * 0.24)), textScale)
  // On the front the label straddles the top's front corner and the sides, as on a printed crate.
  const textY = Math.min(fy + fontSize * 1.1, (fy + by) / 2 + fontSize * 0.4) - (caption ? fontSize * 0.5 : 0)
  const halo = glow || active || state === 'busy' || state === 'fail'
  const cls = ['kit-iso-block', active && 'is-active', dim && 'is-dim', state && `is-${state}`].filter(Boolean).join(' ')
  return (
    <g className={`${cls} ${toneClass(t)}`}>
      {halo && <path d={roundedPath(f.outline, r)} className="kit-iso-halo" />}
      <IsoBox x={x} y={y} z={z} w={w} d={d} h={h} tone={t} shadow={shadow && !active} edge={!(label && onFront)}>
        {Glyph && <Glyph x={cx - iconSize / 2} y={cy - iconSize / 2 - (onFront ? iconSize * 0.15 : 2)} width={iconSize} height={iconSize} strokeWidth={2} className="kit-iso-icon" aria-hidden="true" />}
        {label && !onFront && (
          <text x={cx} y={cy + 4} textAnchor="middle" className="kit-iso-label">
            {label}
          </text>
        )}
        {label && onFront && (
          <text x={fx} y={textY} textAnchor="middle" className="kit-iso-face-label" style={{ fontSize }}>
            {label}
            {caption && (
              <tspan x={fx} dy={fontSize * 1.15} className="kit-iso-face-caption" style={{ fontSize: readable(fontSize * 0.82, textScale) }}>
                {caption}
              </tspan>
            )}
          </text>
        )}
      </IsoBox>
      {sublabel && (
        <text x={fx} y={by + 16} textAnchor="middle" className="kit-iso-sublabel">
          {sublabel}
        </text>
      )}
    </g>
  )
}

/** A grid point on a block's face, for wires: `IsoBlock.anchor(props, 'out')`. */
IsoBlock.anchor = ({ x, y, z = 0, w = 2, d = 2, h = 1 }: AnchorBox, side: AnchorSide, at = 0.5) => boxAnchor({ x, y, z, w, d, h }, side, at)

export interface IsoArrowProps {
  from: Point3
  to: Point3
  /** Moving dashes: "data is flowing here now". */
  active?: boolean
  dashed?: boolean
  /** Text at the middle of the arrow. */
  label?: string
}

/** A straight arrow between two grid points. IsoWire adds elbows, tones and both-end heads. */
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
