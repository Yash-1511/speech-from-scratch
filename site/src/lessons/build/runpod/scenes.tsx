import { Database, Laptop, Server } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoCylinder, IsoGpu, IsoPlatform, IsoWire, Packets, type IsoTone, type Point3 } from '../../../ui'
import { FitStage } from '../_shared/machines'
import { GPUS, price, usd, type Cloud, type Gpu } from '../_shared/prices'

export type Ending = 'forget' | 'stop' | 'terminate' | 'delete'

export const ENDINGS: { value: Ending; label: string }[] = [
  { value: 'forget', label: 'Forget it' },
  { value: 'stop', label: 'Stop' },
  { value: 'terminate', label: 'Terminate' },
  { value: 'delete', label: 'Delete volume' },
]

const BILLING: Record<Ending, string> = {
  forget: 'still billing: GPU and volume',
  stop: 'still billing: the volume only',
  terminate: 'still billing: the volume only',
  delete: 'still billing: nothing',
}

const VOL = { x: 0, y: 0, r: 1.3, h: 2 }
const POD = { x: 5.4, y: -5.4, w: 5.4, d: 2.4, h: 0.34 }
const POD_GPU = { x: POD.x + 1.9, y: POD.y + 0.3, z: POD.h, size: 1.3 }
const DISK = { x: POD.x + 0.3, y: POD.y + 1.2, z: POD.h, w: 1.3, d: 1, h: 0.6 }
const TALL = 5.2
const TOWER_R = 0.95

interface StopSceneProps {
  ending: Ending
  /** The forgotten pod, the capped pod and the volume, in dollars for the days on the slider. */
  forgotten: number
  capped: number
  volume: number
  hours: number
  playing: boolean
  stepKey: unknown
  spin: number
  label: string
}

/**
 * Three ways to end a pod, drawn on the pod itself: each one dims what it
 * kills. Beside it, three cost towers to scale for the days you forget it.
 */
export function StopScene({ ending, forgotten, capped, volume, hours, playing, stepKey, spin, label }: StopSceneProps) {
  const running = ending === 'forget'
  const podGone = ending === 'terminate' || ending === 'delete'
  const volumeGone = ending === 'delete'
  const heights = [TALL, Math.max(0.2, (TALL * capped) / forgotten), Math.max(0.2, (TALL * volume) / forgotten)]
  const towers: { name: string; value: number; tone: IsoTone }[] = [
    { name: `${hours} h`, value: forgotten, tone: 'orange' },
    { name: '12 h cap', value: capped, tone: 'blue' },
    { name: 'volume', value: volume, tone: 'sand' },
  ]
  // The three cost towers stand in a front row below the pod.
  const at = (i: number) => ({ x: POD.x + POD.w / 2 + 3.4 + i * 3.6, y: 6.6 - i * 3.6 })
  const toVolume = { from: [VOL.x + VOL.r, VOL.y + 0.2, 0.9] as Point3, to: [POD.x, POD.y + POD.d - 0.4, POD.h + 0.2] as Point3, elbow: 'x' as const }
  const toTower = { from: [POD.x + POD.w / 2, POD.y + POD.d, POD.h + 0.3] as Point3, to: [at(0).x - TOWER_R, at(0).y, 0.8] as Point3, elbow: 'y' as const }
  return (
    <FitStage width={640} height={420} unit={22} fit pad={8} label={label}>
      <IsoPlatform x={at(0).x - 1.4} y={at(2).y - 1.4} z={-0.2} w={at(2).x - at(0).x + 2.8} d={at(0).y - at(2).y + 2.8} h={0.2} tone="sand" />
      <IsoCylinder {...VOL} tone={volumeGone ? 'red' : 'blue'} rings={3} level={volumeGone ? 0.05 : 0.7} icon={Database} glow={!volumeGone && !running} dim={volumeGone} />
      <IsoWire {...toVolume} tone="green" arrow="both" dashed={volumeGone} />
      <g opacity={podGone ? 0.4 : 1}>
        <IsoPlatform {...POD} tone="sand">
          <IsoBlock {...DISK} tone={running ? 'amber' : 'red'} state={running ? undefined : 'fail'} icon={Server} shadow={false} />
          <g opacity={running ? 1 : 0.35}>
            <IsoGpu {...POD_GPU} busy={running} spin={spin} />
          </g>
        </IsoPlatform>
      </g>
      {running && <IsoWire {...toTower} tone="orange" active />}
      {running && <Packets {...toTower} tone="orange" count={4} size={4} playing={playing} stepKey={stepKey} duration={1500} />}
      {!volumeGone && <Packets {...toVolume} tone="green" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />}
      {towers.map((t, i) => {
        const { x, y } = at(i)
        return (
          <g key={t.name}>
            <IsoCylinder x={x} y={y} r={TOWER_R} h={heights[i]} tone={t.tone} rings={Math.max(0, Math.round(heights[i] * 2))} level={1} label={t.name} />
            <IsoBadge at={[x, y, heights[i]]} dy={-22} value={usd(t.value)} tone={t.tone === 'sand' ? undefined : t.tone} size={12} />
          </g>
        )
      })}
      <IsoBadge at={[POD.x + POD.w / 2, POD.y + POD.d / 2, 2.4]} dy={-30} value={BILLING[ending]} tone={running ? 'orange' : 'green'} size={12} />
      <IsoBadge at={[VOL.x, VOL.y, VOL.h]} dy={-24} value={volumeGone ? 'empty' : 'repo, data, runs'} tone={volumeGone ? 'red' : 'blue'} size={12} />
    </FitStage>
  )
}

