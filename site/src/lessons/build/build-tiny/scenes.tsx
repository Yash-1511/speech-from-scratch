import { IsoBadge, IsoBlock, IsoPlatform, IsoTokenTray, IsoWire, Packets, type IsoTone, type Point3 } from '../../../ui'
import { FitStage } from '../_shared/machines'

const COLS = 10
const PITCH = 1.12
const ROW = 1.5
const BLANK = '∅'

interface CtcSceneProps {
  /** The model's best symbol for each frame: '' is the blank. */
  frames: string[]
  /** How many frames have arrived. */
  shown: number
  active: number
  onSelect: (i: number) => void
  trained: boolean
  /** The text after merging repeats and dropping blanks, up to the active frame. */
  text: string
  playing: boolean
  stepKey: unknown
  label: string
}

const at = (i: number) => ({ x: (i % COLS) * PITCH, y: Math.floor(i / COLS) * ROW })

/**
 * The model's output frames as a tray of tiles, one per 40 ms: blanks in sand,
 * letters in pink, a letter that repeats its neighbour in amber. Click a tile
 * to read the text up to it; below the tray, the merged text sits in a token
 * tray, with the blanks gone and the repeats merged.
 */
export function CtcScene({ frames, shown, active, onSelect, trained, text, playing, stepKey, label }: CtcSceneProps) {
  const rows = Math.ceil(frames.length / COLS)
  const tokens = text.trim() ? text.split('') : ['…']
  const tray = { x: 0.4, y: rows * ROW + 1 }
  const from = at(Math.min(active, frames.length - 1))
  const route = { from: [from.x + 0.45, from.y + 1, 0.4] as Point3, to: [tray.x + 1.2, tray.y, 0.3] as Point3, elbow: 'y' as const }
  return (
    <FitStage width={640} height={370} unit={22} fit pad={8} label={label}>
      <IsoPlatform x={-0.4} y={-0.4} w={COLS * PITCH + 0.2} d={rows * ROW + 0.2} z={-0.2} h={0.2} tone="sand" />
      {frames.map((f, i) => {
        const p = at(i)
        const prev = i > 0 ? frames[i - 1] : null
        const tone: IsoTone = i >= shown ? 'sand' : f === '' ? 'sand' : f === prev ? 'amber' : trained ? 'pink' : 'orange'
        const symbol = f === '' ? BLANK : f === ' ' ? '␣' : f
        return (
          <g
            key={i}
            role="button"
            tabIndex={0}
            aria-label={`Frame ${i + 1}: ${f === '' ? 'blank' : f === ' ' ? 'space' : f}`}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelect(i)}
            onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(i))}
          >
            <g opacity={i < shown ? 1 : 0.35}>
              <IsoBlock x={p.x} y={p.y} w={0.95} d={0.95} h={f === '' ? 0.25 : 0.5} tone={tone} label={symbol} face="top" active={i === active} shadow={false} />
            </g>
          </g>
        )
      })}
      <IsoWire {...route} tone="pink" />
      <Packets {...route} tone={trained ? 'pink' : 'orange'} count={3} size={4} playing={playing} stepKey={`${String(stepKey)}-${active}`} duration={1400} />
      <IsoTokenTray {...tray} tokens={tokens} tone={trained ? 'blue' : 'orange'} active={tokens.length - 1} />
      <IsoBadge at={[at(0).x, at(0).y, 0.5]} dy={-26} value={`${frames.length} frames · 40 ms each`} size={12} />
      <IsoBadge at={[at(COLS - 1).x, at(COLS - 1).y, 0.5]} dy={-26} value="merge repeats, drop blanks" tone="green" size={12} />
      <IsoBadge at={[tray.x, tray.y, 0]} dx={-4} dy={46} value={trained ? 'the text so far' : 'the text so far · untrained'} tone={trained ? 'blue' : 'orange'} size={12} />
    </FitStage>
  )
}
