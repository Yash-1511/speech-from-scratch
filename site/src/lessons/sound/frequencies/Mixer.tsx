import { AudioWaveform, ScanSearch, Sigma, X } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoCylinder, IsoStage, IsoWaveRibbon, IsoWire, Packets, boxAnchor, type Point3, type SinePart } from '../../../ui'

const GAP = 1.9
/** A generator's height is drawn to scale with its sine's amplitude. */
const gen = (x: number, y: number, amp: number) => ({ x, y, w: 1.1, d: 1.1, h: 0.3 + 0.9 * amp })

/**
 * Sines in, one sound out: a column of pink generators, each as tall as its
 * amplitude, feeds the blue Σ block, which prints their sum on a ribbon. With
 * `split` the machine runs backwards: the ribbon feeds the green FFT block,
 * which finds each sine again and sends it to its own generator.
 */
export function Mixer({ parts, shown = parts.length, split = false, found, sum, playing, stepKey, height = 170, label }: {
  parts: SinePart[]
  /** How many generators are switched on so far. */
  shown?: number
  split?: boolean
  /** The peaks the FFT found so far, one per generator (undefined while not found). */
  found?: (SinePart | undefined)[]
  /** The summed sound, printed on the ribbon. */
  sum: ArrayLike<number>
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}) {
  const hub = split ? { x: 1.6, y: -1.6, w: 1.4, d: 1.4, h: 1 } : { x: 3, y: -1.6, w: 1.4, d: 1.4, h: 1 }
  const ribbon = split ? { x: -3.4, y: -0.2, length: 3.4, depth: 1 } : { x: 5.6, y: -4.6, length: 3.4, depth: 1 }
  const gens = parts.map((p, k) => (split ? gen(4.4 + k * 2.7, -2.6 - k * 2.7, found?.[k]?.amp ?? p.amp) : gen(0, k * GAP, p.amp)))
  const on = (k: number) => (split ? !!found?.[k] : k < shown)
  const hubIn = boxAnchor(hub, 'in', 0.45)
  const hubOut = boxAnchor(hub, 'out', 0.45)
  const feed = split ? { from: IsoWaveRibbon.anchor(ribbon, 'out'), to: hubIn, elbow: 'x' as const } : { from: hubOut, to: IsoWaveRibbon.anchor(ribbon, 'in'), elbow: 'x' as const }
  const routes = gens.map(g => {
    const z = 0.3
    if (!split) return { from: [g.x + g.w, g.y + g.d / 2, z] as Point3, to: [hubIn[0], hubIn[1], z] as Point3, elbow: 'x' as const }
    // Out of the FFT along one bus, then up into each generator.
    return { from: [hubOut[0], hubOut[1], z] as Point3, to: boxAnchor(g, 'in', 0.3), elbow: 'x' as const }
  })
  const wires = routes.map((r, k) => <IsoWire key={k} {...r} tone="pink" dim={!on(k)} />)
  const packets = routes.map((r, k) => (on(k) ? <Packets key={k} {...r} tone="pink" count={2} playing={playing} stepKey={stepKey} duration={1600} /> : null))
  return (
    <IsoStage width={640} height={height} unit={split ? 21 : 23} fit pad={8} label={label}>
      {split && <IsoWaveRibbon {...ribbon} samples={Array.from(sum)} />}
      {gens.map((g, k) => (
        <IsoBlock key={k} {...g} tone="pink" icon={AudioWaveform} active={on(k)} dim={!on(k)} />
      ))}
      <IsoBlock {...hub} tone={split ? 'green' : 'blue'} icon={split ? ScanSearch : Sigma} sublabel={split ? 'FFT' : 'add'} />
      {!split && <IsoWaveRibbon {...ribbon} samples={Array.from(sum)} label="the sum" />}
      {wires}
      <IsoWire {...feed} tone="blue" />
      <Packets {...feed} tone="blue" shape="square" count={4} size={3.6} playing={playing} stepKey={stepKey} duration={1600} />
      {packets}
      {split && <IsoBadge at={[ribbon.x, ribbon.y + ribbon.depth / 2, 0.2]} dx={-52} dy={-6} value="your sound" />}
      {gens.map((g, k) => {
        const f = split ? found?.[k] : parts[k]
        const text = f ? `${Math.round(f.freq)} Hz · ${f.amp.toFixed(2)}` : 'searching…'
        return <IsoBadge key={k} at={split ? [g.x + g.w / 2, g.y + g.d / 2, g.h] : [g.x, g.y + g.d, g.h / 2]} dx={split ? 0 : -66} dy={split ? -24 : 0} value={text} tone={on(k) ? 'pink' : undefined} size={12} />
      })}
    </IsoStage>
  )
}

