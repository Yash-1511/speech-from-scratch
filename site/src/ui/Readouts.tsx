export interface ReadoutItem {
  id?: string
  label: string
  value: string | number
  unit?: string
}

/** Format a number with thin-space thousands, e.g. 16000 → "16 000". */
export function formatNumber(v: number, digits = 0) {
  const fixed = v.toFixed(digits)
  const [int, frac] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return frac ? `${grouped}.${frac}` : grouped
}

/** A row of labelled live numbers. The unit is shown only next to numbers, so a placeholder such as '—' stands alone. The engine shows the lesson's readouts above the stage with this. */
export function Readouts({ items, highlight = [] }: { items: ReadoutItem[]; highlight?: string[] }) {
  return (
    <dl className="kit-readouts">
      {items.map(r => (
        <div key={r.id ?? r.label} className={`kit-readout${r.id && highlight.includes(r.id) ? ' is-changed' : ''}`}>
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
