import { useSyncExternalStore } from 'react'

/**
 * Progress lives in localStorage under one key. A lesson counts as complete
 * once every step has been visited.
 */
export interface LessonProgress {
  /** 0-based indices of the steps the learner has seen. */
  visited: number[]
  /** Furthest step reached, 0-based. */
  furthest: number
  total: number
  completed: boolean
}

export type ProgressMap = Record<string, LessonProgress>

const KEY = 'sfs-progress-v1'
const listeners = new Set<() => void>()

function read(): ProgressMap {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as ProgressMap
  } catch {
    return {}
  }
}

let state: ProgressMap = read()

function write(next: ProgressMap) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Private windows can refuse storage. Progress then lasts for this visit only.
  }
  listeners.forEach(l => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = read()
      cb()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function useProgress() {
  return useSyncExternalStore(subscribe, () => state)
}

export function markVisited(lessonId: string, stepIndex: number, total: number) {
  const prev = state[lessonId] ?? { visited: [], furthest: 0, total, completed: false }
  if (prev.visited.includes(stepIndex) && prev.total === total) return
  const visited = [...new Set([...prev.visited, stepIndex])].filter(i => i < total).sort((a, b) => a - b)
  write({
    ...state,
    [lessonId]: { visited, furthest: Math.max(prev.furthest, stepIndex), total, completed: visited.length >= total },
  })
}

export function resetProgress() {
  write({})
}

/** How many of a lesson's "You'll learn" bullets are ticked: they tick in even slices as steps are visited. */
export function learnedCount(bullets: number, p: LessonProgress | undefined) {
  if (!p || bullets === 0) return 0
  if (p.completed) return bullets
  return Math.min(bullets, Math.floor(((p.furthest + 1) / p.total) * bullets))
}
