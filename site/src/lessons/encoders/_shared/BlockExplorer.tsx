import type { ReactNode } from 'react'
import { Controls, Segmented, Slider, formatNumber, type PipelineStation } from '../../../ui'
import { BlockMachine } from './machines'
import { MODEL_SIZES, formatParams, type SizeConfig, type SizeName } from './params'

export interface ExplorerStation extends PipelineStation {
  what: ReactNode
  shape: (c: SizeConfig) => string
  params: (c: SizeConfig) => number
}

export interface BlockExplorerProps {
  stations: ExplorerStation[]
  skips: [number, number][]
  at: number
  setAt: (i: number) => void
  size: SizeName
  setSize: (s: SizeName) => void
  layers: number
  setLayers: (n: number) => void
  playing: boolean
  stepKey: unknown
  stack?: boolean
  label: string
}

/** Step a data packet through one block by hand, and read each station's job, shape and parameter count. */
export function BlockExplorer({ stations, skips, at, setAt, size, setSize, layers, setLayers, playing, stepKey, stack, label }: BlockExplorerProps) {
  const c = MODEL_SIZES[size]
  const s = stations[at]
  const blockParams = stations.reduce((sum, st) => sum + st.params(c), 0)
  const share = blockParams > 0 ? Math.round((s.params(c) / blockParams) * 100) : 0
  return (
    <div className="fx-scene">
      <BlockMachine stack={stack} stations={stations} active={at} skips={skips} packet={at} badge={s.label} playing={playing} stepKey={stepKey} height={stack ? 180 : 126} label={label} />
      <div className="fx-row">
        <div className="fx-panel" aria-live="polite">
          <h3>
            {at + 1}. {s.sub ?? s.label}
          </h3>
          <p>{s.what}</p>
          <p className="fx-shape">
            shape {s.shape(c)} · parameters {formatNumber(s.params(c))}
            {s.params(c) > 0 && ` · ${share < 1 ? 'under 1' : share}% of the block`}
          </p>
          <div className="fx-buttons">
            <button type="button" className="kit-btn" onClick={() => setAt(Math.max(0, at - 1))} disabled={at === 0}>
              ← Back
            </button>
            <button type="button" className="kit-btn" onClick={() => setAt(Math.min(stations.length - 1, at + 1))} disabled={at === stations.length - 1}>
              Next station →
            </button>
          </div>
        </div>
        <Controls>
          <Segmented
            label="sfs size"
            value={size}
            onChange={setSize}
            options={(Object.keys(MODEL_SIZES) as SizeName[]).map(k => ({ value: k, label: `${k} · d ${MODEL_SIZES[k].d}` }))}
          />
          <Slider label="Blocks stacked" min={1} max={24} value={layers} onChange={setLayers} hint={`One block: ${formatParams(blockParams)} parameters.`} />
        </Controls>
      </div>
    </div>
  )
}
