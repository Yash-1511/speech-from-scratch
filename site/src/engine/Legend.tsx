import { toneStyle } from './tone'
import type { LegendItem } from './types'

/** Keys for the figure's colours, bottom-left in the stage card. Each mark has a shape too, so colour is never the only cue. */
export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="stage-legend" aria-label="Legend">
      {items.map(item => (
        <li key={item.label} style={toneStyle(item.tone)}>
          <span className={`legend-mark is-${item.shape ?? 'dot'}`} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
