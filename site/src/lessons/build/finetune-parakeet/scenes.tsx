import { Database, Funnel, Trash2 } from 'lucide-react'
import { IsoBadge, IsoBlock, IsoCylinder, IsoModel, IsoPlatform, IsoTokenTray, IsoWire, Packets, boxAnchor, type IsoTone, type Point3 } from '../../../ui'
import { FitStage, type MixSource } from '../_shared/machines'

const HOPPER = { x: 6, y: -9, w: 3, d: 3, h: 1.3 }
const MODEL = { x: 10.6, y: -13.6, layers: 4, w: 2.4, d: 2.4, layerH: 0.5, gap: 0.2 }

/** A drum at screen column `col` (0 or 1) and row `row`, fanned around the hopper. */
const fan = (i: number, n: number) => {
  const cols = n <= 3 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)]
  const col = i < cols[0] ? 0 : 1
  const k = col === 0 ? i : i - cols[0]
  const inCol = cols[col] ?? n
  const a = col === 0 ? 1 : 8.4
  const b = (k - (inCol - 1) / 2) * 7
  return { x: (a + b) / 2, y: (b - a) / 2 }
}

/**
 * The training mix as a hopper: each source is a drum around it, as tall as
 * its hours, sending clips down its own wire at the rate of its share. The
 * hopper feeds the model.
 */
export function HopperScene({ sources, playing, stepKey, label }: { sources: MixSource[]; playing: boolean; stepKey: unknown; label: string }) {
  const most = Math.max(...sources.map(s => s.hours ?? 0))
  const into = boxAnchor(HOPPER, 'in', 0.5)
  const toModel = { from: boxAnchor(HOPPER, 'out'), to: IsoModel.anchor(MODEL, 'in'), elbow: 'x' as const }
  return (
    <FitStage width={640} height={370} unit={20} fit pad={8} label={label}>
      {sources.map((s, i) => {
        const p = fan(i, sources.length)
        const route = { from: [p.x, p.y, 0.5] as Point3, to: into }
        return (
          <g key={s.label}>
            <IsoWire {...route} tone={s.tone} arrow="end" />
            <Packets {...route} tone={s.tone} count={Math.max(1, Math.round(s.share * 8))} size={4} playing={playing} stepKey={stepKey} duration={1500} />
          </g>
        )
      })}
      <IsoBlock {...HOPPER} tone="green" icon={Funnel} sublabel="mix" />
      <IsoWire {...toModel} tone="green" />
      <Packets {...toModel} tone="green" count={4} size={4} playing={playing} stepKey={stepKey} duration={1500} />
      <IsoModel {...MODEL} tone="blue" label="Parakeet" />
      {sources.map((s, i) => {
        const p = fan(i, sources.length)
        const r = 0.85 + 0.5 * Math.sqrt(s.hours === undefined ? s.share : s.hours / most)
        const h = 0.9 + r * 1.5
        return (
          <g key={s.label}>
            <IsoCylinder x={p.x} y={p.y} r={r} h={h} tone={s.tone} rings={2} level={0.7} icon={Database} />
            <IsoBadge at={[p.x, p.y, h]} dy={-24} value={`${s.label} ${(s.share * 100).toFixed(0)}%`} tone={s.tone === 'sand' ? undefined : s.tone} size={12} />
          </g>
        )
      })}
    </FitStage>
  )
}

const OLD_ROWS = 8
const NEW_ROWS = 4
const SLAB = { w: 5, d: 1.8, h: 0.66, gap: 0.14 }

interface RowsSceneProps {
  /** How the new rows start: a lowered copy of <unk>, or zeros plus a bias. */
  init: 'unk' | 'zero'
  playing: boolean
  stepKey: unknown
  label: string
}

