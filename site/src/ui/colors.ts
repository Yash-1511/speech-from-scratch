/** Colour helpers for canvas figures, which cannot use CSS variables directly. */

export type RGB = [number, number, number]

/** Parse #rgb, #rrggbb or rgb()/rgba() into 0–255 channels. */
export function parseColor(c: string): RGB {
  const s = c.trim()
  if (s.startsWith('#')) {
    const h = s.length === 4 ? [...s.slice(1)].map(x => x + x).join('') : s.slice(1, 7)
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB
  }
  const m = s.match(/[\d.]+/g)
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [0, 0, 0]
}

/** A 256-entry lookup table that blends evenly through the given colours. */
export function makeRamp(stops: string[]) {
  const rgb = stops.map(parseColor)
  const lut = new Uint8ClampedArray(256 * 3)
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (rgb.length - 1)
    const k = Math.min(rgb.length - 2, Math.floor(t))
    const f = t - k
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = rgb[k][c] + (rgb[k + 1][c] - rgb[k][c]) * f
  }
  return lut
}

export const HEAT_VARS = ['--heat-0', '--heat-1', '--heat-2', '--heat-3', '--heat-4'] as const

/** CSS colour for value t in [0, 1] on a ramp. */
export function rampCss(lut: Uint8ClampedArray, t: number) {
  const i = Math.max(0, Math.min(255, Math.round(t * 255))) * 3
  return `rgb(${lut[i]}, ${lut[i + 1]}, ${lut[i + 2]})`
}

/** Pick ink or paper for text drawn on top of ramp value t. */
export const textOnRamp = (t: number) => (t > 0.55 ? 'var(--bg)' : 'var(--ink)')
