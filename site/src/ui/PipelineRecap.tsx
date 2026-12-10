import type { CSSProperties } from 'react'
import { Figure } from './Figure'
import { usePlayhead, useReducedMotion } from './hooks'
import { IsoPipeline } from './IsoPipeline'
import './figures.css'

export interface RecapStation {
  label: string
  sub: string
  text: string
}

export interface PipelineRecapProps {
  stations: RecapStation[]
  /** The station this lesson taught, drawn in the accent colour. */
  here: number
  stepIndex: number
  playing: boolean
  label: string
  caption: string
}

/**
 * The recap figure for a lesson: the course pipeline as a row of stations,
 * lit one after another, with one line about each station underneath.
 */
export function PipelineRecap({ stations, here, stepIndex, playing, label, caption }: PipelineRecapProps) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000, loop: true })
  const active = reduced ? -1 : Math.floor(t * stations.length)
  return (
    <div className="kit-recap">
      <Figure label={label} caption={caption}>
        <IsoPipeline
          stations={stations.map((s, i) => ({ ...s, tone: i === here ? 'accent' : 'paper' }))}
          active={active}
          sublabels
          gap={3.2}
          size={2.4}
          unit={22}
          height={190}
          origin={[62, 70]}
          label={`${label}: ${stations.map(s => s.label).join(', ')}.`}
        />
      </Figure>
      <ol className="kit-recap-stations" style={{ '--n': stations.length } as CSSProperties}>
        {stations.map((s, i) => (
          <li key={s.label} className={i === active || (active < 0 && i === here) ? 'is-active' : ''}>
            <span className="label">{s.label}</span> {s.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
