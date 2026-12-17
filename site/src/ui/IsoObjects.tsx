import { IsoBox, isoCircle, pts, toneClass, useIso, type IsoTone, type LegacyTone, type P2, type Point3 } from './Iso'
import { IsoCylinder, IsoPerson, IsoPlatform } from './IsoParts'

/**
 * Speech objects for IsoStage, drawn the Colorfigures way: flat light, mid and
 * dark bands, a heavy ink silhouette, finer inner lines and a flat cast shadow.
 * Every object takes a grid position, a `size` scale, a tone and a label.
 */
interface ObjectProps {
  x: number
  y: number
  z?: number
  /** Scale: 1 is the default size, in grid units. */
  size?: number
  tone?: IsoTone | LegacyTone
  /** Text under the object. */
  label?: string
}

function Under({ at, label }: { at: Point3; label?: string }) {
  const { project } = useIso()
  if (!label) return null
  const [x, y] = project(at)
  return (
    <text x={x} y={y + 18} textAnchor="middle" className="kit-iso-sublabel">
      {label}
    </text>
  )
}

/** Arcs fanning out from a screen point in direction `dir` (degrees, 0 = right, 90 = down). They pulse while `on`. */
function SoundRings({ at, dir, step, on = true }: { at: P2; dir: number; step: number; on?: boolean }) {
  const [cx, cy] = at
  return (
    <g className={`kit-iso-rings${on ? ' is-on' : ''}`}>
      {[1, 2, 3].map(k => {
        const r = step * (k + 0.6)
        const a0 = ((dir - 34) * Math.PI) / 180
        const a1 = ((dir + 34) * Math.PI) / 180
        return <path key={k} d={`M${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 0 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)}`} style={{ animationDelay: `${k * 0.18}s` }} />
      })}
    </g>
  )
}

/** A polygon on a face of the scene, given by 3D corners. */
function Face({ corners, className }: { corners: Point3[]; className: string }) {
  const { project } = useIso()
  return <polygon points={pts(corners.map(project))} className={className} />
}

export interface IsoMicrophoneProps extends ObjectProps {
  /** Sound rings around the head: "it is listening". */
  live?: boolean
}

/** A desk microphone: a round base, a stem and a grille head. */
export function IsoMicrophone({ x, y, z = 0, size = 1, tone = 'sand', label, live = false }: IsoMicrophoneProps) {
  const { project, unit } = useIso()
  const s = size
  const headZ = z + 1.05 * s
  return (
    <g className="kit-iso-object">
      <IsoCylinder x={x} y={y} z={z} r={0.5 * s} h={0.14 * s} tone={tone} />
      <IsoCylinder x={x} y={y} z={z + 0.14 * s} r={0.07 * s} h={0.95 * s} tone={tone} shadow={false} />
      <IsoCylinder x={x} y={y} z={headZ} r={0.3 * s} h={0.6 * s} tone={tone} rings={3} shadow={false} />
      <ellipse cx={project([x, y, headZ + 0.6 * s])[0]} cy={project([x, y, headZ + 0.6 * s])[1] - 0.12 * s * unit} rx={0.37 * s * unit} ry={0.3 * s * unit} className={`kit-iso-dome ${toneClass(tone)}`} />
      {live && <SoundRings at={project([x, y, headZ + 0.45 * s])} dir={-20} step={0.32 * s * unit} />}
      <Under at={[x + 0.5 * s, y + 0.5 * s, z]} label={label} />
    </g>
  )
}

export interface IsoSpeakerProps extends ObjectProps {
  playing?: boolean
}

