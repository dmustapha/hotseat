// Debug Phase 6: AI-layer fixes from the Phase 5 ai/store critique. Only firebase/ai, app-check and ../firebase
// are fakes; the real marker, hybrid adapter and calibration runner run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ generateContent: vi.fn() }))
vi.mock('firebase/ai', async () => {
  const actual = await vi.importActual<typeof import('firebase/ai')>('firebase/ai')
  return { ...actual, getGenerativeModel: () => ({ generateContent: h.generateContent, initializeDeviceModel: vi.fn() }) }
})
vi.mock('firebase/app-check', () => ({ getToken: vi.fn() }))
vi.mock('../firebase', () => ({ ai: {}, appCheck: {} }))

import { markPoints } from './marker'
import { runAdjudicatorSpike, runCalibration } from '../calibration/run'
import { seedRubric } from '../seed/upper-gi-bleed'

const reply = (text: string, source = 'in_cloud') => ({ response: { text: () => text, inferenceSource: source } })

beforeEach(() => { h.generateContent.mockReset() })
afterEach(() => vi.unstubAllGlobals())

describe('S-8: the batched cloud path validates polarity like the single path', () => {
  it('an unknown polarity is read as absent, so it can never affirm', async () => {
    h.generateContent.mockResolvedValue(reply(JSON.stringify({ verdicts: [{ pointId: 'P2', credited: true, quote: 'transfuse at 7', polarity: 'AFFIRMS!!' }] })))
    const out = await markPoints(seedRubric(), ['P2'], 'transfuse at 7', false)
    expect(out[0].verdict?.polarity).toBe('absent')
  })
})

describe('M-4: failed model calls are counted, never scored as a model "no"', () => {
  it('a calibration run where every call fails reports 66 errors', async () => {
    h.generateContent.mockImplementation(async () => { throw new Error('429') })
    const r = await runCalibration(seedRubric(), () => undefined)
    expect(r.errors).toBe(66)
  })
  it('a clean run reports zero errors', async () => {
    h.generateContent.mockResolvedValue(reply('{"credited":false,"quote":"","polarity":"absent"}'))
    const r = await runCalibration(seedRubric(), () => undefined)
    expect(r.errors).toBe(0)
  })
  it('the adjudicator spike counts its failed calls', async () => {
    h.generateContent.mockImplementation(async () => { throw new Error('429') })
    const r = await runAdjudicatorSpike(seedRubric(), () => undefined)
    expect(r.errors).toBe(66)
  })
})
