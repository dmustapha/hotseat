// Stress class 10 (store side): a spoken transcript that is only the hint words is not marked; the same words typed are.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { speechHints } from '../domain/speechhints'
import { seedRubric } from '../seed/upper-gi-bleed'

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

type Mod = typeof import('./session-store')
let mod: Mod
beforeEach(async () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: () => undefined })
  h.callFeature.mockReset().mockResolvedValue({ text: JSON.stringify({ credited: true, quote: 'pantoprazole', polarity: 'affirms' }), source: 'on_device', ms: 1, bytes: 0 })
  h.availability.mockReset().mockResolvedValue('available')
  vi.resetModules()
  mod = await import('./session-store')
  mod.actions.loadSeed()
  mod.actions.startSession()
})
afterEach(() => vi.unstubAllGlobals())

describe('stress speech store: hint hallucination guard', () => {
  it('an unedited spoken transcript equal to the hint list earns nothing and makes no model call', async () => {
    const echo = speechHints(seedRubric()).join(' ')
    await mod.actions.submitAnswer(echo, echo, true)
    expect(h.callFeature).not.toHaveBeenCalled()
    expect(mod.store.get().viva?.turns).toHaveLength(0)
    expect(mod.store.get().error).toMatch(/mishearing/)
  })
  it('the same words TYPED go through the normal two-voter marking (the guard is for the recogniser only)', async () => {
    const echo = speechHints(seedRubric()).join(' ')
    await mod.actions.submitAnswer(echo, echo, false)
    expect(h.callFeature).toHaveBeenCalled()
    expect(mod.store.get().viva?.turns).toHaveLength(1)
  })
})
