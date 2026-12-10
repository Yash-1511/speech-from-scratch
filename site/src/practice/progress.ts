import { useSyncExternalStore } from 'react'

/** Practice results live in localStorage under their own key, next to lesson progress. */
export interface PracticeResult {
  /** Option ids in the order the learner tried them. */
  tried: string[]
  solved: boolean
  /** The first pick was a right answer. */
  firstTry: boolean
}

export type PracticeMap = Record<string, PracticeResult>

const KEY = 'sfs-practice-v1'
const listeners = new Set<() => void>()

function read(): PracticeMap {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as PracticeMap
  } catch {
    return {}
  }
}

let state: PracticeMap = read()

function write(next: PracticeMap) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Private windows can refuse storage. Results then last for this visit only.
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

export function usePracticeProgress() {
  return useSyncExternalStore(subscribe, () => state)
}

export function recordPick(id: string, option: string, right: boolean) {
  const prev = state[id] ?? { tried: [], solved: false, firstTry: false }
  const first = prev.tried.length === 0
  write({
    ...state,
    [id]: {
      tried: prev.tried.includes(option) ? prev.tried : [...prev.tried, option],
      solved: prev.solved || right,
      firstTry: prev.firstTry || (first && right),
    },
  })
}

export function resetPractice(id?: string) {
  if (!id) return write({})
  const next = { ...state }
  delete next[id]
  write(next)
}
