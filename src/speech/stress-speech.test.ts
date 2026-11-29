// Stress class 10: the speech recogniser. onerror codes, rapid start/stop, onend with no final result, a transcript
// that is only the bias hint words (hint hallucination), and listen() while the examiner is speaking.
// The recogniser is a FAKE class on globalThis; nothing here is Chrome's real recogniser (LEAD-BROWSER S1-S4).
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { micErrorNote, toggleListening } from './micControl'
import type { MicSlot } from './micControl'
import { listen } from './recognizer'
import { isHintEcho, speechHints } from '../domain/speechhints'
import { seedRubric } from '../seed/upper-gi-bleed'

class FakeRec {
  static made: FakeRec[] = []
  lang = ''
  continuous = false
  interimResults = false
  processLocally = false
  onresult: ((e: unknown) => void) | null = null
  onerror: ((e: { error?: string }) => void) | null = null
  onend: (() => void) | null = null
  started = 0
  stopped = 0
  constructor() {
    FakeRec.made.push(this)
  }
  start(): void {
    this.started++
  }
  stop(): void {
    this.stopped++
  }
}
afterEach(() => {
  vi.unstubAllGlobals()
  FakeRec.made = []
})
const opts = () => ({ lang: 'en-NG', onText: vi.fn(), onEnd: vi.fn(), onError: vi.fn() })

describe('stress speech: error codes become plain words', () => {
  it.each(['no-speech', 'not-allowed', 'network', 'audio-capture', 'service-not-allowed', 'language-not-supported', 'weird-new-code'])('%s', code => {
    const note = micErrorNote(code)
    expect(note).not.toMatch(new RegExp(code))
    expect(note.length).toBeGreaterThan(10)
  })
  it('"aborted" is our own stop and says nothing', () => expect(micErrorNote('aborted')).toBe(''))
  it('the recogniser forwards the raw code; the UI maps it (source: useAnswerInput uses micErrorNote)', () => {
    vi.stubGlobal('self', { SpeechRecognition: FakeRec })
    const o = opts()
    listen(o)
    FakeRec.made[0].onerror?.({ error: 'no-speech' })
    expect(o.onError).toHaveBeenCalledWith('no-speech')
    expect(readFileSync(new URL('../ui/useAnswerInput.ts', import.meta.url), 'utf8')).toMatch(/onError: code => setMicNote\(micErrorNote\(code\)\)/)
  })
})

describe('stress speech: rapid start/stop', () => {
  it('two presses in one frame start one recogniser and stop it; a third starts a fresh one', () => {
    vi.stubGlobal('self', { SpeechRecognition: FakeRec })
    const slot: MicSlot = { current: null }
    const start = () => listen(opts())
    toggleListening(slot, start)
    toggleListening(slot, start)
    expect(FakeRec.made).toHaveLength(1)
    expect(FakeRec.made[0].stopped).toBe(1)
    toggleListening(slot, start)
    expect(FakeRec.made).toHaveLength(2)
    expect(slot.current).not.toBeNull()
  })
  it('ten presses never leave more than one recogniser running', () => {
    vi.stubGlobal('self', { SpeechRecognition: FakeRec })
    const slot: MicSlot = { current: null }
    for (let i = 0; i < 10; i++) toggleListening(slot, () => listen(opts()))
    const running = FakeRec.made.filter(r => r.started > r.stopped)
    expect(running.length).toBe(0) // even count: the last press stopped it
    toggleListening(slot, () => listen(opts()))
    expect(FakeRec.made.filter(r => r.started > r.stopped)).toHaveLength(1)
  })
  it('no local recogniser (processLocally missing): listen returns null and the slot stays empty', () => {
    class NoLocal { start() {} stop() {} }
    vi.stubGlobal('self', { SpeechRecognition: NoLocal })
    const slot: MicSlot = { current: null }
    expect(toggleListening(slot, () => listen(opts()))).toBeNull()
    expect(slot.current).toBeNull()
  })
})

describe('stress speech: results', () => {
  it('onend with no final result keeps the interim text (it is what the student sees and edits)', () => {
    vi.stubGlobal('self', { SpeechRecognition: FakeRec })
    const o = opts()
    listen(o)
    const r = FakeRec.made[0]
    r.onresult?.({ results: [{ isFinal: false, 0: { transcript: 'transfuse below ' } }] })
    r.onend?.()
    expect(o.onText).toHaveBeenLastCalledWith('transfuse below', false)
    expect(o.onEnd).toHaveBeenCalled()
  })
  it('a transcript that is only the hint words is a hint echo; a real sentence with the same words is not', () => {
    const hints = speechHints(seedRubric())
    expect(isHintEcho(hints.join(' '), hints)).toBe(true)
    expect(isHintEcho(hints.slice(0, 3).join(', '), hints)).toBe(true)
    expect(isHintEcho('I would start pantoprazole and stop warfarin', hints)).toBe(false)
    expect(isHintEcho('pantoprazole', hints)).toBe(false) // a one-word answer is an answer, not an echo
  })
})

describe('stress speech: listen while the examiner speaks', () => {
  it('pressing Speak silences the examiner before the recogniser starts (echo guard)', () => {
    const src = readFileSync(new URL('../ui/useAnswerInput.ts', import.meta.url), 'utf8')
    const start = src.indexOf('toggleListening(micRef, () => {')
    expect(start).toBeGreaterThan(0)
    const body = src.slice(start, src.indexOf('listen({', start))
    expect(body).toMatch(/stopSpeaking\(\)/)
  })
})