interface ShelfSceneProps {
  gpu: Gpu
  cloud: Cloud
  onPick: (alias: string) => void
  playing: boolean
  stepKey: unknown
  spin: number
  label: string
}

const CARD_COLS = 3
const CARD_STEP = 4.6
const ROW_STEP = 4.6

const cardSize = (g: Gpu) => 0.85 + 0.7 * (g.vram / 80)

/**
 * The six GPUs on one shelf, each card as tall as its memory, with its price
 * pill on top. The chosen one glows and drops into the pod tray.
 */
export function GpuShelfScene({ gpu, cloud, onPick, playing, stepKey, spin, label }: ShelfSceneProps) {
  const spot = (i: number) => ({ x: (i % CARD_COLS) * CARD_STEP - Math.floor(i / CARD_COLS) * 0.4, y: -(i % CARD_COLS) * CARD_STEP + Math.floor(i / CARD_COLS) * ROW_STEP })
  const pod = { x: 14.6, y: -4.2, w: 5, d: 2.6, h: 0.34 }
  const chosen = { x: pod.x + 1.1, y: pod.y + 0.9, z: pod.h, size: cardSize(gpu) }
  const from = (() => {
    const p = spot(GPUS.indexOf(gpu))
    return [p.x + 2.3 * cardSize(gpu), p.y + 0.2, 0.5] as Point3
  })()
  const to = [pod.x, pod.y + pod.d, 0.5] as Point3
  return (
    <FitStage width={640} height={330} unit={22} fit pad={8} label={label}>
      <IsoPlatform x={-0.8} y={-9.8} w={13.4} d={11.6} h={0.22} tone="sand" />
      {GPUS.map((g, i) => {
        const s = spot(i)
        const on = g === gpu
        const p = price(g, cloud)
        return (
          <g
            key={g.alias}
            role="button"
            tabIndex={0}
            aria-label={`${g.name}, ${g.vram} GB, ${p.toFixed(2)} dollars an hour. ${on ? 'Selected.' : 'Select.'}`}
            aria-pressed={on}
            style={{ cursor: 'pointer' }}
            onClick={() => onPick(g.alias)}
            onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPick(g.alias))}
          >
            <g opacity={on ? 1 : 0.6}>
              <IsoGpu x={s.x} y={s.y} z={on ? 0.5 : 0.22} size={cardSize(g)} busy={on} spin={on ? spin : 0} />
            </g>
            <IsoBadge at={[s.x + 1.15 * cardSize(g), s.y + 0.2, 0.22 + 0.9 * cardSize(g)]} dy={-26} value={`${g.name.replace(' 80GB', '')} · $${p.toFixed(2)}/h`} tone={on ? 'green' : undefined} size={12} />
            <IsoBadge at={[s.x + 1.15 * cardSize(g), s.y + 0.4 * cardSize(g), 0.22]} dy={20} value={`${g.vram} GB`} tone={on ? 'green' : undefined} size={12} />
          </g>
        )
      })}
      <IsoWire from={from} to={to} elbow="x" tone="green" active />
      <Packets from={from} to={to} elbow="x" tone="green" count={3} size={4} playing={playing} stepKey={`${String(stepKey)}-${gpu.alias}`} duration={1500} />
      <IsoPlatform {...pod} tone="sand">
        <IsoGpu {...chosen} busy spin={spin} />
      </IsoPlatform>
      <IsoBadge at={[pod.x + pod.w / 2, pod.y + pod.d, 0]} dy={34} value={`pod · ${usd(price(gpu, cloud))} an hour`} tone="green" icon={Laptop} size={12} />
    </FitStage>
  )
}

