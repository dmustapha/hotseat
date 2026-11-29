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

/**
 * Field by field, so a damaged value cannot become a wrong type. A privacy value that is present but not a boolean
 * fails closed (on): the student sees the switch on and can turn it off; answers never leave by accident.
 */
export const loadSettings = (): Settings => {
  const raw = load<unknown>(KEYS.settings, {})
  const s = (typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>
  return {
    privacy: 'privacy' in s ? s.privacy !== false : DEFAULT_SETTINGS.privacy,
    examDate: typeof s.examDate === 'string' && s.examDate.length <= 40 ? s.examDate : DEFAULT_SETTINGS.examDate,
    spoken: typeof s.spoken === 'boolean' ? s.spoken : DEFAULT_SETTINGS.spoken,
    lang: typeof s.lang === 'string' && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(s.lang) ? s.lang : DEFAULT_SETTINGS.lang,
  }
}
export const saveSettings = (s: Settings): boolean => save(KEYS.settings, s)
