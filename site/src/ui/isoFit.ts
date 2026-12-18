/**
 * How IsoStage's `fit` frames a scene. The rules here keep the framing from
 * chasing itself: it measures geometry only (text is sized from its font, not
 * measured, because a browser's measured text width shifts with the zoom), it
 * moves only for a change of more than 1 %, and it re-fits at most twice before
 * the browser paints.
 */
export type ViewBox = [number, number, number, number]
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Re-fits allowed in one burst of layout before the frame is left as it is until the next paint. */
export const MAX_FIT_PASSES = 2
/** Smallest change, as a share of the view's width, that moves the frame. */
export const FIT_TOLERANCE = 0.01

/** The view that frames `b` plus `pad` in a stage of this shape, centred on `b`. */
export function frameView(b: Rect, width: number, height: number, pad: number): ViewBox {
  const s = Math.max((b.width + pad * 2) / width, (b.height + pad * 2) / height)
  return [b.x + b.width / 2 - (width * s) / 2, b.y + b.height / 2 - (height * s) / 2, width * s, height * s]
}

/**
 * The view for a stage that fills its slot (`width` × `height` px) with
 * overlays over the top `insetTop` and bottom `insetBottom` px. The content `b`
 * plus `pad` is framed into the clear band between them, centred on it, so a
 * diagonal machine grows until it touches either axis. `unitsPerPx` is the
 * view's size in user units per slot px; it never goes under `minUnitsPerPx`,
 * so a small scene is not blown up past a readable size.
 */
export function frameViewIn(b: Rect, width: number, height: number, pad: number, insetTop: number, insetBottom: number, minUnitsPerPx = 0): ViewBox {
  const clear = Math.max(height - insetTop - insetBottom, height * 0.4)
  const s = Math.max((b.width + pad * 2) / width, (b.height + pad * 2) / clear, minUnitsPerPx)
  const bandMid = insetTop + (height - insetTop - insetBottom) / 2
  return [b.x + b.width / 2 - (width * s) / 2, b.y + b.height / 2 - bandMid * s, width * s, height * s]
}

/** The next view, or null when the frame should stay: the change is small, or this burst has re-fitted enough. */
export function fitStep(prev: ViewBox | null, next: ViewBox, passes: number): ViewBox | null {
  if (!prev) return next
  if (passes >= MAX_FIT_PASSES) return null
  const tol = prev[2] * FIT_TOLERANCE
  return next.some((v, i) => Math.abs(v - prev[i]) > tol) ? next : null
}

/** The union of rectangles, or null for none. */
export function union(rects: Rect[]): Rect | null {
  if (!rects.length) return null
  const x0 = Math.min(...rects.map(r => r.x))
  const y0 = Math.min(...rects.map(r => r.y))
  const x1 = Math.max(...rects.map(r => r.x + r.width))
  const y1 = Math.max(...rects.map(r => r.y + r.height))
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

const SHAPES = 'path, polygon, polyline, rect, circle, ellipse, line'

/**
 * An element's box in `root`'s coordinates, through any transforms between them.
 * Screen matrices, because an icon's nested <svg> is its own viewport; the zoom
 * cancels out of the ratio.
 */
function boxIn(root: SVGGraphicsElement, el: SVGGraphicsElement, b: Rect): Rect | null {
  const r = root.getScreenCTM()
  const e = el.getScreenCTM()
  if (!r || !e) return null
  const m = r.inverse().multiply(e)
  const pts = [
    [b.x, b.y],
    [b.x + b.width, b.y],
    [b.x, b.y + b.height],
    [b.x + b.width, b.y + b.height],
  ].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m))
  return union(pts.map(p => ({ x: p.x, y: p.y, width: 0, height: 0 })))
}

/** A text element's box from its font size and character count; the kit's face is monospaced. */
function textBox(el: SVGTextElement): Rect {
  const size = parseFloat(getComputedStyle(el).fontSize) || 12
  const lines = Array.from(el.querySelectorAll('tspan'))
  const longest = Math.max(...[el.firstChild?.textContent ?? '', ...lines.map(t => t.textContent ?? '')].map(s => s.length))
  const w = longest * size * 0.6
  const x = parseFloat(el.getAttribute('x') ?? '0')
  const y = parseFloat(el.getAttribute('y') ?? '0')
  const anchor = getComputedStyle(el).textAnchor || el.getAttribute('text-anchor')
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x
  return { x: left, y: y - size * 0.85, width: w, height: size * (1.15 * (lines.length || 1)) }
}

/**
 * The bounds `fit` frames. Inside an `IsoBounds`, only those frames count. Else
 * every shape counts, and text by its font metrics.
 */
export function measureScene(root: SVGGElement): Rect | null {
  const fixed = Array.from(root.querySelectorAll<SVGRectElement>('.kit-iso-bounds'))
  const shapes = fixed.length ? fixed : Array.from(root.querySelectorAll<SVGGraphicsElement>(SHAPES)).filter(el => !el.closest('text, clipPath, mask, marker, pattern, defs'))
  const boxes: Rect[] = []
  for (const el of shapes) {
    const b = boxIn(root, el, el.getBBox())
    if (b) boxes.push(b)
  }
  if (!fixed.length) {
    for (const el of Array.from(root.querySelectorAll<SVGTextElement>('text'))) {
      const b = boxIn(root, el, textBox(el))
      if (b) boxes.push(b)
    }
  }
  return union(boxes)
}
