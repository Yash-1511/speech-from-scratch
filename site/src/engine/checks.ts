import { useSyncExternalStore } from 'react'

/**
 * Answer history for check steps, in localStorage next to progress. One record
 * per check, keyed `<lesson id>#<check id>`. Only the learner's own answers are
 * kept here: no scores leave the browser.
 */
export interface CheckRecord {
  /** Whether the first answer on the latest attempt was right. */
  firstTry: boolean
  /** When the check was last answered, ms since the epoch. */
  lastSeen: number
  /** How many times it has been answered (one per visit, however many retries). */
  seen: number
  /** How many of those visits started with a wrong answer. */
  misses: number
}

export type CheckMap = Record<string, CheckRecord>

const KEY = 'sfs-checks-v1'
const listeners = new Set<() => void>()

export const checkKey = (lessonId: string, checkId: string) => `${lessonId}#${checkId}`

function read(): CheckMap {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as CheckMap
  } catch {
    return {}
  }
}

let state: CheckMap = read()

function write(next: CheckMap) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Private windows can refuse storage. History then lasts for this visit only.
  }
  listeners.forEach(l => l())
}

const isRecord = (v: unknown): v is CheckRecord =>
  !!v && typeof v === 'object' && typeof (v as CheckRecord).firstTry === 'boolean' && typeof (v as CheckRecord).lastSeen === 'number'

/**
 * Folds history another tab wrote into this tab's. For each check the record
 * answered most recently wins. An empty map is a reset and replaces everything;
 * a value that is not a JSON object is ignored. Returns `current` when nothing changes.
 */
export function mergeChecks(current: CheckMap, raw: string | null): CheckMap {
  let incoming: unknown
  try {
    incoming = JSON.parse(raw ?? '')
  } catch {
    return current
  }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return current
  const theirs = incoming as Record<string, unknown>
  if (Object.keys(theirs).length === 0) return Object.keys(current).length === 0 ? current : {}
  let changed = false
  const next = { ...current }
  for (const [key, b] of Object.entries(theirs)) {
    if (!isRecord(b)) continue
    const a = current[key]
    if (!a || b.lastSeen > a.lastSeen) {
      next[key] = b
      changed = true
    }
  }
  return changed ? next : current
}

// Only this app's key: other apps on the same origin, and clear(), leave the history alone.
function onStorage(e: StorageEvent) {
  if (e.key !== KEY || e.storageArea !== localStorage) return
  const next = mergeChecks(state, e.newValue)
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

export function useChecks() {
  return useSyncExternalStore(subscribe, () => state)
}

/** Record the first answer of an attempt. Retries in the same attempt are not recorded. */
export function recordCheck(key: string, firstTry: boolean, now = Date.now()) {
  const prev = state[key]
  write({ ...state, [key]: { firstTry, lastSeen: now, seen: (prev?.seen ?? 0) + 1, misses: (prev?.misses ?? 0) + (firstTry ? 0 : 1) } })
}

export function resetChecks() {
  write({})
}

const HOUR = 3_600_000
const DAY = 24 * HOUR

/**
 * Chooses up to `n` checks for Quick review from `keys` (the checks of lessons
 * the learner has completed). Missed checks come first once an hour has passed,
 * then checks never answered, then checks answered right more than a day ago,
 * oldest first. Checks answered recently are left alone: spacing is the point.
 * Ties keep the order of `keys`.
 */
export function pickReview(keys: string[], records: CheckMap, now: number, n = 2): string[] {
  const scored: { key: string; score: number; i: number }[] = []
  keys.forEach((key, i) => {
    const r = records[key]
    const age = r ? now - r.lastSeen : 0
    let score: number
    if (!r) score = 2
    else if (!r.firstTry) score = age >= HOUR ? 3 + Math.min(age / DAY, 30) / 100 : -1
    else score = age >= DAY ? 1 + Math.min(age / DAY, 30) / 100 : -1
    if (score >= 0) scored.push({ key, score, i })
  })
  return scored
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, n)
    .map(s => s.key)
}
