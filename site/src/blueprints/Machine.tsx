import { Fragment } from 'react'
import { IsoBadge, IsoBlock, IsoStage, IsoWire, Packets, useIso, type Point3 } from '../ui'
import type { Station } from './types'

const GAP = 4.2
const SIZE = 2.4
const UNIT = 20
/** Wires run low between blocks, so they meet every block whatever its height. */
const WIRE_Z = 0.3

/** About as many 11 px mono characters as fit between two stations. */
const SUB_CHARS = 18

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

/** The lines under a station's name pill: what it is at this size, or "not yet" / "replaced". */
function Sub({ at: point, lines, dim }: { at: Point3; lines: string[]; dim: boolean }) {
  const { project } = useIso()
  const [x, y] = project(point)
  return (
    <text x={x} y={y + 50} textAnchor="middle" className={`kit-iso-sublabel bp-sub${dim ? ' is-dim' : ''}`}>
      {lines.map((line, k) => (
        <tspan key={k} x={x} dy={k ? 13 : 0}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

/**
 * The system as a row of stations. Stations not needed yet are faded, the ones
 * new at this size are lifted, and heights and counts, such as GPUs, grow with the stage.
 * Each block carries its icon on top; its name sits in a pill underneath, because
 * "Teacher ASR" or "Result cache" is wider than a block's top face.
 */
export function Machine({ stations, stage, label }: { stations: Station[]; stage: number; label: string }) {
  const live = (s: Station) => stage >= s.from && (s.until === undefined || stage <= s.until)
  const step = GAP * 2 * UNIT * Math.cos(Math.PI / 6)
  const width = 200 + (stations.length - 1) * step
  return (
    <IsoStage width={width} height={300} unit={UNIT} origin={[90, 170]} fit pad={14} label={label}>
      {stations.slice(1).map((s, i) => {
        const from: Point3 = [i * GAP + SIZE, -i * GAP + SIZE / 2, WIRE_Z]
        const to: Point3 = [(i + 1) * GAP + SIZE / 2, -(i + 1) * GAP + SIZE, WIRE_Z]
        const on = live(s) && live(stations[i])
        return (
          <Fragment key={s.id}>
            <IsoWire from={from} to={to} elbow="x" dashed={!on} dim={!on} />
            {on && <Packets from={from} to={to} elbow="x" count={2} tone={stations[i].tone ?? 'blue'} stepKey={stage} duration={2000} />}
          </Fragment>
        )
      })}
      {stations.map((s, i) => {
        const on = live(s)
        const h = on ? at(s.h, stage, 1) : 0.5
        const n = on ? at(s.count, stage, 0) : 0
        const x = i * GAP
        const y = -i * GAP
        const sub = on ? at(s.sub, stage, '') : stage < s.from ? 'not yet' : 'replaced'
        return (
          <Fragment key={s.id}>
            <IsoBlock x={x} y={y} w={SIZE} d={SIZE} h={h} face="top" icon={s.icon} active={on && stage === s.from && stage > 0} dim={!on} tone={on ? (s.tone ?? 'sand') : 'sand'} />
            <g className={`bp-name${on ? '' : ' is-dim'}`}>
              <IsoBadge at={[x + SIZE, y + SIZE, 0]} dy={24} value={s.label} tone={on ? s.tone : undefined} size={12} />
            </g>
            <Sub at={[x + SIZE, y + SIZE, 0]} lines={wrap(sub, SUB_CHARS)} dim={!on} />
            {n > 0 && <IsoBadge at={[x + SIZE / 2, y + SIZE / 2, h]} dy={-22} value={`×${n.toLocaleString('en-US').replace(/,/g, ' ')}`} tone="green" leader />}
          </Fragment>
        )
      })}
    </IsoStage>
  )
}