/** A box speaker with a woofer and a tweeter on its front. */
export function IsoSpeaker({ x, y, z = 0, size = 1, tone = 'sand', label, playing = false }: IsoSpeakerProps) {
  const { project, unit } = useIso()
  const s = size
  const w = 0.85 * s
  const d = 0.9 * s
  const h = 1.35 * s
  const front = y + d
  const cone = (cz: number, r: number) => (
    <g>
      <polygon points={pts(isoCircle(project, [x + w / 2, front, cz], r, 'y'))} className="kit-iso-cone" />
      <polygon points={pts(isoCircle(project, [x + w / 2, front, cz], r * 0.62, 'y'))} className="kit-iso-cone-inner" />
      <polygon points={pts(isoCircle(project, [x + w / 2, front, cz], r * 0.22, 'y', 16))} className="kit-iso-cone-cap" />
    </g>
  )
  return (
    <g className="kit-iso-object">
      <IsoBox x={x} y={y} z={z} w={w} d={d} h={h} tone={tone}>
        {cone(z + h * 0.36, 0.3 * s)}
        {cone(z + h * 0.8, 0.13 * s)}
      </IsoBox>
      {playing && <SoundRings at={project([x + w / 2, front, z + h * 0.36])} dir={150} step={0.3 * s * unit} />}
      <Under at={[x + w, y + d, z]} label={label} />
    </g>
  )
}

export interface IsoTalkerProps extends ObjectProps {
  speaking?: boolean
}

/** A person speaking, with sound rings coming from the head. */
export function IsoTalker({ x, y, z = 0, size = 1, tone = 'orange', label, speaking = true }: IsoTalkerProps) {
  const { project, unit } = useIso()
  const s = 1.6 * size
  const [hx, hy] = project([x, y, z])
  return (
    <g className="kit-iso-object">
      <IsoPerson x={x} y={y} z={z} tone={tone} size={s} />
      <SoundRings at={[hx + 0.12 * s * unit, hy - 0.76 * s * unit]} dir={-15} step={0.17 * s * unit} on={speaking} />
      <Under at={[x, y, z]} label={label} />
    </g>
  )
}

export interface IsoLaptopProps extends ObjectProps {
  /** Draw a waveform on the screen. */
  wave?: boolean
}

/** An open laptop: base with keys, screen standing at the back. */
export function IsoLaptop({ x, y, z = 0, size = 1, tone = 'blue', label, wave = true }: IsoLaptopProps) {
  const { project } = useIso()
  const s = size
  const w = 1.3 * s
  const d = 1.05 * s
  const t = 0.08 * s
  const sx = x + t
  const z0 = z + t
  const line: P2[] = Array.from({ length: 28 }, (_, i) => {
    const f = i / 27
    return project([sx + 0.002, y + (0.14 + f * 0.77) * d, z0 + 0.42 * s + Math.sin(f * 19) * Math.sin(f * Math.PI) * 0.18 * s])
  })
  return (
    <g className="kit-iso-object">
      <IsoBox x={x} y={y} z={z} w={w} d={d} h={t} tone="sand" round={3}>
        <Face corners={[[x + 0.32 * w, y + 0.1 * d, z + t], [x + 0.9 * w, y + 0.1 * d, z + t], [x + 0.9 * w, y + 0.9 * d, z + t], [x + 0.32 * w, y + 0.9 * d, z + t]]} className="kit-iso-inset" />
        {[0.5, 0.7].map(f => (
          <polyline key={f} points={pts([project([x + f * w, y + 0.1 * d, z + t]), project([x + f * w, y + 0.9 * d, z + t])])} className="kit-iso-fine" />
        ))}
      </IsoBox>
      <IsoBox x={x} y={y} z={z0} w={t} d={d} h={0.85 * s} tone="sand" round={3} shadow={false}>
        <g className={toneClass(tone)}>
          <Face corners={[[sx, y + 0.08 * d, z0 + 0.1 * s], [sx, y + 0.92 * d, z0 + 0.1 * s], [sx, y + 0.92 * d, z0 + 0.76 * s], [sx, y + 0.08 * d, z0 + 0.76 * s]]} className="kit-iso-screen" />
          {wave && <polyline points={pts(line)} className="kit-iso-screen-line" />}
        </g>
      </IsoBox>
      <Under at={[x + w, y + d, z]} label={label} />
    </g>
  )
}

