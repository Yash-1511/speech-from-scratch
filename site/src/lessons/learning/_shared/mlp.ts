/**
 * A tiny fully connected network in plain TypeScript, small enough to train
 * in the browser while the learner watches. Weighted sums, a bend (tanh or
 * ReLU) after every hidden layer, and backpropagation written out by hand.
 *
 * It mirrors what `torch.nn.Linear` + `torch.tanh` + `loss.backward()` do in
 * the notebooks, at a few hundred weights instead of millions.
 */

export type Activation = 'tanh' | 'relu' | 'none'
export type Output = 'sigmoid' | 'linear'

export interface Net {
  sizes: number[]
  /** W[l][j * nIn + i]: weight from input i to neuron j of layer l. */
  W: Float64Array[]
  b: Float64Array[]
  act: Activation
  out: Output
}

export interface Grads {
  W: Float64Array[]
  b: Float64Array[]
}

/** mulberry32, the same generator as the kit's `seededRandom`, so a seed gives the same network every load. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function gaussian(rand: () => number) {
  const u = Math.max(rand(), 1e-12)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand())
}

export function createNet(sizes: number[], { seed = 1, act = 'tanh', out = 'sigmoid' }: { seed?: number; act?: Activation; out?: Output } = {}): Net {
  const rand = rng(seed)
  const W: Float64Array[] = []
  const b: Float64Array[] = []
  for (let l = 0; l < sizes.length - 1; l++) {
    const nIn = sizes[l]
    const nOut = sizes[l + 1]
    const scale = Math.sqrt(1 / nIn)
    W.push(Float64Array.from({ length: nIn * nOut }, () => gaussian(rand) * scale))
    b.push(new Float64Array(nOut))
  }
  return { sizes, W, b, act, out }
}

export function cloneNet(net: Net): Net {
  return { ...net, W: net.W.map(w => w.slice()), b: net.b.map(v => v.slice()) }
}

export function countWeights(sizes: number[]) {
  let n = 0
  for (let l = 0; l < sizes.length - 1; l++) n += sizes[l] * sizes[l + 1] + sizes[l + 1]
  return n
}

const bend = (act: Activation, z: number) => (act === 'tanh' ? Math.tanh(z) : act === 'relu' ? Math.max(0, z) : z)
const bendSlope = (act: Activation, z: number, a: number) => (act === 'tanh' ? 1 - a * a : act === 'relu' ? (z > 0 ? 1 : 0) : 1)
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

/** Run one input through the network. `acts[0]` is the input, `acts[last]` the output. */
export function forward(net: Net, x: ArrayLike<number>) {
  const acts: Float64Array[] = [Float64Array.from(x)]
  const pre: Float64Array[] = []
  const L = net.W.length
  for (let l = 0; l < L; l++) {
    const nIn = net.sizes[l]
    const nOut = net.sizes[l + 1]
    const a = acts[l]
    const z = new Float64Array(nOut)
    const w = net.W[l]
    for (let j = 0; j < nOut; j++) {
      let s = net.b[l][j]
      for (let i = 0; i < nIn; i++) s += w[j * nIn + i] * a[i]
      z[j] = s
    }
    pre.push(z)
    const last = l === L - 1
    acts.push(z.map(v => (last ? (net.out === 'sigmoid' ? sigmoid(v) : v) : bend(net.act, v))))
  }
  return { acts, pre }
}

export function predict(net: Net, x: ArrayLike<number>) {
  const { acts } = forward(net, x)
  return acts[acts.length - 1][0]
}

const EPS = 1e-7

/** Binary cross-entropy for a sigmoid output, squared error for a linear one. Averaged over the points. */
export function loss(net: Net, X: number[][], Y: number[]) {
  let total = 0
  for (let n = 0; n < X.length; n++) {
    const p = predict(net, X[n])
    total += net.out === 'sigmoid' ? -(Y[n] * Math.log(p + EPS) + (1 - Y[n]) * Math.log(1 - p + EPS)) : (p - Y[n]) ** 2
  }
  return total / Math.max(1, X.length)
}

