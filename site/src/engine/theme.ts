import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const listeners = new Set<() => void>()

const current = (): Theme => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')

export function useTheme(): Theme {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    current,
  )
}

export function setTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme)
  try {
    localStorage.setItem('sfs-theme', theme)
  } catch {
    // Storage can be blocked; the theme still applies for this visit.
  }
  listeners.forEach(l => l())
}

export const toggleTheme = () => setTheme(current() === 'dark' ? 'light' : 'dark')
