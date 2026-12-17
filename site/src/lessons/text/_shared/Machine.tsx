import { Scale } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { IsoBadge, IsoBlock, IsoDocument, IsoStage, IsoWire, Packets, type IsoTone, type Point3 } from '../../../ui'
import type { Rule } from './normalize'

/** What each rule does, short enough for a pill on its gate. */
export const RULE_SHORT: Record<string, string> = {
  abbrev: 'Dr. → Doctor',
  numbers: '5 → five',
  lower: 'Aa → aa',
  punct: '., → ␣',
  nfc: 'NFC',
  digits: '५ → 5',
  nukta: 'ज़ → ज',
}

const STEP = 1.9
const BOX = { w: 1.1, d: 1.1, h: 0.95 }
/** The two lanes ride side by side at two heights: the reference above, the transcripts below. */
const LANE_Z = { ref: 0.68, hyp: 0.3 }

/**
 * The normaliser as a machine: the reference (teal) and the transcripts (blue)
 * run side by side through the same row of rule gates, then into the scorer.
 * A gate that is on is violet and lit; off, it is grey and lets text through
 * unchanged. With `onToggle` each gate is a switch the learner can press.
 */
export function NormMachine({ rules, on, wer, onToggle, playing, stepKey, height = 170, label }: {
  rules: Rule[]
  on: Set<string>
  /** The word error rate shown on the scorer, as text. */
  wer: string
  onToggle?: (id: string) => void
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}) {
  // The gates stand in a row that runs straight right on screen: +x and -y together.
  const gates = rules.map((r, k) => ({ r, x: k * STEP, y: -k * STEP, ...BOX }))
  const n = rules.length
  const scorer = { x: n * STEP + 0.2, y: -n * STEP - 0.2, w: 1.4, d: 1.4, h: 1.2 }
  const docs = { ref: { x: -3, y: 0.5 }, hyp: { x: -3.4, y: 2.6 } }
  const ins = [...gates, scorer]
  const press = (id: string) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onToggle?.(id)
  }
  // Link k enters part k (a gate, or the scorer at the end) from the part before it.
  const link = (k: number) =>
    (['ref', 'hyp'] as const).map(which => {
      const z = LANE_Z[which]
      const to = ins[k]
      const from: Point3 = k === 0 ? [docs[which].x + 1.5, docs[which].y + 0.55, z] : [gates[k - 1].x + BOX.w, gates[k - 1].y + BOX.d / 2 + (which === 'ref' ? -0.2 : 0.2), z]
      const route = { from, to: [to.x + to.w / 2 + (which === 'ref' ? 0.2 : -0.2), to.y + to.d, z] as Point3, elbow: 'x' as const }
      const tone: IsoTone = which === 'ref' ? 'teal' : 'blue'
      return (
        <g key={`${k}-${which}`}>
          <IsoWire {...route} tone={tone} />
          <Packets {...route} tone={tone} shape="square" count={1} size={3.4} playing={playing} stepKey={stepKey} duration={1100} />
        </g>
      )
    })
  return (
    <IsoStage width={640} height={height} unit={30} fit pad={8} label={label}>
      <IsoDocument {...docs.ref} tone="teal" lines={5} />
      <IsoDocument {...docs.hyp} tone="blue" lines={5} pages={3} />
      {gates.map(g => {
        const lit = on.has(g.r.id)
        const block = <IsoBlock x={g.x} y={g.y} w={g.w} d={g.d} h={g.h} tone={lit ? 'violet' : 'sand'} active={lit} dim={!lit} />
        return (
          <g key={g.r.id}>
            {onToggle ? (
              <g className="txt-gate" role="switch" aria-checked={lit} aria-label={g.r.label} tabIndex={0} onClick={() => onToggle(g.r.id)} onKeyDown={press(g.r.id)}>
                {block}
              </g>
            ) : (
              block
            )}
          </g>
        )
      })}
      <IsoBlock {...scorer} tone="blue" icon={Scale} sublabel="score" />
      {ins.map((_, k) => link(k))}
      {gates.map(g => (
        <IsoBadge key={g.r.id} at={[g.x + g.w / 2, g.y + g.d / 2, g.h]} dy={-22} value={RULE_SHORT[g.r.id] ?? g.r.label} tone={on.has(g.r.id) ? 'violet' : undefined} size={11} />
      ))}
      <IsoBadge at={[scorer.x + scorer.w / 2, scorer.y + scorer.d / 2, scorer.h]} dy={-24} value={`WER ${wer}`} tone={parseFloat(wer) < 10 ? 'green' : 'orange'} />
    </IsoStage>
  )
}
