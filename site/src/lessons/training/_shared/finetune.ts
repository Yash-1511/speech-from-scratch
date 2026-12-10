import { seededRandom } from '../../../ui'

/**
 * A toy multilingual model, small enough to train live in the browser.
 * Every "language" shares the same 2-D input space, the way languages share
 * the same sounds, but sorts it into its own 3 classes. A shared hidden layer
 * (the encoder) feeds one 3-way head per language.
 */
export const LANGS = ['A', 'B', 'C', 'D'] as const
export const HIDDEN = 32
const CLASSES = 3

export interface Point {
  x: number
  y: number
  lang: number
  cls: number
}

function classOf(lang: number, x: number, y: number) {
  const angle = Math.atan2(y, x) + Math.PI
  if (lang === 0) return Math.floor(angle / ((2 * Math.PI) / 3)) % 3
  if (lang === 1) return Math.floor((angle + 1.2) / ((2 * Math.PI) / 3)) % 3
  if (lang === 2) return x < -0.6 ? 0 : x < 0.6 ? 1 : 2
  const r = Math.hypot(x, y)
  return r < 0.9 ? 0 : r < 1.5 ? 1 : 2
}

export function makeData(perLang: number, seed: number): Point[] {
  const rand = seededRandom(seed)
  const out: Point[] = []
  for (let lang = 0; lang < LANGS.length; lang++)
    for (let i = 0; i < perLang; i++) {
      const r = 2 * Math.sqrt(rand())
      const a = rand() * 2 * Math.PI
      const x = r * Math.cos(a)
      const y = r * Math.sin(a)
      out.push({ x, y, lang, cls: classOf(lang, x, y) })
    }
  return out
}

export interface Model {
  w1: number[][]
  b1: number[]
  heads: { w: number[][]; b: number[] }[]
}

export function initModel(seed: number): Model {
  const rand = seededRandom(seed)
  const g = () => (rand() * 2 - 1) * 1.2
  return {
    w1: Array.from({ length: HIDDEN }, () => [g(), g()]),
    b1: Array.from({ length: HIDDEN }, () => g()),
    heads: LANGS.map(() => ({ w: Array.from({ length: CLASSES }, () => Array.from({ length: HIDDEN }, () => g() * 0.3)), b: [0, 0, 0] })),
  }
}

export const cloneModel = (m: Model): Model => structuredClone(m)

function forward(m: Model, p: Point) {
  const h = m.w1.map((w, j) => Math.max(0, w[0] * p.x + w[1] * p.y + m.b1[j]))
  const head = m.heads[p.lang]
  const z = head.w.map((w, k) => w.reduce((s, v, j) => s + v * h[j], head.b[k]))
  const top = Math.max(...z)
  const e = z.map(v => Math.exp(v - top))
  const sum = e.reduce((a, b) => a + b, 0)
  return { h, probs: e.map(v => v / sum) }
}

export const predict = (m: Model, p: Point) => {
  const { probs } = forward(m, p)
  return probs.indexOf(Math.max(...probs))
}

/** One full-batch gradient step of cross-entropy. Returns nothing: updates `m` in place. */
export function step(m: Model, batch: Point[], lr: number, freezeEncoder = false) {
  const gw1 = m.w1.map(() => [0, 0])
  const gb1 = m.b1.map(() => 0)
  const gh = m.heads.map(h => ({ w: h.w.map(r => r.map(() => 0)), b: [0, 0, 0] }))
  for (const p of batch) {
    const { h, probs } = forward(m, p)
    const head = m.heads[p.lang]
    const dz = probs.map((q, k) => q - (k === p.cls ? 1 : 0))
    dz.forEach((d, k) => {
      gh[p.lang].b[k] += d
      h.forEach((hj, j) => (gh[p.lang].w[k][j] += d * hj))
    })
    if (freezeEncoder) continue
    h.forEach((hj, j) => {
      if (hj <= 0) return
      const dh = dz.reduce((s, d, k) => s + d * head.w[k][j], 0)
      gw1[j][0] += dh * p.x
      gw1[j][1] += dh * p.y
      gb1[j] += dh
    })
  }
  const n = batch.length
  m.heads.forEach((head, l) => {
    head.w.forEach((r, k) => r.forEach((_, j) => (r[j] -= (lr * gh[l].w[k][j]) / n)))
    head.b.forEach((_, k) => (head.b[k] -= (lr * gh[l].b[k]) / n))
  })
  if (freezeEncoder) return
  m.w1.forEach((w, j) => {
    w[0] -= (lr * gw1[j][0]) / n
    w[1] -= (lr * gw1[j][1]) / n
    m.b1[j] -= (lr * gb1[j]) / n
  })
}

export function accuracy(m: Model, data: Point[], lang: number) {
  const pts = data.filter(p => p.lang === lang)
  return pts.filter(p => predict(m, p) === p.cls).length / pts.length
}

export interface FineTuneOptions {
  /** Share of each fine-tuning batch drawn from the old languages, 0 to 1. */
  replay: number
  lr: number
  freezeEncoder: boolean
  steps: number
}

export const PRETRAIN = { steps: 1500, lr: 0.3, seed: 2 }

/** Pretrain on A, B and C. Deterministic, so it can be cached. */
export function pretrain(train: Point[]) {
  const m = initModel(PRETRAIN.seed)
  const old = train.filter(p => p.lang < 3)
  for (let i = 0; i < PRETRAIN.steps; i++) step(m, old, PRETRAIN.lr)
  return m
}

/** Fine-tune on D, recording the accuracy of every language as it goes. */
export function fineTune(base: Model, train: Point[], test: Point[], opts: FineTuneOptions, every = 10) {
  const m = cloneModel(base)
  const fresh = train.filter(p => p.lang === 3)
  const old = train.filter(p => p.lang < 3)
  const nOld = Math.round((fresh.length * opts.replay) / (1 - opts.replay || 1))
  const history: { step: number; acc: number[] }[] = []
  const record = (s: number) => history.push({ step: s, acc: LANGS.map((_, l) => accuracy(m, test, l)) })
  record(0)
  for (let s = 1; s <= opts.steps; s++) {
    const off = (s * 37) % old.length
    const replay = opts.replay > 0 ? Array.from({ length: nOld }, (_, i) => old[(off + i) % old.length]) : []
    step(m, fresh.concat(replay), opts.lr, opts.freezeEncoder)
    if (s % every === 0) record(s)
  }
  return { model: m, history }
}
