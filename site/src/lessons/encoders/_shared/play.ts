import { usePlayhead } from '../../../ui'

/**
 * usePlayhead, clamped to [0, 1]. The kit's clock can start a hair below 0,
 * because the first animation-frame timestamp can come before performance.now().
 */
export function usePlay(opts: Parameters<typeof usePlayhead>[0]) {
  return Math.min(1, Math.max(0, usePlayhead(opts)))
}
