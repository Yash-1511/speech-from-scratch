import type { CSSProperties } from 'react'
import { Figure, IsoArrow, IsoBlock, IsoStage, usePlayhead, useReducedMotion } from '../../../ui'

export interface Station {
  label: string
  sub: string
  text: string
}

/**
 * The recap figure for a lesson: stations in a row, lit one after another.
 * `here` marks the station this lesson taught, in the accent colour.
 */
export function PipelineRecap({ stations, here, stepIndex, playing, label, caption }: { stations: Station[]; here: number; stepIndex: number; playing: boolean; label: string; caption: string }) {
  const reduced = useReducedMotion()
  const t = usePlayhead({ key: stepIndex, playing, duration: 5000, loop: true })
  const active = reduced ? -1 : Math.floor(t * stations.length)
  // Moving +x and -y by the same amount moves straight right on screen, so the stations sit in a row.
  const GAP = 3.2
  const SIZE = 2.4
  const width = 110 + (stations.length - 1) * GAP * 22 * 1.732 + 60
  return (
    <div className="snd-scene" style={{ justifyContent: 'center', flex: 1 }}>
      <Figure label={label} caption={caption}>
        <IsoStage width={Math.round(width)} height={190} unit={22} origin={[62, 70]} grid={0} label={`${label}: ${stations.map(s => s.label).join(', ')}.`}>
          {stations.slice(1).map((_, i) => (
            <IsoArrow key={i} from={[i * GAP + SIZE, -i * GAP + 0.3, 0.5]} to={[(i + 1) * GAP + 0.3, -(i + 1) * GAP + SIZE, 0.5]} active={i + 1 === active} />
          ))}
          {stations.map((s, i) => (
            <IsoBlock key={s.label} x={i * GAP} y={-i * GAP} w={SIZE} d={SIZE} h={1} label={s.label} sublabel={s.sub} active={i === active} tone={i === here ? 'accent' : 'paper'} />
          ))}
        </IsoStage>
      </Figure>
      <ol className="snd-stations" style={{ '--n': stations.length } as CSSProperties}>
        {stations.map((s, i) => (
          <li key={s.label} className={i === active || (active < 0 && i === here) ? 'is-active' : ''}>
            <span className="label">{s.label}</span> {s.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
