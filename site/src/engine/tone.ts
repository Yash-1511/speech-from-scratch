import type { CSSProperties } from 'react'
import type { Tone } from './types'

/** `--tone-fill`, `--tone-shade` and `--tone-ink` for one tone, for CSS that colours a part by its tone. */
export const toneStyle = (tone: Tone) =>
  ({
    '--tone-fill': `var(--tone-${tone}-fill)`,
    '--tone-shade': `var(--tone-${tone}-shade)`,
    '--tone-ink': `var(--tone-${tone}-ink)`,
  }) as CSSProperties
