import { Scissors } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoCylinder, IsoDocument, IsoStage, IsoTokenTray, IsoWire, Packets, boxAnchor, usePlayhead, type IsoTone } from '../../../ui'

const SHOWN = 8
const DOC = { x: -2.4, y: 0.6 }
const CUT = { x: 0.4, y: -1.2, w: 1.3, d: 1.3, h: 1 }
const VOCAB = { x: -0.6, y: -3.2, r: 0.7, h: 1.3 }

/**
 * The tokenizer as a machine: text comes in on the left, the violet cutter
 * splits it using the vocabulary in the tank behind it, and the pieces land on
 * a tray, one tile per token. The tray holds the first eight; the pill counts
 * them all. A tile lifts in turn to show the model writes one token per step.
 */
export function TokenMachine({ tokens, kind, vocab, unknown = 0, text, trayTone = 'violet', playing, stepKey, height = 130, label }: {
  tokens: string[]
  /** The text going in, pinned on the sheet. */
  text?: string
  trayTone?: IsoTone
  /** What the cutter cuts by: "letters", "words", "30 merges". */
  kind: string
  vocab: number
  unknown?: number
  playing: boolean
  stepKey: unknown
  height?: number
  label: string
}) {
  const t = usePlayhead({ key: stepKey, playing, duration: 600 * Math.min(SHOWN, tokens.length), loop: true })
  const shown = tokens.slice(0, SHOWN).map(s => (s === ' ' ? '␣' : s === '<unk>' ? '?' : s))
  if (tokens.length > SHOWN) shown.push('…')
  const tray = { x: CUT.x + 3, y: CUT.y - 2.6, tokens: shown }
  const textIn = { from: IsoDocument.anchor(DOC, 'out'), to: boxAnchor(CUT, 'in', 0.45), elbow: 'x' as const }
  const piecesOut = { from: boxAnchor(CUT, 'out', 0.45), to: IsoTokenTray.anchor(tray, 'in'), elbow: 'x' as const }
  const lookup = { from: IsoCylinder.anchor(VOCAB, 'out', 0.4), to: boxAnchor(CUT, 'back-in', 0.4), elbow: 'x' as const }
  const active = Math.min(shown.length - 1, Math.floor(t * Math.min(SHOWN, tokens.length)))
  return (
    <IsoStage width={640} height={height} unit={30} fit pad={8} label={label}>
      <IsoCylinder {...VOCAB} tone="violet" rings={2} />
      <IsoWire {...lookup} tone="violet" dashed arrow="none" />
      <IsoDocument {...DOC} tone="blue" lines={4} label="text" />
      <IsoBlock {...CUT} tone="violet" icon={Scissors} sublabel={kind} active />
      <IsoTokenTray {...tray} tone={trayTone} active={active} />
      <IsoWire {...textIn} tone="blue" />
      <Packets {...textIn} tone="blue" shape="square" count={2} size={3.6} playing={playing} stepKey={stepKey} duration={1300} />
      <IsoWire {...piecesOut} tone="violet" />
      <Packets {...piecesOut} tone="violet" shape="square" count={2} size={3.6} playing={playing} stepKey={stepKey} duration={1300} />
      <IsoBadge at={[tray.x + (shown.length * 0.95) / 2, tray.y, 0.7]} dy={-22} value={`${tokens.length} tokens`} tone={trayTone} />
      <IsoBadge at={[VOCAB.x, VOCAB.y, VOCAB.h]} dy={-22} value={`vocabulary · ${vocab}`} tone="violet" />
      {text && <IsoBadge at={[DOC.x + 0.75, DOC.y + 0.55, 0.1]} dy={-26} value={`“${text}”`} />}
      {unknown > 0 && <IsoBadge at={[tray.x + shown.length * 0.95, tray.y + 0.6, 0.6]} dx={36} dy={-6} value={`${unknown} unknown`} tone="orange" />}
    </IsoStage>
  )
}
