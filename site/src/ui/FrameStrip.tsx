import { useMemo } from 'react'
import { HEAT_VARS, makeRamp, rampCss, textOnRamp } from './colors'
import { useCssVars } from './hooks'

export interface FrameCell {
  /** Text inside the cell, e.g. a letter or a frame number. */
  label?: string
  /** 0 to 1. Shades the cell on the heat ramp, e.g. loudness or probability. */
  value?: number
}

export interface FrameStripProps {
  frames: FrameCell[]
  /** Index of the current frame, drawn with an accent outline. */
  active?: number
  /** Frames from range[0] to range[1] inclusive are tinted, e.g. the frames one letter covers. */
  range?: [number, number]
  /** Makes cells buttons. Called with the index the learner picked. */
  onSelect?: (index: number) => void
  /** Cell width in pixels. */
  cellWidth?: number
  /** Text above the strip, e.g. "Frames (10 ms each)". */
  caption?: string
  /** Accessible description. */
  label: string
}

/** A row of frames or time steps: the grid that CTC and alignment lessons point at. */
export function FrameStrip({ frames, active, range, onSelect, cellWidth = 28, caption, label }: FrameStripProps) {
  const colors = useCssVars(HEAT_VARS)
  const lut = useMemo(() => makeRamp(HEAT_VARS.map(v => colors[v] || '#000')), [colors])
  return (
    <figure className="kit-frames" aria-label={label}>
      {caption && <figcaption className="kit-control-label">{caption}</figcaption>}
      <div className="kit-frames-row" role={onSelect ? 'group' : 'list'} aria-label={label}>
        {frames.map((f, i) => {
          const inRange = range && i >= range[0] && i <= range[1]
          const style = {
            width: cellWidth,
            background: f.value !== undefined ? rampCss(lut, f.value) : undefined,
            color: f.value !== undefined ? textOnRamp(lut, f.value) : undefined,
          }
          const cls = `kit-frame${i === active ? ' is-active' : ''}${inRange ? ' is-range' : ''}`
          const content = f.label ?? ''
          const name = `Frame ${i + 1}${f.label ? `: ${f.label}` : ''}`
          return onSelect ? (
            <button key={i} type="button" className={cls} style={style} aria-label={name} aria-pressed={i === active} onClick={() => onSelect(i)}>
              {content}
            </button>
          ) : (
            <span key={i} role="listitem" className={cls} style={style} aria-label={name}>
              {content}
            </span>
          )
        })}
      </div>
    </figure>
  )
}
