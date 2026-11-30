import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn(), availability: vi.fn() }))
vi.mock('./hybrid', () => ({ callFeature: h.callFeature }))
vi.mock('./device', async () => {
  const actual = await vi.importActual<typeof import('./device')>('./device')
  return { ...actual, deviceAvailability: h.availability }
})

import { seedRubric } from '../seed/upper-gi-bleed'
import { APPEALS_MODEL } from './models'
import { markOnePoint, markPoints } from './marker'

const yes = '{"credited":true,"quote":"transfuse at 7","polarity":"affirms"}'

describe('marker edges', () => {
  beforeEach(() => {
    h.callFeature.mockReset()
    h.availability.mockReset()
  })

  it('under privacy with Nano ready pins every call to only_on_device', async () => {
    h.availability.mockResolvedValue('available')
    h.callFeature.mockResolvedValue({ text: yes, source: 'on_device', ms: 1, bytes: 0 })
    await markPoints(seedRubric(), ['P2', 'P4'], 'a', true)
    expect(h.callFeature.mock.calls.map(c => c[0].mode)).toEqual(['only_on_device', 'only_on_device'])
  })
  it('under privacy while Nano is downloadable or downloading, throws before any call', async () => {
    for (const s of ['downloadable', 'downloading']) {
      h.availability.mockResolvedValue(s)
      await expect(markPoints(seedRubric(), ['P2'], 'secret answer', true)).rejects.toThrow(/nothing was sent/)
    }
    expect(h.callFeature).not.toHaveBeenCalled()
  })
  it('a failed on-device call becomes no vote for that point only', async () => {
    h.availability.mockResolvedValue('available')
    h.callFeature.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ text: yes, source: 'on_device', ms: 1, bytes: 0 })
    const out = await markPoints(seedRubric(), ['P2', 'P4'], 'a', false)
    expect(out[0]).toEqual({ pointId: 'P2', verdict: null, source: null })
    expect(out[1].verdict?.credited).toBe(true)
  })
  it('a failed or malformed batched cloud call gives every point no vote', async () => {
    h.availability.mockResolvedValue('unavailable')
    h.callFeature.mockRejectedValueOnce(new Error('429'))
    expect((await markPoints(seedRubric(), ['P2', 'P4'], 'a', false)).every(g => g.verdict === null)).toBe(true)
    h.callFeature.mockResolvedValueOnce({ text: 'garbage', source: 'in_cloud', ms: 1, bytes: 1 })
    expect((await markPoints(seedRubric(), ['P2'], 'a', false))[0].verdict).toBeNull()
  })
  it('a batch row with the wrong shape is no vote, a missing polarity defaults to absent', async () => {
    h.availability.mockResolvedValue('unavailable')
    const verdicts = [{ pointId: 'P2', credited: 'yes', quote: 'q' }, { pointId: 'P4', credited: true, quote: 'q' }]
    h.callFeature.mockResolvedValue({ text: JSON.stringify({ verdicts }), source: 'in_cloud', ms: 1, bytes: 1 })
    const out = await markPoints(seedRubric(), ['P2', 'P4'], 'a', false)
    expect(out[0].verdict).toBeNull()
    expect(out[1].verdict?.polarity).toBe('absent')
  })
  it('skips unknown point ids and makes no call for an empty list', async () => {
    h.availability.mockResolvedValue('available')
    expect(await markPoints(seedRubric(), ['P99'], 'a', false)).toEqual([])
    expect(h.callFeature).not.toHaveBeenCalled()
  })
  it('passes the examiner question into the prompt', async () => {
    h.availability.mockResolvedValue('available')
    h.callFeature.mockResolvedValue({ text: yes, source: 'on_device', ms: 1, bytes: 0 })
    await markPoints(seedRubric(), ['P2'], 'under seven', false, 'At what haemoglobin?')
    expect(h.callFeature.mock.calls[0][0].prompt).toContain('EXAMINER ASKED: At what haemoglobin?')
  })
  it('markOnePoint uses the mode it is given and never throws', async () => {
    h.callFeature.mockResolvedValue({ text: yes, source: 'in_cloud', ms: 1, bytes: 1 })
    const ok = await markOnePoint(seedRubric().points[0], 'a', 'only_in_cloud')
    expect(h.callFeature.mock.calls[0][0].mode).toBe('only_in_cloud')
    expect(ok.source).toBe('in_cloud')
    h.callFeature.mockRejectedValue(new Error('x'))
    expect((await markOnePoint(seedRubric().points[0], 'a', 'only_on_device')).verdict).toBeNull()
  })
  it('the appeals model is one switchable string constant defaulting to flash-lite', () => {
    expect(APPEALS_MODEL).toBe('gemini-3.5-flash-lite')
  })
})

describe('marker: the privacy switch is read again before anything is sent', () => {
  beforeEach(() => {
    h.callFeature.mockReset()
    h.availability.mockReset()
  })
  it('flipped on while availability is checked: the cloud batch is never called', async () => {
    let privacy = false
    h.availability.mockImplementation(async () => {
      privacy = true
      return 'unavailable'
    })
    await expect(markPoints(seedRubric(), ['P2'], 'secret answer', () => privacy)).rejects.toThrow(/nothing was sent/)
    expect(h.callFeature).not.toHaveBeenCalled()
  })
  it('flipped on between two on-device points: the second is pinned to the device', async () => {
    let privacy = false
    h.availability.mockResolvedValue('available')
    h.callFeature.mockImplementation(async () => {
      privacy = true
      return { text: yes, source: 'on_device', ms: 1, bytes: 0 }
    })
    await markPoints(seedRubric(), ['P2', 'P4'], 'a', () => privacy)
    expect(h.callFeature.mock.calls.map(c => c[0].mode)).toEqual(['prefer_on_device', 'only_on_device'])
  })
})
