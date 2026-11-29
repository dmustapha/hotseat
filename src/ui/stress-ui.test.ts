// Stress (UI copy of the failure paths): what the student actually reads after a 429 mid-viva, a failed appeal, an
// over-long answer or notes, a passed exam date, and a deep link to #/viva with nothing loaded. Server render over the
// real store with FAKE AI adapters (as render.test.ts); a real browser is LEAD-BROWSER.
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import type { ComponentType } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { answerLengthNote, examLine, friendlyError, notesCapNote } from './labels'

const h = vi.hoisted(() => ({ callFeature: vi.fn(), availability: vi.fn(), adjudicate: vi.fn(), app: (): unknown => ({}) }))
vi.mock('../ai/hybrid', () => ({ callFeature: h.callFeature, wakeDeviceModel: vi.fn(), appCheckStatus: vi.fn().mockResolvedValue('ok'), onRoute: () => () => undefined }))
vi.mock('../ai/device', async () => {
  const actual = await vi.importActual<typeof import('../ai/device')>('../ai/device')
  return { ...actual, deviceAvailability: h.availability }
})
vi.mock('../ai/adjudicator', () => ({ adjudicate: h.adjudicate }))
vi.mock('../ai/forge', () => ({ forgeRubric: vi.fn() }))
vi.mock('../ai/reporter', () => ({ cloudReport: vi.fn().mockRejectedValue(new Error('no cloud')) }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: vi.fn().mockResolvedValue('unavailable'), speechDebug: { processLocally: false } }))
vi.mock('./hooks', () => ({ useApp: () => h.app(), useRoute: () => 'viva', go: vi.fn() }))

type Store = typeof import('../store/session-store')
let s: Store
const render = async (file: string): Promise<string> => {
  const mod = (await import(file)) as { default: ComponentType }
  return renderToString(createElement(mod.default)).replaceAll('<!-- -->', '')
}

beforeEach(async () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: () => undefined, location: { hash: '' } })
  h.availability.mockResolvedValue('unavailable')
  h.callFeature.mockReset()
  h.adjudicate.mockReset()
  vi.resetModules()
  s = await import('../store/session-store')
  h.app = () => s.store.get()
  s.actions.loadSeed()
  s.actions.startSession()
})
afterEach(() => vi.unstubAllGlobals())

describe('stress UI: what a 429 mid-viva looks like', () => {
  it('the Viva shows plain words, keeps the question, and has no raw SDK text', async () => {
    h.callFeature.mockRejectedValue(new Error('FirebaseError: [429 Too Many Requests] Resource has been exhausted (e.g. check quota).'))
    await s.actions.submitAnswer('transfuse below 7', 'transfuse below 7')
    const html = await render('./Viva')
    expect(html).toContain('Nothing was marked, and your answer is still in the box. The free cloud quota is busy right now.')
    expect(html).not.toContain('429 Too Many')
    expect(html).toContain('Walk me through it')
  })
  it('a failed appeal on the Mark Sheet reads plain words, not "[429 ...]"', async () => {
    h.callFeature.mockResolvedValue({ text: JSON.stringify({ verdicts: [] }), source: 'in_cloud', ms: 1, bytes: 1 })
    h.adjudicate.mockRejectedValue(new Error('[429 Too Many Requests] Resource exhausted'))
    await s.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    await s.actions.drainQueue()
    const html = await render('./Viva')
    expect(html).toContain('The appeal did not complete. You can try again. The free cloud quota is busy right now.')
    expect(html).not.toContain('[429')
  })
  it('a deep link to #/viva with nothing loaded shows the empty state with a way forward', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined })
    vi.resetModules()
    s = await import('../store/session-store')
    h.app = () => s.store.get()
    const html = await render('./Viva')
    expect(html).toContain('No viva running')
    expect(html).toContain('href="#/rubric"')
  })
})

describe('stress UI: caps and dates are visible, never silent', () => {
  it('notes over 12,000 characters say how much the forge reads; shorter notes say nothing', () => {
    expect(notesCapNote(100_000, 12_000)).toMatch(/100,000 characters. Only the first 12,000 go to the forge/)
    expect(notesCapNote(11_999, 12_000)).toBeNull()
    expect(readFileSync(new URL('./Home.tsx', import.meta.url), 'utf8')).toMatch(/notesCapNote\(notes\.length, MAX_NOTES_CHARS\)/)
  })
  it('an answer near the cap shows a counter; over the cap the Answer button is disabled', () => {
    expect(answerLengthNote(5_000, 6_000)).toBeNull()
    expect(answerLengthNote(5_500, 6_000)).toBe('5500 of 6000 characters.')
    expect(answerLengthNote(6_001, 6_000)).toMatch(/shorten the answer/)
    expect(readFileSync(new URL('./Viva.tsx', import.meta.url), 'utf8')).toMatch(/canSend = !marking && !tooLong/)
  })
  it('a passed exam date never reads "today"', () => {
    expect(examLine(-1)).not.toMatch(/today/)
    expect(friendlyError('QuotaExceededError: The input is too large.')).not.toMatch(/cloud quota/)
  })
})
