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

const sameLesson = (a: LessonProgress, b: LessonProgress) =>
  a.furthest === b.furthest && a.total === b.total && a.completed === b.completed && a.visited.join() === b.visited.join()

/**
 * Folds progress another tab wrote into this tab's, so neither loses steps the
 * other has not seen yet. An empty map is a reset and replaces everything; a
 * value that is not a JSON object is ignored. Returns `current` when nothing changes.
 */
export function mergeProgress(current: ProgressMap, raw: string | null): ProgressMap {
  let incoming: unknown
  try {
    incoming = JSON.parse(raw ?? '')
  } catch {
    return current
  }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return current
  const theirs = incoming as ProgressMap
  if (Object.keys(theirs).length === 0) return Object.keys(current).length === 0 ? current : {}
  let changed = false
  const next = { ...current }
  for (const [id, b] of Object.entries(theirs)) {
    const a = current[id]
    if (!a) {
      next[id] = b
      changed = true
      continue
    }
    const visited = [...new Set([...a.visited, ...b.visited])].filter(i => i < b.total).sort((x, y) => x - y)
    const merged = { visited, furthest: Math.max(a.furthest, b.furthest), total: b.total, completed: visited.length >= b.total }
    if (!sameLesson(a, merged)) {
      next[id] = merged
      changed = true
    }
  }
  return changed ? next : current
}

// Only this app's key in localStorage: other apps on the same origin, and clear(), leave progress alone.
function onStorage(e: StorageEvent) {
  if (e.key !== KEY || e.storageArea !== localStorage) return
  const next = mergeProgress(state, e.newValue)
  if (next !== state) {
    state = next
    listeners.forEach(l => l())
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  if (listeners.size === 1) window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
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
