// File: src/ai/marker.smoke.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn(), availability: vi.fn() }))
vi.mock('./hybrid', () => ({ callFeature: h.callFeature }))
vi.mock('./device', async () => {
  const actual = await vi.importActual<typeof import('./device')>('./device')
  return { ...actual, deviceAvailability: h.availability }
})

import { seedRubric } from '../seed/upper-gi-bleed'
import { DeviceUnavailableError } from './device'
import { markPoints } from './marker'

const verdict = '{"credited":true,"quote":"transfuse at 7","polarity":"affirms"}'

describe('marker', () => {
  beforeEach(() => {
    h.callFeature.mockReset()
    h.availability.mockReset()
  })
  it('asks Nano once per candidate point in prefer_on_device mode', async () => {
    h.availability.mockResolvedValue('available')
    h.callFeature.mockResolvedValue({ text: verdict, source: 'on_device', ms: 1, bytes: 0 })
    const out = await markPoints(seedRubric(), ['P2', 'P4'], 'transfuse at 7', false)
    expect(h.callFeature).toHaveBeenCalledTimes(2)
    expect(h.callFeature.mock.calls[0][0]).toMatchObject({ feature: 'marking', mode: 'prefer_on_device' })
    expect(out[0].verdict?.credited).toBe(true)
  })
  it('uses ONE batched cloud call when Nano is not ready', async () => {
    h.availability.mockResolvedValue('unavailable')
    h.callFeature.mockResolvedValue({ text: JSON.stringify({ verdicts: [{ pointId: 'P2', credited: true, quote: 'transfuse at 7', polarity: 'affirms' }] }), source: 'in_cloud', ms: 1, bytes: 9 })
    const out = await markPoints(seedRubric(), ['P2', 'P4'], 'transfuse at 7', false)
    expect(h.callFeature).toHaveBeenCalledTimes(1)
    expect(h.callFeature.mock.calls[0][0]).toMatchObject({ mode: 'only_in_cloud' })
    expect(out[1].verdict).toBeNull()
  })
  it('sends nothing under the privacy switch when Nano is not ready', async () => {
    h.availability.mockResolvedValue('unavailable')
    await expect(markPoints(seedRubric(), ['P2'], 'answer', true)).rejects.toBeInstanceOf(DeviceUnavailableError)
    expect(h.callFeature).not.toHaveBeenCalled()
  })
})
