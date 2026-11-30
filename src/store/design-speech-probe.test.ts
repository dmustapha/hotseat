// The on-device speech probe must never run during page load (SpeechRecognition.available() crashed a stock Chromium renderer,
// found by headless measurement on 2026-11-30). Same fake boundary as session-store.test.ts: not a live speech check.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ availability: vi.fn(), speech: vi.fn() }))
vi.mock('../ai/hybrid', () => ({ callFeature: vi.fn(), wakeDeviceModel: vi.fn(), onRoute: () => () => undefined }))
vi.mock('../ai/device', async () => ({ ...(await vi.importActual<typeof import('../ai/device')>('../ai/device')), deviceAvailability: h.availability }))
vi.mock('../ai/adjudicator', () => ({ adjudicate: vi.fn() }))
vi.mock('../ai/forge', () => ({ forgeRubric: vi.fn() }))
vi.mock('../ai/reporter', () => ({ cloudReport: vi.fn() }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: h.speech }))

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: () => undefined })
  h.availability.mockReset().mockResolvedValue('available')
  h.speech.mockReset().mockResolvedValue('ready')
})
afterEach(() => vi.unstubAllGlobals())

describe('speech probe is gesture-only', () => {
  it('refreshDevice() on page load checks Nano and does not touch speech recognition', async () => {
    const { actions, store } = await import('./session-store')
    await actions.refreshDevice()
    expect(h.availability).toHaveBeenCalledTimes(1)
    expect(h.speech).not.toHaveBeenCalled()
    expect(store.get().device.speech).toBe('unavailable')
  })
  it('refreshSpeech() (called from a user gesture) probes once and records the answer', async () => {
    const { actions, store } = await import('./session-store')
    await actions.refreshSpeech()
    expect(h.speech).toHaveBeenCalledTimes(1)
    expect(store.get().device.speech).toBe('ready')
  })
  it('refreshDevice(true) (after the Wake click) probes both', async () => {
    const { actions } = await import('./session-store')
    await actions.refreshDevice(true)
    expect(h.availability).toHaveBeenCalledTimes(1)
    expect(h.speech).toHaveBeenCalledTimes(1)
  })
  it('App.tsx registers the probe on pointerdown and keydown, never on mount', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync('src/App.tsx', 'utf8')
    expect(src).toMatch(/addEventListener\('pointerdown', probeSpeech\)/)
    expect(src).toMatch(/addEventListener\('keydown', probeSpeech\)/)
    expect(src).not.toMatch(/refreshDevice\(true\)/)
  })
})