/** A phone standing up, screen toward the viewer's left, a waveform on it. */
export function IsoPhone({ x, y, z = 0, size = 1, tone = 'green', label }: ObjectProps) {
  const { project } = useIso()
  const s = size
  const w = 0.62 * s
  const d = 0.1 * s
  const h = 1.15 * s
  const fy = y + d
  const bars = Array.from({ length: 9 }, (_, i) => 0.15 + 0.35 * Math.abs(Math.sin(i * 1.7 + 0.4)))
  return (
    <g className="kit-iso-object">
      <IsoBox x={x} y={y} z={z} w={w} d={d} h={h} tone="sand" round={4}>
        <g className={toneClass(tone)}>
          <Face corners={[[x + 0.08 * w, fy, z + 0.1 * h], [x + 0.92 * w, fy, z + 0.1 * h], [x + 0.92 * w, fy, z + 0.9 * h], [x + 0.08 * w, fy, z + 0.9 * h]]} className="kit-iso-screen" />
          {bars.map((b, i) => {
            const bx = x + (0.2 + i * 0.075) * w
            return <polyline key={i} points={pts([project([bx, fy, z + (0.5 - b / 2) * h]), project([bx, fy, z + (0.5 + b / 2) * h])])} className="kit-iso-screen-line" />
          })}
        </g>
      </IsoBox>
      <Under at={[x + w, y + d, z]} label={label} />
    </g>
  )
}

export interface IsoGpuProps extends ObjectProps {
  /** Glow and turning fans: "training now". */
  busy?: boolean
  /** Fan angle, 0 to 1 of a turn. Drive it from a playhead to spin the fans. */
  spin?: number
}

/** A graphics card: a long shroud with two fans and gold contacts. */
export function IsoGpu({ x, y, z = 0, size = 1, tone = 'green', label, busy = false, spin = 0 }: IsoGpuProps) {
  const { project } = useIso()
  const s = size
  const w = 2.3 * s
  const d = 0.38 * s
  const h = 0.9 * s
  const fy = y + d
  const fan = (cx: number) => {
    const c: Point3 = [cx, fy, z + h * 0.5]
    return (
      <g key={cx}>
        <polygon points={pts(isoCircle(project, c, 0.34 * s, 'y'))} className="kit-iso-cone" />
        {[0, 1, 2, 3, 4].map(k => {
          const a = (k / 5 + spin) * Math.PI * 2
          return <polyline key={k} points={pts([project([cx + Math.cos(a) * 0.08 * s, fy, z + h * 0.5 + Math.sin(a) * 0.08 * s]), project([cx + Math.cos(a + 0.5) * 0.3 * s, fy, z + h * 0.5 + Math.sin(a + 0.5) * 0.3 * s])])} className="kit-iso-fine" />
        })}
        <polygon points={pts(isoCircle(project, c, 0.08 * s, 'y', 14))} className="kit-iso-cone-cap" />
      </g>
    )
  }
  return (
    <g className={`kit-iso-object${busy ? ' is-busy' : ''}`}>
      <IsoBox x={x} y={y} z={z} w={w} d={d} h={h} tone={tone} className={busy ? 'is-glowing' : undefined}>
        {fan(x + w * 0.27)}
        {fan(x + w * 0.67)}
        <Face corners={[[x + 0.08 * w, fy, z], [x + 0.6 * w, fy, z], [x + 0.6 * w, fy, z - 0.1 * s], [x + 0.08 * w, fy, z - 0.1 * s]]} className={`kit-iso-contacts ${toneClass('amber')}`} />
      </IsoBox>
      <Under at={[x + w, y + d, z]} label={label} />
    </g>
  )
}

export interface IsoServerProps extends ObjectProps {
  /** Rack units drawn on the front. */
  units?: number
  /** Blinking lights. */
  busy?: boolean
}