/** One frame of scores, made up: the right token, the blank, and a new Hindi piece. */
const SCORES = (init: 'unk' | 'zero') => [
  { name: '▁the', text: '3.1', value: 3.1, tone: 'pink' as IsoTone },
  { name: 'blank', text: '2.6', value: 2.6, tone: 'sand' as IsoTone },
  { name: 'new Hindi piece', text: init === 'unk' ? '0.4 · loses' : '3.4 · wins', value: init === 'unk' ? 0.4 : 3.4, tone: (init === 'unk' ? 'blue' : 'orange') as IsoTone },
]

/**
 * The joint's output rows as a deck of slabs: old rows in sand, the <unk> row
 * in amber, four new rows in blue on top. The new rows either copy the <unk>
 * row (packets run up a bracket) or start flat. Beside the deck, the three
 * scores of one frame stand on a baseline cut at 2.0.
 */
export function RowsScene({ init, playing, stepKey, label }: RowsSceneProps) {
  const z = (i: number) => i * (SLAB.h + SLAB.gap)
  const unkAt = OLD_ROWS - 1
  const yc = SLAB.d / 2
  const bracket = [[SLAB.w, yc, z(unkAt) + SLAB.h / 2], [SLAB.w + 1.4, yc, z(unkAt) + SLAB.h / 2], [SLAB.w + 1.4, yc, z(OLD_ROWS + NEW_ROWS - 1) + SLAB.h / 2], [SLAB.w, yc, z(OLD_ROWS + NEW_ROWS - 1) + SLAB.h / 2]] as Point3[]
  const scores = SCORES(init)
  const base = 2
  const tall = 7
  return (
    <FitStage width={640} height={400} unit={22} fit pad={8} label={label}>
      {Array.from({ length: OLD_ROWS + NEW_ROWS }, (_, i) => {
        const isUnk = i === unkAt
        const isNew = i >= OLD_ROWS
        return <IsoBlock key={i} x={0} y={0} z={z(i)} w={SLAB.w} d={SLAB.d} h={SLAB.h} tone={isUnk ? 'amber' : isNew ? 'blue' : 'sand'} dim={isNew && init === 'zero'} shadow={i === 0} />
      })}
      {init === 'unk' && <IsoWire from={bracket[0]} to={bracket[3]} points={bracket} tone="amber" active />}
      {init === 'unk' && <Packets from={bracket[0]} to={bracket[3]} points={bracket} tone="amber" count={3} size={4} playing={playing} stepKey={stepKey} duration={1600} />}
      <IsoBadge at={[0, SLAB.d, z(2) + SLAB.h / 2]} dx={-118} dy={14} value="old rows, copied back" size={12} />
      <IsoBadge at={[0, SLAB.d, z(unkAt) + SLAB.h / 2]} dx={-60} dy={6} leader value="<unk>" tone="amber" size={12} />
      <IsoBadge at={[SLAB.w / 2, yc, z(OLD_ROWS + NEW_ROWS - 1) + SLAB.h]} dy={-26} value={init === 'unk' ? 'new rows: lowered copy of <unk>' : 'new rows: zeros + a bias'} tone="blue" size={12} />
      {scores.map((s, i) => {
        const x = 9.6 + i * 4.2
        const y = -2.4 - i * 4.2
        const h = Math.max(0.15, (tall * (s.value - base)) / (4 - base))
        return (
          <g key={s.name}>
            <IsoPlatform x={x - 0.7} y={y - 0.7} z={-0.2} w={3.2} d={3.2} h={0.2} tone={s.tone} />
            <IsoBlock x={x} y={y} w={1.8} d={1.8} h={h} tone={s.tone} />
            <IsoBadge at={[x + 0.9, y + 0.9, h]} dy={i % 2 ? -50 : -22} leader={i % 2 === 1} value={s.text} tone={s.tone === 'sand' ? undefined : s.tone} size={12} />
            <IsoBadge at={[x + 0.9, y + 1.8, 0]} dy={i % 2 ? 44 : 18} leader={i % 2 === 1} value={s.name} size={12} />
          </g>
        )
      })}
      <IsoBadge at={[9.6, -2.4, 0]} dx={-170} dy={64} value="scores, cut at 2.0" size={12} />
    </FitStage>
  )
}

