import './figures.css'

export interface BarPart {
  id: string
  label: string
  value: number
  tone: 'accent' | 'data' | 'ink' | 'mute' | 'heat'
}

export interface StackBarProps {
  parts: BarPart[]
  /** Where the dashed limit line sits, e.g. the GPU's memory. */
  capacity: number
  format: (v: number) => string
  capacityLabel: string
  label: string
}

/** A horizontal stacked bar against a capacity. Parts past the capacity are drawn as overflow. */
export function StackBar({ parts, capacity, format, capacityLabel, label }: StackBarProps) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  const scale = Math.max(capacity, total)
  let at = 0
  return (
    <div className="kit-stack" role="img" aria-label={label}>
      <div className="kit-stack-track">
        {parts.map(p => {
          const left = (at / scale) * 100
          const width = (p.value / scale) * 100
          at += p.value
          return (
            <div key={p.id} className={`kit-stack-part tone-${p.tone}`} style={{ left: `${left}%`, width: `${width}%` }} title={`${p.label}: ${format(p.value)}`}>
              {width > 9 && <span>{p.label}</span>}
            </div>
          )
        })}
        <div className={`kit-stack-cap${total > capacity ? ' is-over' : ''}`} style={{ left: `${(capacity / scale) * 100}%` }}>
          <span>{capacityLabel}</span>
        </div>
      </div>
      <ul className="kit-legend">
        {parts.map(p => (
          <li key={p.id}>
            <span className={`kit-swatch tone-${p.tone}`} aria-hidden="true" />
            {p.label} <span className="tabular">{format(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
