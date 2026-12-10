// Prices: docs/research/compute.md section 1 (RunPod, checked 2026-12-10).
// RTFx: docs/research/leaderboard.md (Open ASR Leaderboard v1.18.2). The leaderboard does not say which GPU it used.

export const GPUS = [
  { id: '4090', label: 'RTX 4090', community: 0.34, secure: 0.89 },
  { id: 'l40s', label: 'L40S', community: 0.79, secure: 1.09 },
  { id: 'a100', label: 'A100 SXM', community: 1.39, secure: 2.19 },
  { id: 'h100', label: 'H100 SXM', community: 2.69, secure: 4.39 },
] as const

export const MODELS = [
  { id: 'parakeet', label: 'parakeet-tdt-0.6b-v3', rtfx: 6322 },
  { id: 'nemotron', label: 'nemotron-3.5-asr-streaming-0.6b', rtfx: 1353 },
  { id: 'whisper', label: 'whisper-large-v3', rtfx: 471 },
] as const

export type GpuId = (typeof GPUS)[number]['id']
export type ModelId = (typeof MODELS)[number]['id']
export type Tier = 'community' | 'secure'

/** Dollars per hour of audio: a GPU-hour's price divided by the audio-hours it transcribes. An estimate. */
export function costPerAudioHour(pricePerHour: number, rtfx: number, utilisation: number) {
  return pricePerHour / (rtfx * utilisation)
}
