import { useId, useRef, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { usePlayhead } from './hooks'
import { readable, useTextScale } from './textScale'
import { IsoBox, boxAnchor, hull, isoCircle, pts, toneClass, useIso, type AnchorSide, type IsoTone, type LegacyTone, type P2, type Point3 } from './Iso'

/** Width of a mono string at `size` px. The kit's one face is monospaced, so this is exact enough to size pills. */
export const monoWidth = (s: string, size: number) => s.length * size * 0.6

export interface IsoCylinderProps {
  /** Centre of the base on the grid. */
  x: number
  y: number
  z?: number
  r?: number
  h?: number
  tone?: IsoTone | LegacyTone
  /** Horizontal seams on the body, like the platters of a database. */
  rings?: number
  /** Fill the lower part in the tone's shade: how full the store is, 0 to 1. */
  level?: number
  icon?: LucideIcon
  /** Caption under the cylinder, in a pill unless `pill` is false. */
  label?: string
  pill?: boolean
  /** An icon at the start of the caption pill. */
  labelIcon?: LucideIcon
  glow?: boolean
  dim?: boolean
  shadow?: boolean
}

/** An upright cylinder: datasets, storage, a disk. */
export function IsoCylinder({ x, y, z = 0, r = 1, h = 1.4, tone = 'pink', rings = 0, level, icon: Glyph, label, pill = true, labelIcon, glow = false, dim = false, shadow: castShadow = true }: IsoCylinderProps) {
  const { project, unit } = useIso()
  const clip = useId().replace(/:/g, '')
  const rx = Math.SQRT2 * Math.cos(Math.PI / 6) * r * unit
  const ry = Math.SQRT1_2 * r * unit
  const [tx, ty] = project([x, y, z + h])
  const [bx, by] = project([x, y, z])
  const body = `M${tx - rx},${ty} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${tx + rx},${ty} Z`
  const floor = isoCircle(project, [x, y, 0], r, 'z', 24)
  const s = Math.min(z + h, 2.5)
  const shadow = hull(floor.concat(isoCircle(project, [x + 0.45 * s, y - 0.2 * s, 0], r, 'z', 24)))
  const lowerArc = (yy: number) => `M${bx - rx},${yy} A${rx},${ry} 0 0 0 ${bx + rx},${yy}`
  const icon = Math.min(24, r * unit * 0.7)
  return (
    <g className={`kit-iso-cyl ${toneClass(tone)}${dim ? ' is-dim' : ''}`}>
      {castShadow && <polygon className="kit-iso-shadow" points={pts(shadow)} />}
      {glow && <path d={body} className="kit-iso-halo" />}
      <clipPath id={clip}>
        <path d={body} />
      </clipPath>
      <path d={body} className="kit-iso-side" />
      <g clipPath={`url(#${clip})`}>
        {level !== undefined && <rect x={bx - rx} y={by - level * h * unit} width={rx * 2} height={level * h * unit + ry + 1} className="kit-iso-level" />}
        <rect x={tx + rx * 0.42} y={ty - ry} width={rx} height={by - ty + ry * 2} className="kit-iso-side-dark" />
        <rect x={tx - rx * 0.62} y={ty} width={rx * 0.22} height={by - ty + ry} className="kit-iso-sheen" />
      </g>
      {level !== undefined && level > 0 && level < 1 && <path d={lowerArc(by - level * h * unit)} className="kit-iso-edge" />}
      {Array.from({ length: rings }, (_, k) => (
        <path key={k} d={lowerArc(by - ((k + 1) / (rings + 1)) * h * unit)} className="kit-iso-edge" />
      ))}
      <path d={body} className="kit-iso-outline" />
      <ellipse cx={tx} cy={ty} rx={rx} ry={ry} className="kit-iso-top kit-iso-outline-top" />
      {Glyph && <Glyph x={(tx + bx) / 2 - icon / 2} y={(ty + by) / 2 + ry * 0.4 - icon / 2} width={icon} height={icon} strokeWidth={2} className="kit-iso-icon" aria-hidden="true" />}
      {label && pill && <Pill x={bx} y={by + ry + 20} text={label} icon={labelIcon} />}
      {label && !pill && (
        <text x={bx} y={by + ry + 15} textAnchor="middle" className="kit-iso-sublabel">
          {label}
        </text>
      )}
    </g>
  )
}

/** A grid point on a cylinder's wall, for wires: `IsoCylinder.anchor(props, 'in')`. */
IsoCylinder.anchor = ({ x, y, z = 0, r = 1, h = 1.4 }: Pick<IsoCylinderProps, 'x' | 'y' | 'z' | 'r' | 'h'>, side: AnchorSide, at = 0.5) => boxAnchor({ x: x - r, y: y - r, z, w: r * 2, d: r * 2, h }, side, at)

export interface IsoPlatformProps {
  x: number
  y: number
  z?: number
  w?: number
  d?: number
  h?: number
  tone?: IsoTone | LegacyTone
  /** Things standing on the tray, drawn after it. */
  children?: ReactNode
}

/** A low tray that holds things: people, tokens, parts. */
export function IsoPlatform({ x, y, z = 0, w = 4, d = 3, h = 0.32, tone = 'sand', children }: IsoPlatformProps) {
  const { unit } = useIso()
  return (
    <g className="kit-iso-platform">
      <IsoBox x={x} y={y} z={z} w={w} d={d} h={h} tone={tone} round={Math.min(12, unit * 0.45)} />
      {children}
    </g>
  )
}

export interface IsoPersonProps {
  /** Where the feet stand. */
  x: number
  y: number
  z?: number
  tone?: IsoTone | LegacyTone
  /** Height in grid units. */
  size?: number
  dim?: boolean
  /** Raise the near arm a little, as when talking or pointing. */
  gesture?: boolean
}

/** A simple person: a body with shoulders in a tone and a paper head, both inked. */
export function IsoPerson({ x, y, z = 0, tone = 'blue', size = 1, dim = false, gesture = false }: IsoPersonProps) {
  const { project, unit } = useIso()
  const [fx, fy] = project([x, y, z])
  const s = size * unit
  const bw = s * 0.44
  const bh = s * 0.6
  const hr = s * 0.16
  const sh = bw * 0.32
  const top = fy - bh
  const l = fx - bw / 2
  const r = fx + bw / 2
  const body = `M${l + 1},${fy} L${l},${top + sh} Q${l},${top} ${l + sh},${top} L${r - sh},${top} Q${r},${top} ${r},${top + sh} L${r - 1},${fy} Q${fx},${fy + bw * 0.12} ${l + 1},${fy} Z`
  const arm = `M${r - bw * 0.12},${top + sh * 0.9} Q${r + bw * 0.42},${top + bh * 0.32} ${r + bw * 0.5},${top - bh * 0.08}`
  return (
    <g className={`kit-iso-person ${toneClass(tone)}${dim ? ' is-dim' : ''}`}>
      <ellipse cx={fx + s * 0.08} cy={fy} rx={bw * 0.75} ry={bw * 0.32} className="kit-iso-shadow" />
      <path d={body} className="kit-iso-person-body" />
      {gesture && (
        <>
          <path d={arm} className="kit-iso-person-arm-ink" style={{ strokeWidth: Math.max(4, bw * 0.3) + 3.6 }} />
          <path d={arm} className="kit-iso-person-arm" style={{ strokeWidth: Math.max(4, bw * 0.3) }} />
          <circle cx={r + bw * 0.5} cy={top - bh * 0.08} r={Math.max(2.4, bw * 0.17)} className="kit-iso-person-head" />
        </>
      )}
      <circle cx={fx} cy={top - hr * 0.95} r={hr} className="kit-iso-person-head" />
    </g>
  )
}

const CROWD_TONES: IsoTone[] = ['teal', 'blue', 'amber', 'green', 'orange', 'pink']

export interface IsoCrowdProps {
  /** Back corner of the crowd on the grid. */
  x: number
  y: number
  z?: number
  rows?: number
  cols?: number
  /** People drawn, at most rows × cols. */
  count?: number
  /** Distance between people in grid units. */
  gap?: number
  tones?: IsoTone[]
  size?: number
  /** Stand the crowd on a platform. */
  platform?: boolean
}

/** Rows of people, optionally on a platform: "users", "speakers", "annotators". */
export function IsoCrowd({ x, y, z = 0, rows = 3, cols = 5, count, gap = 0.7, tones = CROWD_TONES, size = 0.9, platform = false }: IsoCrowdProps) {
  const n = Math.min(count ?? rows * cols, rows * cols)
  const people: { i: number; j: number }[] = []
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) people.push({ i, j })
  people.splice(n)
  people.sort((a, b) => a.i + a.j - (b.i + b.j))
  const ph = 0.32
  const top = platform ? z + ph : z
  return (
    <g className="kit-iso-crowd">
      {platform && <IsoPlatform x={x - gap * 0.7} y={y - gap * 0.7} z={z} w={(rows - 1) * gap + gap * 1.4} d={(cols - 1) * gap + gap * 1.4} h={ph} />}
      {people.map(({ i, j }) => (
        <IsoPerson key={`${i}-${j}`} x={x + i * gap} y={y + j * gap} z={top} tone={tones[(i * 7 + j * 3) % tones.length]} size={size} />
      ))}
    </g>
  )
}

