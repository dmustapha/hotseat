// Pure logic of the availability gate. The LanguageModel global is a test double here, never a live Nano check:
// the real status in Chrome is read from #/smoke (DAMI-ASSIST).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DeviceUnavailableError, deviceAvailability, nanoPresent } from './device'

afterEach(() => vi.unstubAllGlobals())

describe('device availability', () => {
  it('answers unavailable and not present when LanguageModel is absent', async () => {
    expect(nanoPresent()).toBe(false)
    expect(await deviceAvailability()).toBe('unavailable')
  })
  it('passes the status through and asks for English text in and out', async () => {
    const availability = vi.fn().mockResolvedValue('downloadable')
    vi.stubGlobal('LanguageModel', { availability })
    expect(nanoPresent()).toBe(true)
    expect(await deviceAvailability()).toBe('downloadable')
    expect(availability.mock.calls[0][0]).toMatchObject({ expectedInputs: [{ type: 'text', languages: ['en'] }] })
  })
  it('treats a throwing availability() as unavailable', async () => {
    vi.stubGlobal('LanguageModel', { availability: vi.fn().mockRejectedValue(new Error('boom')) })
    expect(await deviceAvailability()).toBe('unavailable')
  })
  it('the refusal error says nothing was sent', () => {
    expect(new DeviceUnavailableError().message).toContain('nothing was sent')
  })
})
