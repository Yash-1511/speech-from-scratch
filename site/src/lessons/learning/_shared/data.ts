import { gaussian, rng } from './mlp'

export interface Points {
  X: number[][]
  Y: number[]
}

/**
 * The toy task for module 03: a disc of class 1 inside a ring of class 0.
 * No straight line splits them, so one neuron is not enough.
 */
export function rings(n = 160, seed = 3): Points {
  const rand = rng(seed)
  const X: number[][] = []
  const Y: number[] = []
  for (let k = 0; k < n; k++) {
    const inner = k % 2 === 0
    const r = inner ? 0.45 * Math.sqrt(rand()) : 0.68 + 0.3 * rand()
    const a = 2 * Math.PI * rand()
    X.push([r * Math.cos(a) + 0.04 * gaussian(rand), r * Math.sin(a) + 0.04 * gaussian(rand)])
    Y.push(inner ? 1 : 0)
  }
  return { X, Y }
}

/** The true curve behind the overfitting lesson's points. */
export const truth = (x: number) => 0.8 * Math.sin(2.6 * x) + 0.25 * x

/** Noisy samples of `truth` on [-1, 1]. Training and validation points use different seeds. */
export function noisyCurve(n: number, seed: number, noise = 0.18): Points {
  const rand = rng(seed)
  const X: number[][] = []
  const Y: number[] = []
  for (let k = 0; k < n; k++) {
    const x = -1 + (2 * (k + rand())) / n
    X.push([x])
    Y.push(truth(x) + noise * gaussian(rand))
  }
  return { X, Y }
}
