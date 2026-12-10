/**
 * RunPod prices from docs/research/compute.md: runpod.io/pricing, page "Updated
 * December 3, 2026", read 2026-12-10. The aliases and GPU ids are those of
 * runpod/launch.py, so the dry-run figure prints what the script prints.
 */
export const PRICES_READ = '2026-12-10'

export type Cloud = 'COMMUNITY' | 'SECURE'

export interface Gpu {
  alias: string
  id: string
  name: string
  vram: number
  community: number
  secure: number
}

export const GPUS: Gpu[] = [
  { alias: '4090', id: 'NVIDIA GeForce RTX 4090', name: 'RTX 4090', vram: 24, community: 0.34, secure: 0.89 },
  { alias: 'l40s', id: 'NVIDIA L40S', name: 'L40S', vram: 48, community: 0.79, secure: 1.09 },
  { alias: 'a100-pcie', id: 'NVIDIA A100 80GB PCIe', name: 'A100 PCIe 80GB', vram: 80, community: 1.19, secure: 2.09 },
  { alias: 'a100-sxm', id: 'NVIDIA A100-SXM4-80GB', name: 'A100 SXM 80GB', vram: 80, community: 1.39, secure: 2.19 },
  { alias: 'h100-pcie', id: 'NVIDIA H100 PCIe', name: 'H100 PCIe', vram: 80, community: 1.99, secure: 2.89 },
  { alias: 'h100-sxm', id: 'NVIDIA H100 80GB HBM3', name: 'H100 SXM', vram: 80, community: 2.69, secure: 4.39 },
]

export const price = (g: Gpu, cloud: Cloud) => (cloud === 'COMMUNITY' ? g.community : g.secure)

/** Network storage, standard tier: $0.07 per GB a month under 1 TB, $0.05 over. */
export const volumeMonthly = (gb: number) => gb * (gb > 1000 ? 0.05 : 0.07)

export const usd = (v: number) => {
  if (v >= 10000) return `$${(v / 1000).toFixed(1)}k`
  if (v >= 1000) return `$${Math.round(v).toLocaleString('en-US').replace(/,/g, ' ')}`
  return `$${v.toFixed(2)}`
}

/** A number with a thin space for thousands, as the course writes them. */
export const num = (v: number, digits = 0) => v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }).replace(/,/g, ' ')
