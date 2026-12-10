import type { EditOp } from './text/edit'
import './figures.css'

const OP_LABEL = { ok: '', sub: 'S', del: 'D', ins: 'I' } as const

/** An alignment as columns: the reference word on top, the hypothesis word below, and the edit between them. */
export function AlignView({ ops, active, label }: { ops: EditOp[]; active?: number; label: string }) {
  return (
    <ol className="kit-align" aria-label={label}>
      {ops.map((o, i) => (
        <li key={i} className={`op-${o.op}${i === active ? ' is-active' : ''}`}>
          <span className={`ref${o.ref === null ? ' empty' : ''}`}>{o.ref ?? '·'}</span>
          <span className={o.hyp === null ? 'empty' : ''}>{o.hyp ?? '·'}</span>
          <span className="op">{OP_LABEL[o.op] || '\u00a0'}</span>
        </li>
      ))}
    </ol>
  )
}

/** A hypothesis with the words the alignment counts as errors marked. */
export function DiffText({ text, ops }: { text: string; ops: EditOp[] }) {
  const wrong = new Set<number>()
  let j = 0
  for (const o of ops) {
    if (o.hyp === null) continue
    if (o.op !== 'ok') wrong.add(j)
    j++
  }
  const ws = text.split(/\s+/).filter(Boolean)
  return (
    <span className="kit-diff-text">
      {ws.map((w, i) => (
        <span key={i}>
          {i > 0 && ' '}
          <span className={wrong.has(i) ? 'is-diff' : ''}>{w}</span>
        </span>
      ))}
    </span>
  )
}
