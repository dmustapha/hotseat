// Debug Phase 2 KNOWN-RISKS KR-12 (ADR-E1 follow-up): the 25 s ceiling covered only only_in_cloud calls, so a hung
// on-device or prefer_in_cloud call could leave the viva on "Marking" for good. Every mode now has a ceiling.
import { afterEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ generateContent: vi.fn() }))
vi.mock('firebase/ai', async () => {
  const actual = await vi.importActual<typeof import('firebase/ai')>('firebase/ai')
  return { ...actual, getGenerativeModel: () => ({ generateContent: h.generateContent, initializeDeviceModel: vi.fn() }) }
})
vi.mock('firebase/app-check', () => ({ getToken: vi.fn() }))
vi.mock('../firebase', () => ({ ai: {}, appCheck: {} }))

import { Schema } from 'firebase/ai'
import { CLOUD_TIMEOUT_MS, DEVICE_TIMEOUT_MS, callFeature } from './hybrid'
import { markPoints } from './marker'
import { seedRubric } from '../seed/upper-gi-bleed'

const schema = Schema.object({ properties: { ok: Schema.boolean() } })
const base = { feature: 'marking' as const, schema, system: 's', prompt: 'p' }

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  h.generateContent.mockReset()
})

describe('debug p2: every model call has a ceiling', () => {
  it.each(['prefer_on_device', 'only_on_device', 'prefer_in_cloud'] as const)('a hung %s call becomes an error', async mode => {
    vi.useFakeTimers()
    h.generateContent.mockReturnValue(new Promise(() => undefined))
    const call = callFeature({ ...base, mode })
    const assertion = expect(call).rejects.toThrow(/did not answer within 45 seconds/)
    await vi.advanceTimersByTimeAsync(DEVICE_TIMEOUT_MS + 10)
    await assertion
  })
  it('the on-device ceiling is longer than a cold Nano create and the cloud ceiling is unchanged', () => {
    expect(DEVICE_TIMEOUT_MS).toBeGreaterThan(10_300 * 2)
    expect(CLOUD_TIMEOUT_MS).toBe(25_000)
  })
  it('a hung on-device marking call ends as no vote, so the answer is never credited by a timeout', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('LanguageModel', { availability: async () => 'available' })
    h.generateContent.mockReturnValue(new Promise(() => undefined))
    const marked = markPoints(seedRubric(), ['P2'], 'transfuse below 7', false)
    await vi.advanceTimersByTimeAsync(DEVICE_TIMEOUT_MS + 10)
    const out = await marked
    expect(out).toEqual([{ pointId: 'P2', verdict: null, source: null }])
  })
})
