import type { ReactNode } from 'react'
import '../../data/_shared/shared.css'
import './case.css'

import { Scene as KitScene } from '../../data/_shared/charts'

export { Bars, Chips, Source, Stat, StatRow, fmt, type BarItem } from '../../data/_shared/charts'

/** The kit scene with tighter spacing, so a case study's numbers fit beside its machine. */
export function Scene({ children }: { children: ReactNode }) {
  return <KitScene className="cs-scene">{children}</KitScene>
}

/** A horizontal bar split into parts, for data mixes. */
export function Stacked({ parts, label }: { parts: { label: string; value: number; tone: 'ink' | 'accent' | 'data' | 'mute'; text: string }[]; label: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  return (
    <div className="cs-stack-wrap">
      <div className="cs-stack" role="img" aria-label={label}>
        {parts.map(p => (
          <span key={p.label} className={`cs-stack-part tone-${p.tone}`} style={{ width: `${(p.value / total) * 100}%` }} />
        ))}
      </div>
      <ul className="cs-legend">
        {parts.map(p => (
          <li key={p.label}>
            <span className={`cs-swatch tone-${p.tone}`} />
            <span>
              {p.label}
              <span className="dm-bar-note">{p.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Steps in time order, for training stages and release histories. */
export function Timeline({ items, active, onSelect }: { items: { when: string; title: string; text: ReactNode }[]; active?: number; onSelect?: (i: number) => void }) {
  return (
    <ol className="cs-timeline">
      {items.map((it, i) => (
        <li key={it.title} className={i === active ? 'is-active' : undefined}>
          {onSelect ? (
            <button type="button" aria-pressed={i === active} onClick={() => onSelect(i)}>
              <span className="label">{it.when}</span>
              <b>{it.title}</b>
            </button>
          ) : (
            <>
              <span className="label">{it.when}</span>
              <b>{it.title}</b>
            </>
          )}
          <p>{it.text}</p>
        </li>
      ))}
    </ol>
  )
}