/**
 * The test for one frequency as a machine: your sound and a pink test sine
 * go into the × block; their product drains into a green tank whose level is
 * the average. `score` undefined shows the tank closed, for the predict step.
 */
export function ProbeMachine({ sound, probe, score, max, match = false, playing, stepKey, height = 150 }: {
  sound: ArrayLike<number>
  /** The test sine sits on one of the sound's sines. */
  match?: boolean
  probe: number
  score?: number
  max: number
  playing: boolean
  stepKey: unknown
  height?: number
}) {
  const ribbon = { x: -5.4, y: 3.8, length: 3, depth: 1 }
  const mult = { x: 1.2, y: -0.6, w: 1.4, d: 1.4, h: 1 }
  const test = { x: -1.6, y: mult.y + 0.15, w: 1.1, d: 1.1, h: 0.9 }
  const tank = { x: 6.8, y: -4.4, r: 0.8, h: 1.6 }
  const soundIn = { from: IsoWaveRibbon.anchor(ribbon, 'out'), to: boxAnchor(mult, 'in', 0.45), elbow: 'x' as const }
  const testIn = { from: boxAnchor(test, 'out', 0.45), to: [mult.x + 0.1, test.y + test.d / 2, test.h * 0.45] as Point3 }
  const product = { from: boxAnchor(mult, 'out', 0.45), to: IsoCylinder.anchor(tank, 'in', 0.4), elbow: 'x' as const }
  const level = score === undefined ? 0 : Math.min(1, score / max)
  return (
    <IsoStage width={640} height={height} unit={23} fit pad={8} label={score === undefined ? `Your sound and a ${probe} hertz test sine go into a multiplier. The tank of the average is still closed.` : `Your sound and a ${probe} hertz test sine are multiplied; the average of the product, ${score.toFixed(2)}, fills the green tank.`}>
      <IsoWire {...testIn} tone="pink" />
      <Packets {...testIn} tone="pink" count={2} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoBlock {...test} tone="pink" icon={AudioWaveform} active />
      <IsoWaveRibbon {...ribbon} samples={Array.from(sound)} label="your sound" />
      <IsoBlock {...mult} tone="blue" icon={X} sublabel="multiply" />
      <IsoCylinder {...tank} tone="green" level={level} label="average" glow={match} />
      <IsoWire {...soundIn} tone="blue" />
      <Packets {...soundIn} tone="blue" shape="square" count={3} size={3.6} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoWire {...product} tone="blue" />
      <Packets {...product} tone="blue" shape="square" count={3} size={3.6} playing={playing} stepKey={stepKey} duration={1400} />
      <IsoBadge at={[test.x + test.w / 2, test.y + test.d / 2, test.h]} dy={-22} value={`test ${probe} Hz`} tone="pink" />
      <IsoBadge at={[tank.x, tank.y, tank.h]} dy={-30} value={score === undefined ? 'average ?' : `${match ? 'match' : 'no match'} · ${score.toFixed(2)}`} tone={match ? 'green' : undefined} />
    </IsoStage>
  )
}
