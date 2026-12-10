import type { GridPoint } from '../../../ui'

/**
 * A toy transducer whose joint network we write by hand, so the grid has
 * real numbers to walk. `due[u]` is the frame where token u is spoken. Before
 * that frame the joint mostly says blank; from that frame on it mostly says
 * "write the next token". A trained model learns this; here we set it.
 */
export interface ToyTransducer {
  T: number
  tokens: string[]
  due: number[]
}

/** P(write the next token) at node (t, u). The rest is blank, plus a little for wrong tokens. */
export function pEmit(m: ToyTransducer, t: number, u: number) {
  if (u >= m.tokens.length) return 0
  if (t < m.due[u] - 1) return 0.04
  if (t === m.due[u] - 1) return 0.2
  return 0.85
}

const WRONG = 0.06

/** The joint's output at a node: next token, blank, and the share left for wrong tokens. */
export function jointAt(m: ToyTransducer, t: number, u: number) {
  const e = pEmit(m, t, u)
  const wrong = u < m.tokens.length ? WRONG * e : 0
  return { emit: e - wrong, blank: 1 - e, wrong }
}

/** Greedy decoding: at each node take the more likely of "next token" and blank. */
export function greedyPath(m: ToyTransducer) {
  const path: GridPoint[] = [{ t: 0, u: 0 }]
  let t = 0
  let u = 0
  let logp = 0
  while (t < m.T) {
    const j = jointAt(m, t, u)
    if (j.emit > j.blank) {
      logp += Math.log(j.emit)
      u++
    } else {
      logp += Math.log(j.blank)
      t++
    }
    path.push({ t, u })
  }
  return { path, logp, steps: path.length - 1 }
}

/**
 * The forward sum over every path: alpha[u][t] is the chance of all ways to
 * reach node (t, u). One move in: a blank from the left, or a token from below.
 */
export function transducerAlpha(m: ToyTransducer) {
  const U = m.tokens.length
  const alpha = Array.from({ length: U + 1 }, () => new Array<number>(m.T).fill(0))
  for (let t = 0; t < m.T; t++)
    for (let u = 0; u <= U; u++) {
      if (t === 0 && u === 0) {
        alpha[0][0] = 1
        continue
      }
      const fromLeft = t > 0 ? alpha[u][t - 1] * jointAt(m, t - 1, u).blank : 0
      const fromBelow = u > 0 ? alpha[u - 1][t] * jointAt(m, t, u - 1).emit : 0
      alpha[u][t] = fromLeft + fromBelow
    }
  const total = alpha[U][m.T - 1] * jointAt(m, m.T - 1, U).blank
  return { alpha, total }
}

export interface TdtMove {
  from: GridPoint
  to: GridPoint
  token: string | null
  duration: number
}

/**
 * Greedy TDT decoding on the same toy. The joint also predicts a duration,
 * from 0 up to `maxDuration` frames, and the decoder jumps that far. A blank
 * always moves at least one frame. A token can stay on its frame (duration 0)
 * so the next token can be written there too.
 */
export function tdtPath(m: ToyTransducer, maxDuration: number) {
  const U = m.tokens.length
  const moves: TdtMove[] = []
  let t = 0
  let u = 0
  while (t < m.T) {
    const from = { t, u }
    if (u < U && t >= m.due[u]) {
      const nextDue = u + 1 < U ? m.due[u + 1] : m.T
      const d = Math.max(0, Math.min(maxDuration, nextDue - t))
      u++
      t += d
      moves.push({ from, to: { t, u }, token: m.tokens[u - 1], duration: d })
    } else {
      const target = u < U ? m.due[u] : m.T
      const d = Math.max(1, Math.min(maxDuration, target - t))
      t += d
      moves.push({ from, to: { t: Math.min(t, m.T), u }, token: null, duration: d })
    }
  }
  return moves
}

export const pathOf = (moves: TdtMove[]): GridPoint[] => (moves.length ? [moves[0].from, ...moves.map(mv => mv.to)] : [])
