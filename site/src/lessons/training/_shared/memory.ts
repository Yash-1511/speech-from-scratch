import { MODEL_SIZES, conformerEncoderParams, type SizeConfig } from '../../encoders/_shared/params'

/**
 * A memory estimate for training an sfs Conformer encoder with AdamW.
 *
 * Activations: one ConformerBlock keeps about 51 × d_model values per frame,
 * plus 7 × heads values per pair of frames, for the backward pass. Those two
 * constants were measured with torch.autograd.graph.saved_tensors_hooks on
 * sfs.models.ConformerBlock (see notebooks/m07-l03-memory.ipynb).
 */
export const ACT_PER_FRAME = 51
export const ACT_PER_PAIR = 7
/**
 * Under bf16 autocast the saved activations shrank to about 0.65 of their fp32
 * size, measured the same way on a CPU. Layer norm and softmax keep fp32.
 */
export const BF16_SHARE = 0.65

export const SIZES = {
  ...MODEL_SIZES,
  large: { d: 1024, layers: 24, heads: 8, ffMult: 4, kernel: 31, subsampling: 4 },
} satisfies Record<string, SizeConfig>
export type MemSize = keyof typeof SIZES

export const GPUS = {
  rtx4090: { label: 'RTX 4090 · 24 GB', gb: 24 },
  a100: { label: 'A100 · 80 GB', gb: 80 },
} as const
export type GpuName = keyof typeof GPUS

export interface MemoryInput {
  size: MemSize
  /** Seconds of audio in one batch. */
  batchSeconds: number
  /** Length of each clip in seconds. */
  clipSeconds: number
  bf16: boolean
}

export function memory({ size, batchSeconds, clipSeconds, bf16 }: MemoryInput) {
  const c = SIZES[size]
  const params = conformerEncoderParams(c)
  const frames = Math.round(clipSeconds * (100 / c.subsampling))
  const clips = Math.max(1, Math.floor(batchSeconds / clipSeconds))
  const actBytes = bf16 ? 4 * BF16_SHARE : 4
  const perClip = c.layers * (ACT_PER_FRAME * c.d * frames + ACT_PER_PAIR * c.heads * frames * frames)
  return {
    params,
    clips,
    frames,
    // With autocast, the weights, their gradients and AdamW's two averages stay in fp32.
    weights: params * 4,
    grads: params * 4,
    optimizer: params * 8,
    activations: perClip * clips * actBytes,
  }
}

export const gb = (bytes: number) => bytes / 1e9
export const fmtGb = (bytes: number) => {
  const g = gb(bytes)
  return g >= 10 ? `${g.toFixed(0)} GB` : g >= 1 ? `${g.toFixed(1)} GB` : `${Math.round(g * 1000)} MB`
}
