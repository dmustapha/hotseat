import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings'
import { KEYS } from './storage'

let data: Map<string, string>
beforeEach(() => {
  data = new Map()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
})
afterEach(() => vi.unstubAllGlobals())

describe('settings', () => {
  it('defaults: privacy off, no exam date, typed first, en-NG', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS).toEqual({ privacy: false, examDate: null, spoken: false, lang: 'en-NG' })
  })
  it('saves and reloads a change', () => {
    saveSettings({ ...DEFAULT_SETTINGS, privacy: true, examDate: '2026-12-20' })
    expect(loadSettings().privacy).toBe(true)
    expect(loadSettings().examDate).toBe('2026-12-20')
  })
  it('an older saved shape missing new fields is filled from the defaults, and unknown input cannot unset them', () => {
    data.set(KEYS.settings, JSON.stringify({ privacy: true }))
    expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, privacy: true })
  })
  it('corrupt storage gives the defaults', () => {
    data.set(KEYS.settings, 'xx')
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })
})
