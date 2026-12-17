import { useId, type ReactNode } from 'react'

export interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  /** Text shown next to the label. Defaults to the number plus `unit`. */
  format?: (value: number) => string
  unit?: string
  /** Short help under the slider. */
  hint?: ReactNode
}

/** A native range input with its label and current value. Arrow keys work while it has focus. */
export function Slider({ label, value, min, max, step = 1, onChange, format, unit, hint }: SliderProps) {
  const id = useId()
  const text = format ? format(value) : `${value}${unit ? ` ${unit}` : ''}`
  return (
    <div className="kit-slider">
      <label htmlFor={id} className="kit-control-label">
        <span>{label}</span>
        <output htmlFor={id} className="kit-control-value">{text}</output>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        aria-valuetext={text}
        style={{ ['--kit-fill' as string]: `${max > min ? ((value - min) / (max - min)) * 100 : 0}%` }}
      />
      {hint && <p className="kit-hint">{hint}</p>}
    </div>
  )
}

export interface ToggleProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** An on/off switch. It is a button with aria-pressed, so it reads correctly with a screen reader. */
export function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <button type="button" className="kit-toggle" aria-pressed={checked} onClick={() => onChange(!checked)}>
      <span className="kit-toggle-track" aria-hidden="true">
        <span className="kit-toggle-thumb" />
      </span>
      <span>{label}</span>
    </button>
  )
}

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
}

export interface SegmentedProps<T extends string> {
  label: string
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
}

/** Pick one of a few options. Shown as a row of buttons. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const id = useId()
  return (
    <div className="kit-segmented">
      <span id={id} className="kit-control-label">{label}</span>
      <div role="radiogroup" aria-labelledby={id} className="kit-segmented-row">
        {options.map(o => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className="kit-segment" onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Lay controls out in a row under a figure. */
export function Controls({ children }: { children: ReactNode }) {
  return <div className="kit-controls">{children}</div>
}
