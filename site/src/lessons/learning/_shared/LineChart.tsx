import type { ComponentProps } from 'react'
import { Legend as KitLegend } from '../../../ui'
import { LossChart, type Series as LossSeries } from './LossChart'

/*
 * The module's old chart API, kept only for src/practice. Lessons use
 * LossChart and the kit's Legend. Delete this file once practice does too.
 */

export interface Series extends Omit<LossSeries, 'tone'> {
  tone?: LossSeries['tone'] | 'muted'
}

const kitTone = (t: Series['tone']) => (t === 'muted' ? 'mute' : t)

export function LineChart({ series, ...rest }: Omit<ComponentProps<typeof LossChart>, 'series'> & { series: Series[] }) {
  return <LossChart series={series.map(s => ({ ...s, tone: kitTone(s.tone) }))} {...rest} />
}

export function Legend({ series }: { series: Series[] }) {
  return <KitLegend items={series.map(s => ({ label: s.label, tone: kitTone(s.tone) ?? 'accent', dashed: s.dashed }))} />
}
