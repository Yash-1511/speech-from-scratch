import type { ReactNode } from 'react'
import type { StepRef } from '../practice/shared/see'

export interface SheetCard {
  title: string
  body: ReactNode
  /** A formula or rule in mono under the body. */
  rule?: string
  /** The lesson step that shows this card in motion. */
  see: StepRef
  /** A practice scenario that tests it. */
  practice?: string
}

export interface Sheet {
  id: string
  title: string
  /** 'module' sheets mirror one module; 'course' sheets cut across all of them. */
  kind: 'module' | 'course'
  /** Module slug, for module sheets. */
  module?: string
  intro: string
  cards: SheetCard[]
  /** Shown in the sheet footer. */
  sources?: ReactNode
}
