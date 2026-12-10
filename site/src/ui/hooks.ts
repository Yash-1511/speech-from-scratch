import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'

const motionQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

/** True when the learner asked the system for less motion. Figures then draw their final frame at once. */
export function useReducedMotion() {
  return useSyncExternalStore(
    cb => {
      motionQuery?.addEventListener('change', cb)
      return () => motionQuery?.removeEventListener('change', cb)
    },
    () => motionQuery?.matches ?? false,
  )
}

/**
 * A 0 → 1 clock for one step's animation. It restarts whenever `key` changes
 * (pass the step index), holds while `playing` is false, and jumps to 1 under
 * reduced motion. Because it restarts per step, text and picture stay in sync.
 * The value always lies in [0, 1]: the first frame's timestamp can come
 * slightly before `performance.now()`, so it is clamped.
 */
export function usePlayhead({ key, playing, duration = 2000, loop = false }: { key: unknown; playing: boolean; duration?: number; loop?: boolean }) {
  const reduced = useReducedMotion()
  const [t, setT] = useState(reduced ? 1 : 0)
  const elapsed = useRef(0)
  const lastKey = useRef(key)

  if (lastKey.current !== key) {
    lastKey.current = key
    elapsed.current = 0
    if (t !== (reduced ? 1 : 0)) setT(reduced ? 1 : 0)
  }

  useEffect(() => {
    if (reduced) {
      setT(1)
      return
    }
    if (!playing) return
    let raf = 0
    let prev = performance.now()
    const tick = (now: number) => {
      elapsed.current += Math.max(0, now - prev)
      prev = now
      let next = elapsed.current / duration
      if (loop) next %= 1
      else next = Math.min(1, next)
      setT(next)
      if (loop || next < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [key, playing, duration, loop, reduced])

  return t
}

/** Ease a number toward `target` over `ms`. Snaps under reduced motion. */
export function useTween(target: number, ms = 250) {
  const reduced = useReducedMotion()
  const [value, setValue] = useState(target)
  const from = useRef(target)
  const valueRef = useRef(target)
  valueRef.current = value

  useEffect(() => {
    if (reduced || ms <= 0) {
      setValue(target)
      return
    }
    from.current = valueRef.current
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms)
      const e = 1 - Math.pow(1 - p, 3)
      setValue(from.current + (target - from.current) * e)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms, reduced])

  return value
}

/** Width and height of an element, kept current with a ResizeObserver. */
export function useElementSize<T extends HTMLElement>(ref: RefObject<T | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize(s => (s.width === width && s.height === height ? s : { width, height }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => mo.disconnect()
}

/** The current theme name. Canvas figures use it to redraw when the theme changes. */
export function useThemeName() {
  return useSyncExternalStore(subscribeTheme, () => document.documentElement.getAttribute('data-theme') ?? 'light')
}

/** Read CSS custom properties (e.g. '--accent') as strings, refreshed on theme change. */
export function useCssVars<K extends string>(names: readonly K[]): Record<K, string> {
  const theme = useThemeName()
  const [vars, setVars] = useState(() => readVars(names))
  const key = names.join(',')
  useEffect(() => {
    setVars(readVars(names))
  }, [theme, key])
  return vars
}

function readVars<K extends string>(names: readonly K[]) {
  const style = getComputedStyle(document.documentElement)
  return Object.fromEntries(names.map(n => [n, style.getPropertyValue(n).trim()])) as Record<K, string>
}

/** Canvas setup for crisp lines on high-density screens. Returns a 2D context scaled to CSS pixels. */
export function prepareCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  const dpr = window.devicePixelRatio || 1
  const w = Math.max(1, Math.round(width * dpr))
  const h = Math.max(1, Math.round(height * dpr))
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  return ctx
}
