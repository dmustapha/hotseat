// File: src/ui/labels.ts
// Plain-language wording for the Routing Board and screens. Pure, no React, no SDK.
import type { DeviceAvailability } from '../ai/device'
import { INJECTION_NOTE } from '../domain/injection'
import { HINT_ECHO_NOTE } from '../domain/speechhints'
import type { AppealState, Feature, Mode, Rung, Source } from '../domain/types'
import { OTHER_TAB_NOTE, RESTORE_NOTE, STORAGE_NOTE } from '../store/restore'
import type { SpeechStatus } from '../speech/recognizer'

export function modeLabel(mode: Mode | 'locked'): string {
  const labels: Record<Mode | 'locked', string> = {
    only_in_cloud: 'Cloud only',
    prefer_on_device: 'Laptop first',
    only_on_device: 'Laptop only',
    prefer_in_cloud: 'Cloud first',
    locked: 'Locked',
  }
  return labels[mode]
}

export const sourcePhrase = (source: Source): string => (source === 'on_device' ? 'on this laptop' : 'in the cloud')

export type NanoView = DeviceAvailability | 'checking'

export function nanoLabel(a: NanoView): string {
  const labels: Record<NanoView, string> = {
    checking: 'checking',
    available: 'ready',
    downloadable: 'download once',
    downloading: 'downloading',
    unavailable: 'not on this machine',
  }
  return labels[a]
}

export function nanoSentence(a: NanoView): string {
  const sentences: Record<NanoView, string> = {
    checking: 'Checking this browser for Gemini Nano.',
    available: 'Gemini Nano is ready on this laptop, so marking keeps working without internet while this page stays open.',
    downloadable: 'Gemini Nano can be downloaded once. Do it on campus Wi-Fi; after that the viva keeps working if the connection drops while the page is open.',
    downloading: 'Gemini Nano is downloading. Keep this page open.',
    unavailable: 'Gemini Nano is not available in this browser.',
  }
  return sentences[a]
}

export function speechLabel(s: SpeechStatus): string {
  const labels: Record<SpeechStatus, string> = {
    ready: 'ready on this laptop',
    downloadable: 'speech pack not installed',
    downloading: 'speech pack downloading',
    unavailable: 'not available, typing only',
  }
  return labels[s]
}

export const kbLabel = (bytes: number): string => (bytes === 0 ? '0 KB' : `${(bytes / 1024).toFixed(1)} KB`)

/** The microphone line when local recognition is not ready, one plain sentence per state. */
export function micOffNote(s: SpeechStatus): string {
  const notes: Record<SpeechStatus, string> = {
    ready: '',
    downloadable: 'Microphone off: the speech pack for this laptop is not installed yet (Diagnostics can install it). Type your answer.',
    downloading: 'Microphone off: the speech pack is still downloading. Type your answer for now.',
    unavailable: 'Microphone off: this browser cannot recognise speech on the laptop, so typing is the way.',
  }
  return notes[s]
}

