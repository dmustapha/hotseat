// Pure-logic tests with an in-memory FAKE localStorage injected as a global.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KEYS, load, save } from './storage'

let data: Map<string, string>
const fakeStorage = (over: Partial<Storage> = {}): Storage =>
  ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), ...over }) as Storage

beforeEach(() => {
  data = new Map()
  vi.stubGlobal('localStorage', fakeStorage())
})
afterEach(() => vi.unstubAllGlobals())

describe('storage', () => {
  it('round-trips JSON under a versioned key', () => {
    save(KEYS.settings, { privacy: true })
    expect(KEYS.settings).toMatch(/^hotseat\.v1\./)
    expect(load(KEYS.settings, null)).toEqual({ privacy: true })
  })
  it('returns the fallback for a missing key', () => {
    expect(load('nope', 7)).toBe(7)
  })
  it('returns the fallback for corrupt JSON instead of throwing', () => {
    data.set(KEYS.queue, '{not json')
    expect(load(KEYS.queue, [])).toEqual([])
  })
  it('keeps working when storage throws on read or write (private window, quota)', () => {
    vi.stubGlobal('localStorage', fakeStorage({ getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('quota') } }))
    expect(load('k', 'fallback')).toBe('fallback')
    expect(() => save('k', 1)).not.toThrow()
  })
  it('falls back when localStorage does not exist at all', () => {
    vi.unstubAllGlobals()
    expect(load('k', 'fb')).toBe('fb')
    expect(() => save('k', 1)).not.toThrow()
  })
  it('uses a distinct key per store', () => {
    expect(new Set(Object.values(KEYS)).size).toBe(Object.values(KEYS).length)
  })
})
