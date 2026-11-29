// File: src/store/settings.ts
import { KEYS, load, save } from './storage'

export interface Settings {
  /** "Never send my answers": marking pinned on device, appeals and report locked. */
  privacy: boolean
  /** ISO date of the exam, sets the revision pace. */
  examDate: string | null
  /** Use the spoken loop when local recognition is ready. */
  spoken: boolean
  lang: string
}

export const DEFAULT_SETTINGS: Settings = { privacy: false, examDate: null, spoken: false, lang: 'en-NG' }

export const loadSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...load<Partial<Settings>>(KEYS.settings, {}) })
export const saveSettings = (s: Settings): void => save(KEYS.settings, s)