/** A server rack: a tall cabinet with rack units and status lights. */
export function IsoServer({ x, y, z = 0, size = 1, tone = 'blue', label, units = 5, busy = false }: IsoServerProps) {
  const { project, unit } = useIso()
  const s = size
  const w = 1.25 * s
  const d = 1.15 * s
  const h = 2.1 * s
  const fy = y + d
  const uh = (h * 0.84) / units
  return (
    <g className={`kit-iso-object${busy ? ' is-busy' : ''}`}>
      <IsoBox x={x} y={y} z={z} w={w} d={d} h={h} tone="sand">
        {Array.from({ length: units }, (_, k) => {
          const z0 = z + h * 0.08 + k * uh
          const [lx, ly] = project([x + 0.82 * w, fy, z0 + uh * 0.42])
          return (
            <g key={k} className={toneClass(tone)}>
              <Face corners={[[x + 0.08 * w, fy, z0 + uh * 0.12], [x + 0.92 * w, fy, z0 + uh * 0.12], [x + 0.92 * w, fy, z0 + uh * 0.82], [x + 0.08 * w, fy, z0 + uh * 0.82]]} className="kit-iso-unit" />
              <circle cx={lx} cy={ly} r={Math.max(1.8, uh * unit * 0.16)} className={`kit-iso-led ${toneClass(k % 3 === 1 ? 'amber' : 'green')}`} style={{ animationDelay: `${k * 0.23}s` }} />
            </g>
          )
        })}
      </IsoBox>
      <Under at={[x + w, y + d, z]} label={label} />
    </g>
  )
}

export interface IsoDocumentProps extends ObjectProps {
  /** Lines of text on the sheet. */
  lines?: number
  /** Lines drawn in the tone's ink: the words that matter. */
  highlight?: number[]
  /** Sheets stacked under the top one. */
  pages?: number
}

/** A transcript or a page of text lying on the floor. */
export function IsoDocument({ x, y, z = 0, size = 1, tone = 'violet', label, lines = 6, highlight = [], pages = 1 }: IsoDocumentProps) {
  const { project } = useIso()
  const s = size
  const w = 1.5 * s
  const d = 1.1 * s
  const t = 0.05 * s
  const top = z + pages * t
  return (
    <g className="kit-iso-object">
      {Array.from({ length: pages }, (_, k) => (
        <IsoBox key={k} x={x + k * 0.05 * s} y={y - k * 0.04 * s} z={z + k * t} w={w} d={d} h={t} tone="sand" round={2.5} shadow={k === 0} />
      ))}
      <g className={toneClass(tone)}>
        {Array.from({ length: lines }, (_, k) => {
          const lx = x + (pages - 1) * 0.05 * s + 0.18 * w + (k * 0.7 * w) / Math.max(1, lines - 1)
          const y0 = y - (pages - 1) * 0.04 * s + 0.12 * d
          const len = (k === lines - 1 ? 0.45 : 0.62 + 0.14 * Math.sin(k * 2.3)) * d
          return <polyline key={k} points={pts([project([lx, y0, top]), project([lx, y0 + len, top])])} className={highlight.includes(k) ? 'kit-iso-text-line is-on' : 'kit-iso-text-line'} />
        })}
      </g>
      <Under at={[x + w, y + d, z]} label={label} />
    </g>
  )
}

/** A speech-like test signal: bursts of a few mixed tones. */
function speechLike(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const f = i / n
    const env = Math.max(0, Math.sin(f * Math.PI * 3.2)) ** 0.7 * (0.55 + 0.45 * Math.sin(f * 7.1 + 1))
    return env * (0.75 * Math.sin(i * 0.55) + 0.25 * Math.sin(i * 1.3 + 1))
  })
}

export interface IsoWaveRibbonProps extends ObjectProps {
  /** Length along x and width along y in grid units. */
  length?: number
  depth?: number
  /** Samples in -1..1; resampled to fit. A speech-like burst when left out. */
  samples?: number[]
  /** How much has played, 0 to 1: the played part is drawn solid. */
  progress?: number
  /** Peak height of the wave in grid units. */
  amp?: number
}

