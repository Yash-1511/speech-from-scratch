import { createContext, useContext } from 'react'

/**
 * The lesson stage's figure slot, in CSS px. The slot spans the whole stage
 * card; the readout chips and Replay/Pause float over its top edge and the
 * legend over its bottom edge. A figure keeps its content between
 * `insetTop` and `height - insetBottom`. All zero outside a lesson, and while
 * the overlays are back in normal flow (a narrow or short window).
 */
export interface StageBox {
  width: number
  height: number
  insetTop: number
  insetBottom: number
}

export const NO_STAGE_BOX: StageBox = { width: 0, height: 0, insetTop: 0, insetBottom: 0 }

export const StageBoxContext = createContext<StageBox>(NO_STAGE_BOX)

/** The figure slot's size and the room the overlays take at its top and bottom. */
export function useStageBox() {
  return useContext(StageBoxContext)
}
