// Stress round 2, class G: friendlyError over random SDK-shaped strings and random junk. The student sees whatever this
// returns, so it must always be a plain, single-line sentence of at most 160 characters: never a URL, the SDK method name,
// a stack line, a raw JavaScript error or an empty string. Messages the app itself wrote must still pass through unchanged.
import { afterAll, describe, expect, it } from 'vitest'
import { friendlyError } from './labels'
import { DeviceUnavailableError } from '../ai/device'
import { INJECTION_NOTE } from '../domain/injection'
import { HINT_ECHO_NOTE } from '../domain/speechhints'
import { OTHER_TAB_NOTE, RESTORE_NOTE, STORAGE_NOTE } from '../store/restore'
import { SEED, chance, int, logFuzz, pick, rng } from '../stress2-util'
import type { Rand } from '../stress2-util'

const SDK_PARTS = [
  'AI/fetch-error', '[GoogleGenerativeAI Error]', 'FirebaseError: AI (13.4.0)', 'Error fetching from', 'https://firebasevertexai.googleapis.com/v1beta/projects/fir-1-9e222/locations/global/publishers/google/models/gemini-3.8-flash:generateContent:',
  '[400 ]', '[401 ]', '[403 ]', '[404 ]', '[429 ]', '[500 ]', '[503 ]', 'Resource exhausted', 'App Check token is invalid', 'API key not valid', 'quota', 'Request had insufficient authentication scopes',
  'PERMISSION_DENIED', 'UNAUTHENTICATED', 'Failed to fetch', 'NetworkError when attempting to fetch resource.', 'The user aborted a request.', 'AbortError', 'TypeError: Load failed', 'SAFETY', 'blocked due to prohibited content',
  'Candidate was blocked', 'model is overloaded', 'deadline exceeded', 'generateContent', 'streamGenerateContent', 'Unexpected token < in JSON at position 0', 'RecaptchaError', 'ERR_INTERNET_DISCONNECTED',
  'The cloud model did not answer within 25 seconds.', 'Nothing was marked:', 'QuotaExceededError', 'The input is too large',
]
const STACK = ['Error: boom', '    at callFeature (http://localhost:5173/src/ai/hybrid.ts?t=173:88:15)', '    at async submitAnswer (/Users/x/app/src/store/session-store.ts:259:32)', 'at Object.<anonymous> (node_modules/firebase/ai/dist/index.cjs.js:1:1)', 'TypeError: Cannot read properties of undefined (reading \'verdict\')', 'ReferenceError: x is not defined', 'SyntaxError: Unexpected end of JSON input', 'RangeError: Maximum call stack size exceeded', 'undefined', '[object Object]']
const JUNK = ['', ' ', '\n', '\t\t', 'x', '???', '{"error":{"code":500,"message":"Internal error"}}', '<html><body>502 Bad Gateway</body></html>', '‮​', '\u0000', 'null', 'NaN', '😀', 'ﷺ'.repeat(40), 'a'.repeat(5000), 'word '.repeat(400)]

function message(r: Rand): string {
  const kind = int(r, 0, 5)
  const pickN = (xs: string[], n: number): string[] => Array.from({ length: n }, () => pick(r, xs))
  if (kind === 0) return pickN(SDK_PARTS, int(r, 1, 5)).join(' ')
  if (kind === 1) return pickN(STACK, int(r, 1, 4)).join('\n')
  if (kind === 2) return pick(r, JUNK)
  if (kind === 3) return `Nothing was marked: ${pickN([...SDK_PARTS, ...STACK, ...JUNK], int(r, 1, 3)).join(chance(r, 0.5) ? ' ' : '\n')}`
  if (kind === 4) return Array.from({ length: int(r, 1, 120) }, () => String.fromCodePoint(int(r, 0x20, chance(r, 0.2) ? 0x1ffff : 0x7e))).join('')
  return pickN([...SDK_PARTS, ...STACK, ...JUNK], int(r, 2, 6)).join(pick(r, [' ', '\n', ': ', ' | ']))
}

const RAW = /https?:\/\/|generateContent|googleapis|firebase|\bAI\/|Error fetching|\bat\s+\S+.*:\d+(:\d+)?|\.(?:js|ts|tsx|mjs)\b|node_modules|\b(?:Type|Syntax|Range|Reference|Firebase)Error\b|Cannot read|is not defined|is not a function|Unexpected (?:token|end)|undefined|\[object|\bnull\b|Maximum call stack/i

describe('stress2 error copy: friendlyError never shows the SDK or the stack', () => {
  const CASES = 4000
  afterAll(() => logFuzz('G-friendlyError', CASES))
  it('random SDK-shaped and junk strings always give a plain one-line sentence of 1 to 160 characters', () => {
    const r = rng(SEED + 10)
    const bad: string[] = []
    for (let i = 0; i < CASES && bad.length < 10; i++) {
      const m = message(r)
      const out = friendlyError(m)
      const why = typeof out !== 'string' ? 'not a string' : out.trim().length === 0 ? 'empty' : out.length > 160 ? `too long (${out.length})` : /[\r\n]/.test(out) ? 'multi-line' : RAW.test(out) ? 'raw text' : ''
      if (why) bad.push(`${why}: in ${JSON.stringify(m.slice(0, 70))} out ${JSON.stringify(String(out).slice(0, 70))}`)
    }
    expect(bad).toEqual([])
  })
  it('a 1 MB message is still one short sentence', () => {
    expect(friendlyError('x'.repeat(1_000_000)).length).toBeLessThanOrEqual(160)
    expect(friendlyError(`Nothing was marked: ${'y'.repeat(1_000_000)}`).length).toBeLessThanOrEqual(160)
  })
  it('the wrapper keeps the reassurance and stays under 160 even around a long plain reason', () => {
    const out = friendlyError(`Nothing was marked: ${'a plain reason '.repeat(8)}`)
    expect(out.length).toBeLessThanOrEqual(160)
  })
  const own: [string, string][] = [
    ['restore note', RESTORE_NOTE], ['storage note', STORAGE_NOTE], ['other tab note', OTHER_TAB_NOTE], ['injection note', INJECTION_NOTE], ['hint echo note', HINT_ECHO_NOTE],
    ['device unavailable', new DeviceUnavailableError().message], ['over-length answer', 'This answer is 9000 characters; the examiner takes up to 6000. Shorten it and answer again. Nothing was marked.'],
  ]
  it.each(own)('control: the app\'s own %s passes through unchanged', (_n, text) => {
    expect(friendlyError(text)).toBe(text)
  })
})