interface VocabSceneProps {
  /** Where each piece of the sentence lands: the old ids, the new ids, or <unk>. */
  pieces: { text: string; where: 'old' | 'new' | 'unk' }[]
  merged: boolean
  playing: boolean
  stepKey: unknown
  label: string
}

const TRAY = { x: 0, y: 0.6 }
const OLD = { x: 6, y: -5.2, w: 6, d: 2, h: 1.9 }
const NEW = { x: 12.4, y: -5.2, w: 2.4, d: 2, h: 1.9 }
const BIN = { x: 8, y: -0.6, w: 1.8, d: 1.8, h: 1.1 }

/**
 * The vocabulary as shelves: the old pieces in a long sand cabinet, the 248
 * new ones in a blue cabinet added on its end (drawn wider than to scale), and
 * a bin for pieces the tokenizer does not know. Each piece of the sentence
 * travels from the tray to where it lands.
 */
export function VocabScene({ pieces, merged, playing, stepKey, label }: VocabSceneProps) {
  const tokens = pieces.slice(0, 6).map(p => p.text)
  const count = (w: 'old' | 'new' | 'unk') => pieces.filter(p => p.where === w).length
  const from = IsoTokenTray.anchor({ ...TRAY, tokens }, 'out')
  const toOld = { from, to: boxAnchor(OLD, 'in'), elbow: 'x' as const }
  const toNew = { from, to: boxAnchor(NEW, 'in'), elbow: 'x' as const }
  const toBin = { from, to: boxAnchor(BIN, 'in'), elbow: 'y' as const }
  const routes = [
    { r: toOld, n: count('old'), tone: 'sand' as IsoTone },
    { r: toNew, n: merged ? count('new') : 0, tone: 'blue' as IsoTone },
    { r: toBin, n: count('unk'), tone: 'orange' as IsoTone },
  ]
  return (
    <FitStage width={640} height={320} unit={22} fit pad={8} label={label}>
      <IsoTokenTray {...TRAY} tokens={tokens} tone="pink" />
      {routes.map((q, i) => (q.n > 0 ? <IsoWire key={i} {...q.r} tone={q.tone} /> : null))}
      <IsoBlock {...OLD} tone="sand" icon={Database} />
      <g opacity={merged ? 1 : 0.35}>
        <IsoBlock {...NEW} tone="blue" state={merged ? undefined : 'idle'} icon={Database} />
      </g>
      <IsoBlock {...BIN} tone="orange" icon={Trash2} sublabel="<unk>" />
      {routes.map((q, i) => (q.n > 0 ? <Packets key={i} {...q.r} tone={q.tone} count={Math.min(4, q.n)} size={4} playing={playing} stepKey={stepKey} duration={1500} /> : null))}
      <IsoBadge at={[OLD.x + OLD.w / 2, OLD.y + OLD.d / 2, OLD.h]} dx={-120} dy={-24} value="ids 0 to 8 191" size={12} />
      <IsoBadge at={[OLD.x + 3.4, OLD.y + OLD.d, 0]} dy={16} value="old pieces" size={12} />
      <IsoBadge at={[NEW.x + NEW.w / 2, NEW.y + NEW.d / 2, NEW.h]} dx={20} dy={-62} leader value={merged ? '248 new pieces · ids 8 192 to 8 439' : 'not added yet'} tone={merged ? 'blue' : undefined} size={12} />
      <IsoBadge at={[BIN.x + BIN.w / 2, BIN.y + BIN.d / 2, BIN.h]} dy={-24} value={`${count('unk')} unknown`} tone="orange" size={12} />
      <IsoBadge at={[TRAY.x, TRAY.y, 0]} dy={36} value={`${merged ? 8440 : 8192} pieces`} tone="green" size={12} />
    </FitStage>
  )
}
