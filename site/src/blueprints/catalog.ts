import { dataScale } from './data-scale'
import { modelScale } from './model-scale'
import { productScale } from './product-scale'
import type { Blueprint } from './types'

export const blueprints: Blueprint[] = [modelScale, productScale, dataScale]

export const findBlueprint = (id: string) => blueprints.find(b => b.id === id) ?? null
