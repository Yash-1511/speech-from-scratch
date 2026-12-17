import { createContext, useContext } from 'react'

/**
 * How far the lesson stage asks fixed-height figures to shrink so the whole
 * lesson fits the window: 1 is the height the Stage asked for. The engine
 * lowers it a step at a time and measures every element marked `data-fit`.
 */
export const FigureScale = createContext(1)

/** A fixed figure height after the stage's scale. Mark the scaled element `data-fit` so the stage can measure it. */
export function useFitHeight(height: number) {
  return Math.round(height * useContext(FigureScale))
}
