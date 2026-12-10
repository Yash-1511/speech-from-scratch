/**
 * Parameter counts for the encoders in `sfs.models`, as plain arithmetic.
 * Each formula follows the layer list in sfs/models/*.py, and the totals match
 * `count_parameters(...)` for the sizes in `sfs.models.configs.MODEL_SIZES`
 * (checked in notebooks/m05-l02 and m05-l03).
 */

export interface SizeConfig {
  d: number
  layers: number
  heads: number
  ffMult: number
  kernel: number
  subsampling: number
}

export const MODEL_SIZES: Record<'tiny' | 'small' | 'base', SizeConfig> = {
  tiny: { d: 144, layers: 8, heads: 4, ffMult: 4, kernel: 31, subsampling: 4 },
  small: { d: 256, layers: 16, heads: 4, ffMult: 4, kernel: 31, subsampling: 4 },
  base: { d: 512, layers: 16, heads: 8, ffMult: 4, kernel: 31, subsampling: 4 },
}

export type SizeName = keyof typeof MODEL_SIZES

const linear = (i: number, o: number, bias = true) => i * o + (bias ? o : 0)
const layerNorm = (d: number) => 2 * d

/** Conv2dSubsampling(n_mels, d_model, factor) with channels = d_model. */
export function subsamplingParams(d: number, factor: number, nMels = 80) {
  let total = 0
  let inCh = 1
  let freq = nMels
  for (let i = 0; i < Math.log2(factor); i++) {
    total += inCh * d * 9 + d
    inCh = d
    freq = Math.floor((freq - 1) / 2) + 1
  }
  return total + linear(d * freq, d)
}

export const attentionParams = (d: number) => 4 * linear(d, d)
export const relAttentionParams = (d: number) => attentionParams(d) + linear(d, d, false) + 2 * d

/** The Transformer block's feed-forward: Linear, ReLU, Linear (its LayerNorm is separate). */
export const transformerFfParams = (d: number, mult: number) => linear(d, d * mult) + linear(d * mult, d)

/** The Conformer FeedForward module: LayerNorm, Linear, Swish, Linear. */
export const conformerFfParams = (d: number, mult: number) => layerNorm(d) + linear(d, d * mult) + linear(d * mult, d)

/** LayerNorm, pointwise conv to 2d, GLU, depthwise conv, BatchNorm, Swish, pointwise conv. */
export const convModuleParams = (d: number, kernel: number) => layerNorm(d) + linear(d, 2 * d) + (d * kernel + d) + 2 * d + linear(d, d)

export function transformerBlockParams(c: SizeConfig) {
  return {
    norm1: layerNorm(c.d),
    attention: attentionParams(c.d),
    norm2: layerNorm(c.d),
    ff: transformerFfParams(c.d, c.ffMult),
  }
}

export function conformerBlockParams(c: SizeConfig) {
  return {
    ff1: conformerFfParams(c.d, c.ffMult),
    attention: layerNorm(c.d) + relAttentionParams(c.d),
    conv: convModuleParams(c.d, c.kernel),
    ff2: conformerFfParams(c.d, c.ffMult),
    norm: layerNorm(c.d),
  }
}

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0)

export function transformerEncoderParams(c: SizeConfig, nMels = 80) {
  return subsamplingParams(c.d, c.subsampling, nMels) + c.layers * sum(transformerBlockParams(c)) + layerNorm(c.d)
}

export function conformerEncoderParams(c: SizeConfig, nMels = 80) {
  return subsamplingParams(c.d, c.subsampling, nMels) + c.layers * sum(conformerBlockParams(c))
}

export const blockTotal = sum

/** 5 391 234 → "5.39 M", 812 → "812". */
export function formatParams(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)} M`
  if (n >= 1e4) return `${(n / 1e3).toFixed(1)} k`
  return n.toLocaleString('en-US').replace(/,/g, ' ')
}
