import { Fragment } from 'react'
import { IsoArrow, IsoBlock, IsoLabel, IsoStage } from '../ui'
import type { Station } from './types'

const GAP = 3.7
const SIZE = 2.3
const UNIT = 17

/** About as many 10.5 px mono characters as fit between two stations. */
const SUB_CHARS = 16

/** Greedy word wrap, so a long sublabel does not run into the next station's. */
function wrap(text: string, max: number) {
  const lines: string[] = []
  for (const word of text.split(' ').filter(Boolean)) {
    const last = lines[lines.length - 1]
    if (last !== undefined && last.length + 1 + word.length <= max) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

const at = <T,>(v: T[] | T | undefined, i: number, fallback: T): T => (Array.isArray(v) ? (v[Math.min(i, v.length - 1)] ?? fallback) : (v ?? fallback))

/**
 * The system as a row of stations. Stations not needed yet are faded, the ones
 * new at this size are lifted, and heights and counts, such as GPUs, grow with the stage.
 * Names sit under the blocks: "Tokenizer" or "Teacher ASR" is wider than a block's top face.
 */
export function Machine({ stations, stage, label }: { stations: Station[]; stage: number; label: string }) {
  const live = (s: Station) => stage >= s.from && (s.until === undefined || stage <= s.until)
  const height = 250
  const width = 120 + stations.length * GAP * 2 * UNIT * 0.866
  return (
    <IsoStage width={width} height={height} unit={UNIT} origin={[34, 150]} label={label}>
      {stations.slice(1).map((s, i) => (
        <IsoArrow key={s.id} from={[i * GAP + SIZE, -i * GAP + 0.4, 0.5]} to={[(i + 1) * GAP + 0.25, -(i + 1) * GAP + SIZE - 0.15, 0.5]} active={live(s) && live(stations[i])} dashed={!live(s) || !live(stations[i])} />
      ))}
      {stations.map((s, i) => {
        const on = live(s)
        const h = on ? at(s.h, stage, 1) : 0.5
        const n = on ? at(s.count, stage, 0) : 0
        const x = i * GAP
        const y = -i * GAP
        return (
          <Fragment key={s.id}>
            <IsoBlock x={x} y={y} w={SIZE} d={SIZE} h={h} active={on && stage === s.from && stage > 0} dim={!on} tone={s.tone} />
            <g className={`bp-name${on ? '' : ' is-dim'}`}>
              {[s.label, ...wrap(on ? at(s.sub, stage, '') : stage < s.from ? 'not yet' : 'replaced', SUB_CHARS)].map((line, k) => (
                <IsoLabel key={k} at={[x + SIZE, y + SIZE, -(16 + 13 * k) / UNIT]}>
                  {line}
                </IsoLabel>
              ))}
            </g>
            {n > 0 && (
              <IsoLabel at={[x + SIZE / 2, y + SIZE / 2, h + 1.6]} tone="accent">
                ×{n.toLocaleString('en-US').replace(/,/g, ' ')}
              </IsoLabel>
            )}
          </Fragment>
        )
      })}
    </IsoStage>
  )
}
