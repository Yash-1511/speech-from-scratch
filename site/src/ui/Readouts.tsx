import { toneStyle } from '../engine/tone'
import type { Tone } from '../engine/types'

export interface ReadoutItem {
  id?: string
  label: string
  value: string | number
  unit?: string
  /** The chip's bar colour. Defaults by position: blue, amber, green, violet. */
  tone?: Tone
}

/** Readout tones by position when a readout sets none. */
export const READOUT_TONES: Tone[] = ['blue', 'amber', 'green', 'violet']

/** Format a number with thin-space thousands, e.g. 16000 → "16 000". */
export function formatNumber(v: number, digits = 0) {
  const fixed = v.toFixed(digits)
  const [int, frac] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return frac ? `${grouped}.${frac}` : grouped
}

/**
 * Labelled live numbers: each a chip with the label over the value and a bar in
 * its tone; a highlighted value turns that tone's ink. The unit is shown only
 * next to numbers, so a placeholder such as '—' stands alone. The engine shows
 * the lesson's readouts at the top left of the stage with this.
 */
export function Readouts({ items, highlight = [] }: { items: ReadoutItem[]; highlight?: string[] }) {
  return (
    <dl className="kit-readouts">
      {items.map((r, i) => (
        <div key={r.id ?? r.label} className={`kit-readout${r.id && highlight.includes(r.id) ? ' is-changed' : ''}`} style={toneStyle(r.tone ?? READOUT_TONES[i % READOUT_TONES.length])}>
          <dt>{r.label}</dt>
          <dd>
            {typeof r.value === 'number' ? formatNumber(r.value, Number.isInteger(r.value) ? 0 : 1) : r.value}
            {r.unit && typeof r.value === 'number' && <span className="kit-readout-unit"> {r.unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