export interface WireRoute {
  from: Point3
  to: Point3
  /** Turn one corner: 'x' runs along x first, 'y' along y first. */
  elbow?: 'x' | 'y'
  /** Or give every corner yourself. Replaces from, to and elbow. */
  points?: Point3[]
}

/** The 3D corner points of a wire. */
export function wireRoute({ from, to, elbow, points }: WireRoute): Point3[] {
  if (points) return points
  if (!elbow) return [from, to]
  const z = from[2] ?? 0
  return [from, elbow === 'x' ? [to[0], from[1], z] : [from[0], to[1], z], to]
}

function roundedLine(p: P2[], r: number) {
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`
  for (let i = 1; i < p.length - 1; i++) {
    const [px, py] = p[i - 1]
    const [vx, vy] = p[i]
    const [nx, ny] = p[i + 1]
    const la = Math.hypot(px - vx, py - vy) || 1
    const lb = Math.hypot(nx - vx, ny - vy) || 1
    const k = Math.min(r, la / 2, lb / 2)
    d += ` L${(vx + ((px - vx) * k) / la).toFixed(1)},${(vy + ((py - vy) * k) / la).toFixed(1)} Q${vx.toFixed(1)},${vy.toFixed(1)} ${(vx + ((nx - vx) * k) / lb).toFixed(1)},${(vy + ((ny - vy) * k) / lb).toFixed(1)}`
  }
  const last = p[p.length - 1]
  return `${d} L${last[0].toFixed(1)},${last[1].toFixed(1)}`
}

/** A point at fraction t of the way along a screen polyline. */
function along(p: P2[], t: number): P2 {
  const seg = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]))
  let left = Math.max(0, Math.min(1, t)) * seg.reduce((a, b) => a + b, 0)
  for (let i = 0; i < seg.length; i++) {
    if (left <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, left / seg[i]) : 0
      return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k]
    }
    left -= seg[i]
  }
  return p[p.length - 1]
}

export interface IsoWireProps extends WireRoute {
  /** Which ends carry an arrowhead. */
  arrow?: 'end' | 'start' | 'both' | 'none'
  /** Stroke in a tone's ink instead of the figure ink. */
  tone?: IsoTone | LegacyTone
  dashed?: boolean
  /** Moving dashes: "flowing now". */
  active?: boolean
  /** Faded: "not in use". */
  dim?: boolean
  /** A pill at the middle of the wire. */
  label?: string
}

/** A wire between two grid points, straight or with one rounded elbow, with arrowheads. */
export function IsoWire({ arrow = 'end', tone, dashed = false, active = false, dim = false, label, ...route }: IsoWireProps) {
  const { project, markerId } = useIso()
  const p = wireRoute(route).map(project)
  const head = `url(#${markerId}-arrow${active ? '-on' : ''})`
  const [mx, my] = along(p, 0.5)
  const cls = ['kit-iso-wire', tone && toneClass(tone), active && 'is-active', dashed && 'is-dashed', dim && 'is-dim'].filter(Boolean).join(' ')
  return (
    <g className={cls}>
      <path d={roundedLine(p, 9)} markerEnd={arrow === 'end' || arrow === 'both' ? head : undefined} markerStart={arrow === 'start' || arrow === 'both' ? head : undefined} />
      {label && <Pill x={mx} y={my} text={label} />}
    </g>
  )
}

export interface PacketsProps extends WireRoute {
  /** How many packets ride the wire at once. */
  count?: number
  /** Legend tone of the packets. */
  tone?: IsoTone | LegacyTone
  shape?: 'dot' | 'square'
  /** Radius in px. */
  size?: number
  /**
   * Drive the packets yourself, 0 to 1: they leave the start in a train and are
   * all gone at 1. Leave out to loop them while `playing`.
   */
  progress?: number
  playing?: boolean
  /** Restart the loop when this changes (pass the step index). */
  stepKey?: unknown
  /** Milliseconds for one packet to cross. */
  duration?: number
  /** Travel from `to` back to `from`. */
  reverse?: boolean
}

/**
 * Dots or squares travelling along a wire's route. Looping packets keep their
 * even spacing and freeze in place under reduced motion.
 */
export function Packets({ count = 3, tone = 'orange', shape = 'dot', size = 4.5, progress, playing = true, stepKey = 0, duration = 2400, reverse = false, ...route }: PacketsProps) {
  const { project } = useIso()
  const t = usePlayhead({ key: stepKey, playing: playing && progress === undefined, duration, loop: true })
  let p = wireRoute(route).map(project)
  if (reverse) p = p.slice().reverse()
  const gap = 0.16
  const at = Array.from({ length: count }, (_, i) => (progress === undefined ? (t + i / count) % 1 : progress * (1 + (count - 1) * gap) - i * gap))
  return (
    <g className={`kit-iso-packets ${toneClass(tone)}`}>
      {at.map((f, i) => {
        if (f <= 0 || f >= 1) return null
        const [x, y] = along(p, f)
        const o = Math.min(1, f / 0.06, (1 - f) / 0.06)
        return shape === 'dot' ? <circle key={i} cx={x} cy={y} r={size} opacity={o} className="kit-iso-packet" /> : <rect key={i} x={x - size * 1.2} y={y - size * 1.2} width={size * 2.4} height={size * 2.4} rx={size * 0.6} opacity={o} className="kit-iso-packet" />
      })}
    </g>
  )
}

export interface PillProps {
  /** Screen point the pill is centred on (or starts at, with `anchor` 'start'). */
  x: number
  y: number
  text: string
  tone?: IsoTone | LegacyTone
  icon?: LucideIcon
  /** Font size in the stage's units. It grows when the stage is drawn small, so the text never renders under 11 px. */
  size?: number
  /** Less padding above and below, for pills stacked close together. */
  compact?: boolean
  anchor?: 'middle' | 'start'
  children?: (left: number) => ReactNode
  extra?: number
}

/** A bordered pill at a screen point, with the hard pop shadow: object captions, badges, gauges. */
export function Pill({ x, y, text, tone, icon: Glyph, size: base = 12, compact = false, anchor = 'middle', children, extra = 0 }: PillProps) {
  const ref = useRef<SVGGElement>(null)
  const size = readable(base, useTextScale(ref))
  const icon = Glyph ? size + 4 : 0
  const pad = compact ? 7 : 10
  const w = monoWidth(text, size) + icon + extra + pad * 2
  const h = size + (compact ? 7 : 12)
  const left = anchor === 'start' ? x : x - w / 2
  return (
    <g ref={ref} className={`kit-iso-pill${tone ? ` is-toned ${toneClass(tone)}` : ''}`}>
      <rect x={left + 1.5} y={y - h / 2 + 2.5} width={w} height={h} rx={h / 2} className="kit-iso-pill-shadow" />
      <rect x={left} y={y - h / 2} width={w} height={h} rx={h / 2} className="kit-iso-pill-body" />
      {Glyph && <Glyph x={left + pad - 1} y={y - size / 2 - 0.5} width={size + 1} height={size + 1} strokeWidth={2.2} className="kit-iso-pill-icon" aria-hidden="true" />}
      {children?.(left + pad + icon)}
      <text x={left + pad + icon + extra} y={y + size * 0.36} className="kit-iso-pill-text" style={{ fontSize: size }}>
        {text}
      </text>
    </g>
  )
}

export interface IsoBadgeProps {
  /** The grid point the badge belongs to. */
  at: Point3
  /** Screen offset of the pill from that point, in px. */
  dx?: number
  dy?: number
  value: string | number
  icon?: LucideIcon
  /** Tinted pill; plain paper when left out. */
  tone?: IsoTone | LegacyTone
  /** Draw a short leader from the point to the pill. */
  leader?: boolean
  size?: number
}

/** A value in a bordered pill with a pop shadow, pinned to a point in the scene. */
export function IsoBadge({ at, dx = 0, dy = 0, value, icon, tone, leader = false, size = 12 }: IsoBadgeProps) {
  const { project } = useIso()
  const [x, y] = project(at)
  return (
    <g className="kit-iso-badge">
      {leader && (
        <>
          <line x1={x} y1={y} x2={x + dx} y2={y + dy} className="kit-iso-leader" />
          <circle cx={x} cy={y} r={2.2} className="kit-iso-leader-dot" />
        </>
      )}
      <Pill x={x + dx} y={y + dy} text={String(value)} tone={tone} icon={icon} size={size} />
    </g>
  )
}

export interface IsoGaugeProps {
  at: Point3
  dx?: number
  dy?: number
  /** 0 to 1. */
  value: number
  /** Bar tone. By default green under 60 %, amber under 85 %, red above. */
  tone?: IsoTone
  icon?: LucideIcon
  /** Text after the bar; the percentage by default. */
  text?: string
}

/** A small bar in a pill: how busy, how full, how far. */
export function IsoGauge({ at, dx = 0, dy = 0, value, tone, icon, text }: IsoGaugeProps) {
  const { project } = useIso()
  const [x, y] = project(at)
  const v = Math.max(0, Math.min(1, value))
  const t = tone ?? (v < 0.6 ? 'green' : v < 0.85 ? 'amber' : 'red')
  const track = 36
  return (
    <g className="kit-iso-gauge">
      <Pill x={x + dx} y={y + dy} text={text ?? `${Math.round(v * 100)}%`} icon={icon} extra={track + 8}>
        {left => (
          <g className={toneClass(t)}>
            <rect x={left} y={y + dy - 3.5} width={track} height={7} rx={3.5} className="kit-iso-gauge-track" />
            <rect x={left} y={y + dy - 3.5} width={Math.max(7, track * v)} height={7} rx={3.5} className="kit-iso-gauge-bar" />
          </g>
        )}
      </Pill>
    </g>
  )
}
