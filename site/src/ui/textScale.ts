import { createContext, useContext, useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

/** The smallest any figure label may render, in CSS px, however far its SVG is scaled down. */
export const MIN_TEXT_PX = 11

/**
 * CSS px per user unit of the SVG that holds `el` (or is `el`): below 1 when a
 * viewBox is drawn smaller than its own size. 1 for an SVG drawn at 1:1.
 */
export function svgScale(el: Element | null) {
  const svg = el instanceof SVGSVGElement ? el : el instanceof SVGElement ? el.ownerSVGElement : null
  const vb = svg?.viewBox.baseVal
  if (!svg || !vb || !vb.width || !vb.height || !svg.clientWidth) return 1
  const sx = svg.clientWidth / vb.width
  const sy = svg.clientHeight ? svg.clientHeight / vb.height : sx
  return Math.min(sx, sy)
}

/** A font size in user units that is `size`, or larger if that would render under MIN_TEXT_PX at scale `k`. */
export const readable = (size: number, k: number) => Math.max(size, MIN_TEXT_PX / k)

/**
 * Label every n-th tick: the smallest n that leaves at least `room` between
 * labelled ticks at `positions` (in order, either direction).
 */
export function labelStride(positions: number[], room: number) {
  for (let n = 1; n < positions.length; n++) {
    let fits = true
    for (let i = n; i < positions.length && fits; i += n) fits = Math.abs(positions[i] - positions[i - n]) >= room
    if (fits) return n
  }
  return Math.max(1, positions.length)
}

/** Sets --svg-k on an SVG, which the kit's label classes divide MIN_TEXT_PX by. */
export const textScaleStyle = (k: number) => ({ '--svg-k': k }) as CSSProperties

/** The scale a kit SVG shares with the labels inside it, so they need not measure it again. */
export const TextScale = createContext<number | null>(null)

const moved = (a: number, b: number) => Math.abs(a - b) > b * 0.002

/**
 * The scale of the SVG `ref` is in, kept current as the SVG resizes or its
 * viewBox changes. Returns 1 when `skip` is set.
 */
export function useSvgScale(ref: RefObject<Element | null>, skip = false) {
  const [k, setK] = useState(1)
  // A new viewBox (an IsoStage fitting its scene) changes the scale without resizing the element.
  useLayoutEffect(() => {
    if (skip) return
    const next = svgScale(ref.current)
    if (moved(next, k)) setK(next)
  })
  useEffect(() => {
    const el = ref.current
    const svg = el instanceof SVGSVGElement ? el : el instanceof SVGElement ? el.ownerSVGElement : null
    if (skip || !svg) return
    const ro = new ResizeObserver(() => setK(prev => (moved(svgScale(el), prev) ? svgScale(el) : prev)))
    ro.observe(svg)
    return () => ro.disconnect()
  }, [ref, skip])
  return skip ? 1 : k
}

/** The text scale for a label: its kit SVG's shared one, or its own when it sits in a lesson's SVG. */
export function useTextScale(ref: RefObject<Element | null>) {
  const shared = useContext(TextScale)
  const own = useSvgScale(ref, shared !== null)
  return shared ?? own
}