const GENERIC_ERROR = 'Something went wrong. Try again in a moment.'
const MAX_ERROR_CHARS = 160
const MARKED_PREFIX = 'Nothing was marked, and your answer is still in the box. '
/** Messages the app wrote itself: already plain, so no keyword in them (like "blocked") may reclassify them. */
const APP_NOTES = new Set([RESTORE_NOTE, STORAGE_NOTE, OTHER_TAB_NOTE, INJECTION_NOTE, HINT_ECHO_NOTE])
/** Raw JavaScript and stack text: never shown, whatever else the message says. */
const RAW_JS = /\b(?:Type|Syntax|Range|Reference|Firebase)Error\b|Cannot read|is not defined|is not a function|Unexpected (?:token|end)|undefined|\[object|\bnull\b|\bNaN\b|\bat\s+\S+.*:\d+(?::\d+)?|\.(?:js|ts|tsx|mjs)\b|node_modules/i

/** A passed-through message is shown only when it already reads as one short plain sentence. */
const isPlain = (m: string): boolean => m.length <= MAX_ERROR_CHARS && /\p{L}{3,}\s+\p{L}{2,}/u.test(m) && !/[\u0000-\u001f]/.test(m) && !looksLikeSdkText(m) && !RAW_JS.test(m)

/** Plain words for the errors a student can actually hit; the raw message stays in the console. Always one short sentence. */
export function friendlyError(raw: string): string {
  // Only the head is read: a longer message is never plain, and a megabyte of junk must not cost a regex scan.
  const message = (typeof raw === 'string' ? raw : String(raw ?? '')).slice(0, 2_000)
  if (APP_NOTES.has(message)) return message
  if (/nothing was sent/i.test(message) && isPlain(message)) return message
  // A marking call that failed keeps the turn: say what went wrong AND that the answer is still there.
  const failed = /^Nothing was marked: (.*)$/s.exec(message)
  if (failed) {
    const inner = friendlyError(failed[1])
    return `${MARKED_PREFIX}${inner}`.length <= MAX_ERROR_CHARS ? `${MARKED_PREFIX}${inner}` : inner
  }
  if (/did not answer within/i.test(message)) return 'The model took too long to answer, so nothing was marked. Try again.'
  // Chrome's Prompt API rejects an over-window input with QuotaExceededError: that is length, not the cloud quota.
  if (/input is too large|too long|context window|QuotaExceededError/i.test(message)) return 'The answer is too long for the model on this laptop. Shorten it and answer again.'
  const sentence = cloudErrorSentence(message)
  return isPlain(sentence) ? sentence : GENERIC_ERROR
}

/** The HTTP status the SDK puts in brackets ("[429 ]"), or a message that is only a status. */
const statusOf = (message: string): number | null => {
  const m = /\[(\d{3})\b|^\s*(\d{3})\s*$/.exec(message)
  return m ? Number(m[1] ?? m[2]) : null
}

/** Text only the SDK writes (URL, method name, error class): never shown to a student as it is. */
const looksLikeSdkText = (message: string): boolean => /https?:\/\/|generateContent|firebase|googleapis|\bAI\/|Error fetching/i.test(message)

/**
 * Classified by status and code words, never by loose words: the SDK text always contains "generateContent" and
 * "fetching", which made every cloud failure read as a busy quota.
 */
function cloudErrorSentence(message: string): string {
  const status = statusOf(message)
  if (status === 401 || status === 403 || /app.?check|recaptcha|permission.?denied|unauthenticated/i.test(message)) return 'The cloud could not verify this browser. Reload the page and try again.'
  if (status === 429 || /resource.?exhausted|quota|too many requests/i.test(message)) return 'The free cloud quota is busy right now. Wait a minute and try again.'
  if (status === 404 || /not.?found|model.*(not available|does not exist)/i.test(message)) return 'The cloud model is not available right now. Try again later.'
  if (/failed to fetch|fetch failed|network|offline|err_internet|dns/i.test(message)) return 'The cloud could not be reached. Check the connection and try again.'
  if ((status !== null && status >= 500) || /overloaded|unavailable|internal error|deadline/i.test(message)) return 'The cloud is overloaded. Wait a moment and try again.'
  if (/safety|blocked|prohibited/i.test(message)) return 'The cloud declined to read that answer. Rephrase it and try again.'
  return looksLikeSdkText(message) ? 'The cloud did not answer as expected. Try again in a moment.' : message
}

export function appealLabel(state: AppealState): string {
  const labels: Record<AppealState, string> = {
    none: '',
    queued: 'Appeal queued. It runs when data is available.',
    running: 'The cloud examiner is deciding.',
    upheld: 'Appeal upheld by the cloud examiner.',
    denied: 'Appeal denied. This is final for this session.',
    error: 'The appeal did not complete. You can try again.',
    locked: 'Appeals are locked while Never send my answers is on.',
  }
  return labels[state]
}

export const creditLabel = (credit: number, rung: Rung | null): string => `${credit.toFixed(2)}${rung ? `, ${rung}` : ''}`

/** The exam-date line on Home. */
export function examLine(days: number | null): string {
  if (days === null) return 'When is your viva? Set the date and the revision queue paces itself.'
  if (days < 0) return 'That viva date has passed. Set the next one and the revision queue paces itself.'
  if (days === 0) return 'Your viva is today. Who is examining you?'
  return `Your viva is in ${days} day${days === 1 ? '' : 's'}. Who is examining you?`
}


/** The one-line condition shown under a Routing Board row, or null when the row needs no remark. */
export function rowNote(feature: Feature, o: { online: boolean; privacy: boolean; nano: NanoView }): string | null {
  if (feature === 'marking' && o.privacy && o.nano !== 'available') return 'Locked: Never send my answers is on and Nano is not ready'
  // Offline marking needs the model ready on THIS laptop: never claim it for a machine still downloading or without Nano.
  if (feature === 'marking' && !o.online && o.nano !== 'available') return 'Needs Gemini Nano on this laptop or a connection'
  if (feature === 'marking' && o.nano === 'unavailable') return 'Cloud marking on this device'
  if (o.privacy && (feature === 'appeal' || feature === 'report')) return 'Locked by the privacy switch'
  if (o.online) return null
  const offline: Record<Feature, string> = { forge: 'Locked while offline', marking: 'Keeps working offline', appeal: 'Queued while offline', report: 'Templated while offline' }
  return offline[feature]
}

/** "Mozilla/5.0 ... Chrome/158.0.0.0 ..." becomes "Chrome 158"; anything else stays as the browser said it. */
export function browserLabel(ua: string): string {
  const m = /Chrome\/(\d+)/.exec(ua)
  return m ? `Chrome ${m[1]}` : ua
}

export function dateLabel(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** Shown under the notes box when the notes are longer than the forge reads. */
export function notesCapNote(length: number, cap: number): string | null {
  if (length <= cap) return null
  return `Your notes are ${length.toLocaleString('en-GB')} characters. Only the first ${cap.toLocaleString('en-GB')} go to the forge, so later lines cannot become points. Paste one topic at a time.`
}

/** Shown under the answer box near and over the cap. */
export function answerLengthNote(length: number, cap: number): string | null {
  if (length <= cap * 0.9) return null
  return length > cap ? `${length} of ${cap} characters: shorten the answer to send it.` : `${length} of ${cap} characters.`
}

/** Where marking happens, in a sentence: true to the device, because without Gemini Nano it runs in the cloud. */
export function markingPlace(availability: string, checked = true): string {
  if (!checked) return 'Marking happens on this laptop when Gemini Nano can run, and in the cloud when it cannot.'
  return availability === 'available' ? 'Marking happens on this laptop.' : 'Without Gemini Nano on this machine, marking runs in the cloud.'
}

/** Under the Calibration run button: the 66 checks cost cloud calls when Nano cannot run them. Null while the device is unknown or ready. */
export function calibrationCostNote(availability: string, checked: boolean): string | null {
  if (!checked || availability === 'available') return null
  return 'Without Gemini Nano on this machine, the 66 checks make 66 cloud calls and use the free quota.'
}

/** Shown when text is pasted into the answer box: the viva marks what you say, not what you copy. */
export const PASTE_NOTE = 'Paste is off in the viva: say it or type it from memory.'