export function accuracy(net: Net, X: number[][], Y: number[]) {
  let right = 0
  for (let n = 0; n < X.length; n++) if (predict(net, X[n]) > 0.5 === Y[n] > 0.5) right++
  return right / Math.max(1, X.length)
}

/** Backpropagation over the whole batch. Returns the gradients and the loss. */
export function gradients(net: Net, X: number[][], Y: number[]): { grads: Grads; loss: number } {
  const grads: Grads = { W: net.W.map(w => new Float64Array(w.length)), b: net.b.map(v => new Float64Array(v.length)) }
  const L = net.W.length
  let total = 0
  for (let n = 0; n < X.length; n++) {
    const { acts, pre } = forward(net, X[n])
    const p = acts[L][0]
    const y = Y[n]
    // For sigmoid + cross-entropy and for linear + squared error, the slope at the output is simple.
    let delta = Float64Array.of(net.out === 'sigmoid' ? p - y : 2 * (p - y))
    total += net.out === 'sigmoid' ? -(y * Math.log(p + EPS) + (1 - y) * Math.log(1 - p + EPS)) : (p - y) ** 2
    for (let l = L - 1; l >= 0; l--) {
      const nIn = net.sizes[l]
      const nOut = net.sizes[l + 1]
      const a = acts[l]
      const gw = grads.W[l]
      const gb = grads.b[l]
      for (let j = 0; j < nOut; j++) {
        gb[j] += delta[j]
        for (let i = 0; i < nIn; i++) gw[j * nIn + i] += delta[j] * a[i]
      }
      if (l === 0) break
      const back = new Float64Array(nIn)
      const w = net.W[l]
      for (let i = 0; i < nIn; i++) {
        let s = 0
        for (let j = 0; j < nOut; j++) s += w[j * nIn + i] * delta[j]
        back[i] = s * bendSlope(net.act, pre[l - 1][i], a[i])
      }
      delta = back
    }
  }
  const scale = 1 / Math.max(1, X.length)
  for (const g of [...grads.W, ...grads.b]) for (let k = 0; k < g.length; k++) g[k] *= scale
  return { grads, loss: total * scale }
}

export interface AdamState {
  t: number
  m: Grads
  v: Grads
}

export function adamState(net: Net): AdamState {
  const zeros = () => ({ W: net.W.map(w => new Float64Array(w.length)), b: net.b.map(v => new Float64Array(v.length)) })
  return { t: 0, m: zeros(), v: zeros() }
}

export interface StepOptions {
  lr: number
  /** Plain gradient descent, or Adam (what real speech models use, as AdamW). */
  optimizer?: 'sgd' | 'adam'
  adam?: AdamState
  /** Pull every weight a little toward zero each step (L2 weight decay). */
  weightDecay?: number
}

/** One training step: measure the loss, compute every slope, nudge every weight downhill. Mutates `net`. */
export function trainStep(net: Net, X: number[][], Y: number[], { lr, optimizer = 'sgd', adam, weightDecay = 0 }: StepOptions) {
  const { grads, loss: value } = gradients(net, X, Y)
  const params = [...net.W, ...net.b]
  const gs = [...grads.W, ...grads.b]
  if (optimizer === 'adam' && adam) {
    adam.t++
    const ms = [...adam.m.W, ...adam.m.b]
    const vs = [...adam.v.W, ...adam.v.b]
    const b1 = 0.9
    const b2 = 0.999
    const c1 = 1 - b1 ** adam.t
    const c2 = 1 - b2 ** adam.t
    params.forEach((p, k) => {
      for (let i = 0; i < p.length; i++) {
        const g = gs[k][i] + (k < net.W.length ? weightDecay * p[i] : 0)
        ms[k][i] = b1 * ms[k][i] + (1 - b1) * g
        vs[k][i] = b2 * vs[k][i] + (1 - b2) * g * g
        p[i] -= (lr * (ms[k][i] / c1)) / (Math.sqrt(vs[k][i] / c2) + 1e-8)
      }
    })
  } else {
    params.forEach((p, k) => {
      for (let i = 0; i < p.length; i++) p[i] -= lr * (gs[k][i] + (k < net.W.length ? weightDecay * p[i] : 0))
    })
  }
  return value
}
