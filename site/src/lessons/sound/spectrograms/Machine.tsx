import { Brain, ScanSearch } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoBounds, IsoBox, IsoSpecTile, IsoStage, IsoWaveRibbon, IsoWire, Packets, boxAnchor, type Point3 } from '../../../ui'

// Every part's centre sits near x + y = 3, so the row reads straight across the stage.
const RIB = { x: 0, y: 0, length: 5, depth: 1.1 }
const FFT = { x: 5.4, y: -3.2, w: 1.4, d: 1.4, h: 1.2 }
const TILE = { x: 7.6, y: -6.6, w: 3.4, d: 2 }
const MEL = { x: 11.6, y: -9.4, w: 1.5, d: 1.5, h: 1 }

/**
 * The spectrogram machine: a blue window slides along the sound ribbon, the FFT
 * block turns each window into one column, and the tile on the right fills in
 * column by column. `upto` says how far the machine is built: 'fft' stops at the
 * FFT block, 'stack' adds the tile, 'mel' adds the log-mel block after it.
 */
export function StftMachine({ samples, at, upto, tile, progress = 1, playing, stepKey, height = 150, label }: {
  /** The sound's peaks, for the ribbon. */
  samples: number[]
  /** Where the window starts, 0 to 1 along the sound. */
  at: number
  upto: 'fft' | 'stack' | 'mel'
  /** The spectrogram as a [time][frequency] grid of 0 to 1. */
  tile?: number[][]
  /** How many columns are filled in, 0 to 1. */
  progress?: number
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}) {
  const wx = RIB.x + 0.06 * RIB.length + at * 0.88 * RIB.length - 0.2
  const win = { x: wx, y: RIB.y - 0.08, z: 0.16, w: 0.4, d: RIB.depth + 0.16, h: 0.42 }
  const z = 1
  const toFft: { from: Point3; to: Point3; points: Point3[] } = {
    from: [wx + 0.2, RIB.depth / 2, 0.58],
    to: boxAnchor(FFT, 'in', 0.8),
    points: [[wx + 0.2, RIB.depth / 2, 0.58], [wx + 0.2, RIB.depth / 2, z], [FFT.x + FFT.w / 2, RIB.depth / 2, z], boxAnchor(FFT, 'in', 0.8)],
  }
  const toTile = { from: boxAnchor(FFT, 'out', 0.45), to: IsoSpecTile.anchor(TILE, 'in'), elbow: 'x' as const }
  const toMel = { from: IsoSpecTile.anchor(TILE, 'out'), to: boxAnchor(MEL, 'in', 0.45), elbow: 'x' as const }
  return (
    <IsoStage width={640} height={height} unit={21} fit pad={8} label={label}>
      <IsoBounds points={[[RIB.x, RIB.y + RIB.depth, 0], [RIB.x, RIB.y, 1.6], [RIB.x + RIB.length, RIB.y + RIB.depth, 0], upto === 'mel' ? [MEL.x + MEL.w, MEL.y, 1.6] : [TILE.x + TILE.w, TILE.y, 1.2], [TILE.x + TILE.w, TILE.y + TILE.d, 0]]} pad={26} />
      <IsoWaveRibbon {...RIB} samples={samples} label="the sound" />
      <g className="sg-window">
        <IsoBox {...win} tone="blue" round={3} shadow={false} />
      </g>
      <IsoBlock {...FFT} tone="green" icon={ScanSearch} sublabel="FFT" />
      <IsoSpecTile {...TILE} data={tile} progress={upto === 'fft' ? 0 : progress} label={upto === 'fft' ? 'spectrogram, next' : 'spectrogram'} />
      {upto === 'mel' && <IsoBlock {...MEL} tone="blue" icon={Brain} sublabel="log-mel · 80" />}
      <IsoWire {...toFft} tone="blue" />
      <Packets {...toFft} tone="blue" shape="square" count={3} size={3.6} playing={playing} stepKey={stepKey} duration={1500} />
      {upto !== 'fft' && <IsoWire {...toTile} tone="amber" />}
      {upto !== 'fft' && <Packets {...toTile} tone="amber" shape="square" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />}
      {upto === 'mel' && <IsoWire {...toMel} tone="amber" />}
      {upto === 'mel' && <Packets {...toMel} tone="amber" shape="square" count={2} size={4} playing={playing} stepKey={stepKey} duration={1500} />}
      <IsoBadge at={[wx + 0.2, RIB.y, 0.58]} dx={-46} dy={-24} value="25 ms · 400 samples" tone="blue" leader />
      <IsoBadge at={[FFT.x + FFT.w / 2, FFT.y + FFT.d / 2, FFT.h]} dy={-22} value="257 bins" tone="green" />
      {upto !== 'fft' && <IsoBadge at={[TILE.x + TILE.w / 2, TILE.y + TILE.d / 2, 0.2]} dy={-34} value="100 columns / s" tone="amber" />}
    </IsoStage>
  )
}
