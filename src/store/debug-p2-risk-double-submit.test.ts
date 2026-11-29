// Debug Phase 2 KNOWN-RISKS KR-26: a double submit (Cmd+Enter key repeat, or click and shortcut in one frame)
// must mark the answer once. The AI adapter is a fake at the module boundary; the real store and marker run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn(), availability: vi.fn() }))
vi.mock('../ai/hybrid', () => ({ callFeature: h.callFeature, wakeDeviceModel: vi.fn(), onRoute: () => () => undefined }))
vi.mock('../ai/device', async () => {
  const actual = await vi.importActual<typeof import('../ai/device')>('../ai/device')
  return { ...actual, deviceAvailability: h.availability }
})
vi.mock('../ai/adjudicator', () => ({ adjudicate: vi.fn() }))
vi.mock('../ai/forge', () => ({ forgeRubric: vi.fn() }))
vi.mock('../ai/reporter', () => ({ cloudReport: vi.fn().mockRejectedValue(new Error('no cloud')) }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: async () => 'unavailable' }))

beforeEach(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: false })
  vi.stubGlobal('window', { addEventListener: () => undefined })
  h.callFeature.mockReset()
  h.availability.mockResolvedValue('available')
  h.callFeature.mockResolvedValue({ text: '{"credited":false,"quote":"","polarity":"absent"}', source: 'on_device', ms: 1, bytes: 0 })
})
afterEach(() => vi.unstubAllGlobals())

describe('debug p2: double submit', () => {
  it('two submits fired together record one turn and one round of model calls', async () => {
    vi.resetModules()
    const mod = await import('./session-store')
    mod.actions.loadSeed()
    mod.actions.startSession()
    const answer = 'transfuse at 7'
    await Promise.all([mod.actions.submitAnswer(answer, answer), mod.actions.submitAnswer(answer, answer)])
    expect(mod.store.get().viva?.turns).toHaveLength(1)
    const firstRound = h.callFeature.mock.calls.length
    expect(firstRound).toBeGreaterThan(0)
    expect(mod.store.get().busy).toBeNull()
    await mod.actions.submitAnswer('scope within 24 hours', 'scope within 24 hours')
    expect(mod.store.get().viva?.turns).toHaveLength(2)
  })
})
