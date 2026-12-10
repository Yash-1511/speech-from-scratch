import { modules } from '../engine/course'
import { courseSheets } from './course'
import { moduleSheets } from './modules'
import type { Sheet } from './types'

/** Every written sheet. The glossary is built from the lessons at run time, so it is not in this list. */
export const sheets: Sheet[] = [...moduleSheets, ...courseSheets]

export const GLOSSARY_ID = 'glossary'

export const findSheet = (id: string) => sheets.find(s => s.id === id) ?? null

/** Module sheets in course order. Modules without a sheet show as "coming soon". */
export const moduleSlots = () => modules.map(m => ({ module: m, sheet: moduleSheets.find(s => s.module === m.slug) ?? null }))
