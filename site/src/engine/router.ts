import { useSyncExternalStore } from 'react'

/**
 * Hash routes:
 *   #/                                 home
 *   #/<module-slug>/<lesson-slug>/<n>  lesson at step n (1-based)
 *   #/practice, #/practice/<id>        practice exercises (also cheatsheets, blueprints)
 *   #/kit                              every figure-kit part, for authors and review
 * Hash routing keeps the build plain static files: no server rewrites needed.
 */
export type Route =
  | { name: 'home' }
  | { name: 'kit' }
  | { name: 'module'; module: string }
  | { name: 'lesson'; module: string; lesson: string; step: number }
  | { name: 'section'; section: Section; id: string | null }
  | { name: 'notFound'; path: string }

export const SECTIONS = ['practice', 'cheatsheets', 'blueprints'] as const
export type Section = (typeof SECTIONS)[number]
const isSection = (s: string): s is Section => (SECTIONS as readonly string[]).includes(s)

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/^\/+|\/+$/g, '')
  if (!path) return { name: 'home' }
  if (path === 'kit') return { name: 'kit' }
  const parts = path.split('/')
  if (isSection(parts[0]) && parts.length <= 2) return { name: 'section', section: parts[0], id: parts[1] ?? null }
  if (parts.length === 1) return { name: 'module', module: parts[0] }
  if (parts.length === 2 || parts.length === 3) {
    const step = parts[2] === undefined ? 1 : Number(parts[2])
    if (Number.isInteger(step) && step >= 1) return { name: 'lesson', module: parts[0], lesson: parts[1], step }
  }
  return { name: 'notFound', path }
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useHash() {
  return useSyncExternalStore(subscribe, () => window.location.hash)
}

export function useRoute() {
  return parseHash(useHash())
}

/** Go to a hash route. `replace` swaps the history entry instead of adding one. */
export function navigate(href: string, { replace = false } = {}) {
  const hash = href.startsWith('#') ? href : `#${href}`
  if (replace) {
    history.replaceState(null, '', hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = hash
  }
}
