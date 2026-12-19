import { parseHash } from './router'

type Va = (...args: unknown[]) => void

declare global {
  interface Window {
    va?: Va
    vaq?: unknown[][]
  }
}

const SITE_HOST = 'speech-from-scratch.vercel.app'

/** The page a hash shows, without the lesson step, so stepping through a lesson counts as one visit. */
export function pagePath(hash: string) {
  const r = parseHash(hash)
  if (r.name === 'lesson') return `/${r.module}/${r.lesson}`
  if (r.name === 'module') return `/${r.module}`
  if (r.name === 'section') return r.id ? `/${r.section}/${r.id}` : `/${r.section}`
  if (r.name === 'kit') return '/kit'
  return r.name === 'home' ? '/' : '/not-found'
}

/**
 * Counts page visits with Vercel Web Analytics, on the live site only. Its own
 * tracking ignores the hash, so each page is reported here. Recordings, answers
 * and progress are never sent.
 */
export function startAnalytics() {
  if (window.location.hostname !== SITE_HOST) return
  const va: Va = (...args) => (window.vaq ??= []).push(args)
  window.va ??= va
  const script = document.createElement('script')
  script.defer = true
  script.src = '/_vercel/insights/script.js'
  script.dataset.disableAutoTrack = '1'
  document.head.appendChild(script)

  let last = ''
  const report = () => {
    const path = pagePath(window.location.hash)
    if (path === last) return
    last = path
    window.va?.('pageview', { path, route: path })
  }
  report()
  window.addEventListener('hashchange', report)
}
