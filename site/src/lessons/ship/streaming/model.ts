import { MEASURED } from './measured'
import type { StepOut } from '../_shared/Timeline'

export const CHUNKS = MEASURED.chunks
export const LOOKAHEADS = MEASURED.lookaheads
export const LEFTS = MEASURED.lefts
export const EXAMPLE = MEASURED.example

export interface Setting {
  chunk: number
  lookahead: number
  left: number
}

export function measured(s: Setting) {
  const row = MEASURED.grid.find(g => g.chunk === s.chunk && g.lookahead === s.lookahead && g.left === s.left)
  if (!row) throw new Error(`no measurement for ${s.chunk}/${s.lookahead}/${s.left}`)
  return row
}

export function exampleSteps(s: Setting): readonly StepOut[] {
  return EXAMPLE.steps[`${s.chunk}/${s.lookahead}/${s.left}` as keyof typeof EXAMPLE.steps]
}

/** The text the streaming recogniser wrote for the example, all steps joined. */
export const exampleText = (s: Setting) => exampleSteps(s).map(st => st[2]).join('')

/** Same formula as sfs.streaming.expected_latency_ms. */
export function latency(s: Setting, computeMs: number) {
  return { average: s.chunk / 2 + s.lookahead + computeMs, worst: s.chunk + s.lookahead + computeMs }
}

/** Encoder frames (10 ms each, before subsampling) computed per second of audio. */
export function framesPerSecond(s: Setting, cache: boolean) {
  const perStep = cache ? s.chunk + s.lookahead : s.left + s.chunk + s.lookahead
  return (perStep / s.chunk) * 100
}

/** The offline model: nothing until the audio ends, then everything. */
export const offlineSteps = (computeMs: number): readonly StepOut[] => [[EXAMPLE.seconds + computeMs / 1000, EXAMPLE.seconds, EXAMPLE.text]]
