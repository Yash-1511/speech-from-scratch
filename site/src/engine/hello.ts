import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { sampleHello } from '../ui/audio/synth'

/**
 * "Your hello": the recording the learner makes in lesson 1, kept so later
 * lessons can show the same sound. It lives in IndexedDB (audio is too big for
 * localStorage) and never leaves the browser. Until the learner records, every
 * lesson gets the built-in sample hello instead.
 */

export const HELLO_SAMPLE_RATE = 16000
/** Longest hello kept, in seconds. Longer audio is cut. */
export const HELLO_MAX_SECONDS = 4

export interface Hello {
  /** Mono samples at 16 kHz, at most 4 s. */
  samples: Float32Array
  sampleRate: number
  /** True when this is the learner's own recording, false for the built-in sample. */
  isOwn: boolean
  /** "Your hello" or "Sample hello", for pickers and figure labels. */
  label: string
  /** False until storage has answered; `samples` is the sample until then. */
  ready: boolean
}

/** Where the hello is kept. IndexedDB in the browser, a Map in tests. */
export interface HelloStorage {
  load(): Promise<Float32Array | null>
  save(samples: Float32Array): Promise<void>
  remove(): Promise<void>
}

export interface HelloStore {
  subscribe(listener: () => void): () => void
  get(): Hello
  /** Reads the stored hello once; later calls return the same promise. */
  load(): Promise<void>
  /** Keeps `samples` (16 kHz mono) as the learner's hello, cut to 4 s. */
  save(samples: Float32Array): Promise<void>
  /** Forgets the learner's hello; lessons fall back to the sample. */
  clear(): Promise<void>
}

const maxLength = HELLO_MAX_SECONDS * HELLO_SAMPLE_RATE

export function createHelloStore(storage: HelloStorage | null, fallback: () => Float32Array = sampleHello): HelloStore {
  const listeners = new Set<() => void>()
  let sample: Float32Array | null = null
  const theSample = () => (sample ??= fallback())
  let state: Hello | null = null
  let loading: Promise<void> | null = null

  const own = (samples: Float32Array): Hello => ({ samples, sampleRate: HELLO_SAMPLE_RATE, isOwn: true, label: 'Your hello', ready: true })
  const fallbackState = (ready: boolean): Hello => ({ samples: theSample(), sampleRate: HELLO_SAMPLE_RATE, isOwn: false, label: 'Sample hello', ready })
  const set = (next: Hello) => {
    state = next
    listeners.forEach(l => l())
  }

  const store: HelloStore = {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    get: () => (state ??= fallbackState(storage === null)),
    load() {
      if (!storage) return Promise.resolve()
      loading ??= storage.load().then(
        samples => {
          // A save or clear that finished first is newer than what was stored.
          if (state?.ready) return
          set(samples?.length ? own(samples) : fallbackState(true))
        },
        () => set(fallbackState(true)),
      )
      return loading
    },
    async save(samples) {
      const kept = samples.slice(0, maxLength)
      set(own(kept))
      await storage?.save(kept)
    },
    async clear() {
      set(fallbackState(true))
      await storage?.remove()
    },
  }
  return store
}

const DB = 'sfs-hello'
const STORE = 'hello'
const KEY = 'v1'

function request<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

/** One object store holding one record: `{ samples, sampleRate, savedAt }`. */
export function indexedDbStorage(factory: IDBFactory = indexedDB): HelloStorage {
  let db: Promise<IDBDatabase> | null = null
  const open = () =>
    (db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const r = factory.open(DB, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(STORE)
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    }))
  const tx = async (mode: IDBTransactionMode) => (await open()).transaction(STORE, mode).objectStore(STORE)
  return {
    async load() {
      const rec = (await request((await tx('readonly')).get(KEY))) as { samples?: unknown; sampleRate?: number } | undefined
      return rec?.samples instanceof Float32Array && rec.sampleRate === HELLO_SAMPLE_RATE ? rec.samples : null
    },
    async save(samples) {
      await request((await tx('readwrite')).put({ samples, sampleRate: HELLO_SAMPLE_RATE, savedAt: Date.now() }, KEY))
    },
    async remove() {
      await request((await tx('readwrite')).delete(KEY))
    },
  }
}

// Private windows and old browsers can lack IndexedDB; the hello then lasts for this visit only.
export const helloStore = createHelloStore(typeof indexedDB === 'undefined' ? null : indexedDbStorage())

/** Keep `samples` (16 kHz mono) as the learner's hello. Lesson 1 calls this when they record or pick a file. */
export const saveHello = (samples: Float32Array) => helloStore.save(samples)

/** Forget the learner's hello and go back to the sample. */
export const clearHello = () => helloStore.clear()

/**
 * The learner's hello, or the built-in sample until they record one.
 *
 *   const hello = useHello()
 *   <Waveform samples={hello.samples} sampleRate={hello.sampleRate} />
 */
export function useHello(): Hello & { clear: () => Promise<void> } {
  const hello = useSyncExternalStore(helloStore.subscribe, helloStore.get)
  useEffect(() => {
    void helloStore.load()
  }, [])
  return useMemo(() => ({ ...hello, clear: clearHello }), [hello])
}
