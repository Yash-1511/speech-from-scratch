import './shared.css'

/**
 * Bars, Stat, StatRow, Source and Scene began here and now live in the kit.
 * The data (m06), case-study (m08) and ship (m10) lessons still import them
 * from this file. Chips and fmt are used only by those lessons.
 */
export { Bars, Scene, Source, Stat, StatRow, type BarItem } from '../../../ui'

export const fmt = (v: number, digits = 0) => v.toLocaleString('en-US', { maximumFractionDigits: digits }).replace(/,/g, ' ')

export function Chips({ items, label }: { items: { text: string; tone?: 'default' | 'accent' | 'data' | 'mute' | 'error' }[]; label: string }) {
  return (
    <ul className="dm-chips" aria-label={label}>
      {items.map(c => (
        <li key={c.text} className={`dm-chip tone-${c.tone ?? 'default'}`}>
          {c.text}
        </li>
      ))}
    </ul>
  )
}