interface CostSceneProps {
  gpu: Gpu
  count: number
  hours: number
  volumeGb: number
  gpuCost: number
  storage: number
  playing: boolean
  stepKey: unknown
  spin: number
  label: string
}

const BIG = 4500
const SLOT = 0.85

/**
 * The bill as a machine: N cards in the pod tray, the hours as a gauge, and a
 * coin stack whose height is the total, its GPU part green and its volume
 * part amber. The stack grows with the square root of the money so a 1 h run
 * and an 8 GPU week both fit.
 */
export function CostScene({ gpu, count, hours, volumeGb, gpuCost, storage, playing, stepKey, spin, label }: CostSceneProps) {
  const pod = { x: 5.8, y: -5.8, w: 6.6, d: 3.6, h: 0.34 }
  const vol = { x: 0, y: 0, r: 1.4, h: 2.4 }
  const total = gpuCost + storage
  const H = Math.max(0.9, 5.2 * Math.sqrt(total / BIG))
  const gpuH = Math.max(0.35, (H * gpuCost) / total)
  const volH = Math.max(0.2, H - gpuH)
  const stack = { x: 20, y: -11.4, r: 1.7 }
  const cols = count === 1 ? 1 : 2
  const size = 1.25
  const toPod = { from: [vol.x + vol.r, vol.y + 0.2, 0.9] as Point3, to: [pod.x, pod.y + pod.d - 0.5, pod.h + 0.2] as Point3, elbow: 'x' as const }
  const toStack = { from: [pod.x + pod.w, pod.y + 1.4, pod.h + 0.6] as Point3, to: [stack.x - stack.r, stack.y + 0.4, 0.7] as Point3, elbow: 'x' as const }
  return (
    <FitStage width={640} height={290} unit={22} fit pad={8} label={label}>
      <IsoPlatform x={-2.4} y={-2.4} z={-0.2} w={4.8} d={4.8} h={0.2} tone="blue" />
      <IsoPlatform x={stack.x - 2.4} y={stack.y - 2.4} z={-0.2} w={4.8} d={4.8} h={0.2} tone="amber" />
      <IsoCylinder {...vol} tone="blue" rings={3} level={Math.min(1, 0.15 + volumeGb / 560)} icon={Database} />
      <IsoWire {...toPod} tone="green" arrow="both" />
      <IsoPlatform {...pod} tone="sand">
        {Array.from({ length: count }, (_, i) => (
          <IsoGpu key={i} x={pod.x + 0.4 + (i % cols) * 3.1} y={pod.y + 0.3 + Math.floor(i / cols) * SLOT} z={pod.h} size={size} busy spin={spin} />
        ))}
      </IsoPlatform>
      <IsoWire {...toStack} tone="green" active />
      <IsoCylinder x={stack.x} y={stack.y} r={stack.r} h={gpuH} tone="green" rings={Math.round(gpuH * 3)} level={1} />
      <IsoCylinder x={stack.x} y={stack.y} z={gpuH} r={stack.r} h={volH} tone="amber" rings={Math.round(volH * 3)} level={1} label={`${gpu.name.replace(' 80GB', '')} · ${hours} h`} />
      <Packets {...toPod} tone="blue" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <Packets {...toStack} tone="green" count={Math.min(6, 2 + count)} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <IsoBadge at={[stack.x, stack.y, H]} dy={-62} leader value={`total ${usd(total)}`} tone="green" size={12} />
      <IsoBadge at={[stack.x + stack.r, stack.y, gpuH + volH * 0.5]} dx={70} dy={-44} leader value={`volume ${usd(storage)}`} tone="amber" size={12} />
      <IsoBadge at={[stack.x + stack.r, stack.y, gpuH * 0.5]} dx={70} dy={-12} leader value={`GPU time ${usd(gpuCost)}`} tone="green" size={12} />
      <IsoBadge at={[pod.x + 1, pod.y + pod.d, 0]} dx={-20} dy={34} value={`${count} × ${gpu.name.replace(' 80GB', '')} · ${hours} h`} tone="green" icon={Server} size={12} />
      <IsoBadge at={[vol.x, vol.y, vol.h]} dy={-24} value={`${volumeGb} GB volume`} tone="blue" size={12} />
    </FitStage>
  )
}
