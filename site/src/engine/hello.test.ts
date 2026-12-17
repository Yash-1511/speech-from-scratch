import { describe, expect, it } from 'vitest'
import { sampleHello } from '../ui/audio/synth'
import { HELLO_MAX_SECONDS, HELLO_SAMPLE_RATE, createHelloStore, type HelloStorage } from './hello'

/** An in-memory stand-in for IndexedDB that counts its calls. */
function memoryStorage(initial: Float32Array | null = null) {
  let kept = initial
  const calls = { load: 0, save: 0, remove: 0 }
  const storage: HelloStorage = {
    load: async () => (calls.load++, kept),
    save: async s => {
      calls.save++
      kept = s
    },
    remove: async () => {
      calls.remove++
      kept = null
    },
  }
  return { storage, calls, kept: () => kept }
}

const fallback = new Float32Array([0.1, 0.2, 0.3])

describe('hello store', () => {
  it('gives the sample, not ready, until storage answers', async () => {
    const { storage } = memoryStorage()
    const store = createHelloStore(storage, () => fallback)
    expect(store.get()).toMatchObject({ samples: fallback, isOwn: false, label: 'Sample hello', ready: false, sampleRate: HELLO_SAMPLE_RATE })
    await store.load()
    expect(store.get()).toMatchObject({ samples: fallback, isOwn: false, ready: true })
  })

  it('loads a stored hello once and tells subscribers', async () => {
    const mine = new Float32Array([0.5, -0.5])
    const { storage, calls } = memoryStorage(mine)
    const store = createHelloStore(storage, () => fallback)
    let heard = 0
    store.subscribe(() => heard++)
    await Promise.all([store.load(), store.load()])
    await store.load()
    expect(calls.load).toBe(1)
    expect(heard).toBe(1)
    expect(store.get()).toMatchObject({ samples: mine, isOwn: true, label: 'Your hello', ready: true })
  })

  it('saves a hello, cut to the longest allowed length', async () => {
    const { storage, kept } = memoryStorage()
    const store = createHelloStore(storage, () => fallback)
    const long = new Float32Array((HELLO_MAX_SECONDS + 1) * HELLO_SAMPLE_RATE).fill(0.25)
    await store.save(long)
    expect(store.get().isOwn).toBe(true)
    expect(store.get().samples.length).toBe(HELLO_MAX_SECONDS * HELLO_SAMPLE_RATE)
    expect(kept()?.length).toBe(HELLO_MAX_SECONDS * HELLO_SAMPLE_RATE)

    // A second visit reads it back.
    const again = createHelloStore(storage, () => fallback)
    await again.load()
    expect(again.get()).toMatchObject({ isOwn: true, samples: kept() })
  })

  it('keeps a save made before the stored hello finished loading', async () => {
    const { storage } = memoryStorage(new Float32Array([0.9]))
    const store = createHelloStore(storage, () => fallback)
    const loading = store.load()
    const fresh = new Float32Array([0.1, 0.1])
    await store.save(fresh)
    await loading
    expect(store.get().samples).toEqual(fresh)
  })

  it('clear forgets the hello and goes back to the sample', async () => {
    const { storage, calls, kept } = memoryStorage(new Float32Array([0.4]))
    const store = createHelloStore(storage, () => fallback)
    await store.load()
    await store.clear()
    expect(calls.remove).toBe(1)
    expect(kept()).toBeNull()
    expect(store.get()).toMatchObject({ samples: fallback, isOwn: false, ready: true })
  })

  it('falls back to the sample when storage fails', async () => {
    const store = createHelloStore({ load: () => Promise.reject(new Error('blocked')), save: async () => {}, remove: async () => {} }, () => fallback)
    await store.load()
    expect(store.get()).toMatchObject({ samples: fallback, isOwn: false, ready: true })
  })

  it('works without storage for this visit only', async () => {
    const store = createHelloStore(null, () => fallback)
    expect(store.get().ready).toBe(true)
    await store.save(new Float32Array([0.3]))
    expect(store.get().isOwn).toBe(true)
  })
})

describe('sampleHello', () => {
  it('is a short, loud-enough clip inside [-1, 1]', () => {
    const x = sampleHello()
    expect(x.length / HELLO_SAMPLE_RATE).toBeGreaterThan(1.5)
    expect(x.length / HELLO_SAMPLE_RATE).toBeLessThan(HELLO_MAX_SECONDS)
    const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    expect(peak).toBeCloseTo(0.85, 5)
  })
})