/** A waveform standing on a strip, like a ribbon of sound laid on the bench. */
export function IsoWaveRibbon({ x, y, z = 0, size = 1, tone = 'blue', label, length = 4, depth = 0.9, samples, progress = 1, amp = 0.65 }: IsoWaveRibbonProps) {
  const { project } = useIso()
  const L = length * size
  const D = depth * size
  const t = 0.14 * size
  const n = 72
  const src = samples && samples.length ? samples : speechLike(n)
  const v = Array.from({ length: n }, (_, i) => src[Math.min(src.length - 1, Math.floor((i / (n - 1)) * (src.length - 1)))])
  const base = z + t + amp * size
  const cy = y + D / 2
  const at = (i: number, val: number) => project([x + 0.1 * L + (i / (n - 1)) * 0.8 * L, cy, base + val * amp * size])
  const cut = Math.round(Math.max(0, Math.min(1, progress)) * (n - 1))
  const area = (from: number, to: number) => {
    if (to <= from) return ''
    const idx = Array.from({ length: to - from + 1 }, (_, k) => from + k)
    return pts(idx.map(i => at(i, v[i])).concat(idx.reverse().map(i => at(i, 0))))
  }
  return (
    <g className={`kit-iso-object kit-iso-ribbon ${toneClass(tone)}`}>
      <IsoBox x={x} y={y} z={z} w={L} d={D} h={t} tone="sand" round={4}>
        <polyline points={pts([project([x + 0.1 * L, cy, z + t]), project([x + 0.9 * L, cy, z + t])])} className="kit-iso-fine" />
      </IsoBox>
      <polyline points={pts([at(0, 0), at(n - 1, 0)])} className="kit-iso-wave-axis" />
      {cut < n - 1 && <polygon points={area(cut, n - 1)} className="kit-iso-wave-rest" />}
      {cut > 0 && <polygon points={area(0, cut)} className="kit-iso-wave" />}
      <Under at={[x + L, y + D, z]} label={label} />
    </g>
  )
}

function formants(cols: number, rows: number) {
  return Array.from({ length: cols }, (_, c) => {
    const voiced = Math.sin((c / cols) * Math.PI * 3.2) > -0.1
    const f1 = rows * (0.18 + 0.06 * Math.sin(c * 0.5))
    const f2 = rows * (0.55 + 0.12 * Math.sin(c * 0.3 + 1))
    return Array.from({ length: rows }, (_, r) => {
      const e = Math.exp(-(((r - f1) / 1.3) ** 2)) + 0.75 * Math.exp(-(((r - f2) / 1.6) ** 2))
      return voiced ? Math.min(1, e + 0.08) : 0.12 * Math.exp(-r / rows)
    })
  })
}

export interface IsoSpecTileProps extends ObjectProps {
  w?: number
  d?: number
  /** Energy 0..1 as [time][frequency]. Frequency runs from the front edge to the back. */
  data?: number[][]
  /** Columns after this fraction are faded: "not computed yet". */
  progress?: number
}

/** A spectrogram as a heat map on a slab: time runs along x, pitch climbs toward the back. */
export function IsoSpecTile({ x, y, z = 0, size = 1, label, w = 3.2, d = 1.8, data, progress = 1 }: IsoSpecTileProps) {
  const { project } = useIso()
  const W = w * size
  const D = d * size
  const t = 0.18 * size
  const grid = data ?? formants(22, 12)
  const cols = grid.length
  const rows = grid[0]?.length ?? 0
  const cw = (W * 0.9) / cols
  const rh = (D * 0.84) / Math.max(1, rows)
  const top = z + t
  const shown = Math.round(progress * cols)
  return (
    <g className="kit-iso-object kit-iso-spec">
      <IsoBox x={x} y={y} z={z} w={W} d={D} h={t} tone="sand" round={4}>
        {grid.map((col, c) =>
          col.map((e, r) => {
            const x0 = x + 0.05 * W + c * cw
            const y0 = y + 0.08 * D + (rows - 1 - r) * rh
            const k = Math.max(0, Math.min(4, Math.round(e * 4)))
            return <polygon key={`${c}-${r}`} points={pts([project([x0, y0, top]), project([x0 + cw, y0, top]), project([x0 + cw, y0 + rh, top]), project([x0, y0 + rh, top])])} className={`kit-iso-heat heat-${k}${c >= shown ? ' is-dim' : ''}`} />
          }),
        )}
      </IsoBox>
      <Under at={[x + W, y + D, z]} label={label} />
    </g>
  )
}

export interface IsoTokenTrayProps extends Omit<ObjectProps, 'size'> {
  tokens: string[]
  /** The token being read or written now: lifted and glowing. */
  active?: number
  /** Tokens from this index on are drawn faded. */
  dimFrom?: number
}

/** A tray of tokens laid along x, each a small tile with its text on top. */
export function IsoTokenTray({ x, y, z = 0, tone = 'violet', label, tokens, active = -1, dimFrom }: IsoTokenTrayProps) {
  const { project, unit } = useIso()
  const step = 0.95
  const W = tokens.length * step + 0.35
  const D = 1.2
  const fs = Math.min(12.5, Math.max(9.5, unit * 0.34))
  return (
    <g className="kit-iso-object kit-iso-tray">
      <IsoPlatform x={x} y={y} z={z} w={W} d={D} h={0.28} />
      {tokens.map((tok, i) => {
        const tx = x + 0.2 + i * step
        const lift = i === active ? 0.25 : 0
        const [cx, cy] = project([tx + 0.37, y + 0.6, z + 0.28 + 0.36 + lift])
        const dim = dimFrom !== undefined && i >= dimFrom
        return (
          <g key={i} className={`kit-iso-token${i === active ? ' is-active' : ''}${dim ? ' is-dim' : ''}`}>
            <IsoBox x={tx} y={y + 0.2} z={z + 0.28 + lift} w={0.75} d={0.8} h={0.36} tone={i === active ? 'green' : tone} round={3} shadow={false} />
            <text x={cx} y={cy + fs * 0.35} textAnchor="middle" className="kit-iso-token-text" style={{ fontSize: fs }}>
              {tok}
            </text>
          </g>
        )
      })}
      <Under at={[x + W, y + D, z]} label={label} />
    </g>
  )
}

export interface IsoModelProps extends Omit<ObjectProps, 'size'> {
  layers?: number
  w?: number
  d?: number
  /** Thickness of one layer and the gap between layers, in grid units. */
  layerH?: number
  gap?: number
  /** The layer working now (0 is the bottom). */
  active?: number
  /** A name beside each layer, bottom first. */
  names?: string[]
}

/** A model as a stack of layer slabs. */
export function IsoModel({ x, y, z = 0, tone = 'blue', label, layers = 4, w = 2.4, d = 2.4, layerH = 0.34, gap = 0.16, active = -1, names }: IsoModelProps) {
  const { project } = useIso()
  return (
    <g className="kit-iso-object kit-iso-model">
      {Array.from({ length: layers }, (_, k) => {
        const lz = z + k * (layerH + gap)
        const on = k === active
        const [nx, ny] = project([x + w, y, lz + layerH / 2])
        return (
          <g key={k} className={on ? 'kit-iso-layer is-active' : 'kit-iso-layer'}>
            <IsoBox x={x} y={y} z={lz} w={w} d={d} h={layerH} tone={on ? 'green' : tone} shadow={k === 0} />
            {names?.[k] && (
              <text x={nx + 10} y={ny + 4} className="kit-iso-sublabel">
                {names[k]}
              </text>
            )}
          </g>
        )
      })}
      <Under at={[x + w, y + d, z]} label={label} />
    </g>
  )
}
