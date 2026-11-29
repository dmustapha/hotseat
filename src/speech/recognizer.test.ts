// Pure-logic tests with a FAKE SpeechRecognition injected through the `self` global.
// These prove the guard logic only. They are NOT a live mic check: that is DAMI-ASSIST (#/smoke).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HINT_BOOST, installLocalPack, listen, localSpeechStatus, speechDebug } from './recognizer'

interface FakeOpts {
  available?: (o: unknown) => Promise<string>
  install?: (o: unknown) => Promise<boolean>
  lockLocal?: boolean
  noLocalProp?: boolean
}

function fakeCtor(o: FakeOpts = {}) {
  const instances: Array<Record<string, unknown>> = []
  class Rec {
    lang = ''
    continuous = false
    interimResults = false
    onresult: unknown = null
    onerror: unknown = null
    onend: unknown = null
    started = false
    stopped = false
    constructor() {
      if (!o.noLocalProp) {
        let v = false
        Object.defineProperty(this, 'processLocally', { get: () => (o.lockLocal ? false : v), set: (x: boolean) => { v = x }, enumerable: true })
      }
      instances.push(this as unknown as Record<string, unknown>)
    }
    start() { this.started = true }
    stop() { this.stopped = true }
    static available = o.available
    static install = o.install
  }
  return { Rec, instances }
}

const install = (Rec: unknown) => vi.stubGlobal('self', { SpeechRecognition: Rec })

beforeEach(() => {
  speechDebug.processLocally = false
})
afterEach(() => vi.unstubAllGlobals())

describe('local speech status', () => {
  it('is unavailable when the browser has no SpeechRecognition or no available()', async () => {
    vi.stubGlobal('self', {})
    expect(await localSpeechStatus('en-NG')).toBe('unavailable')
    install(fakeCtor().Rec)
    expect(await localSpeechStatus('en-NG')).toBe('unavailable')
  })
  it('maps available to ready and passes processLocally true with quality dictation', async () => {
    const available = vi.fn().mockResolvedValue('available')
    install(fakeCtor({ available }).Rec)
    expect(await localSpeechStatus('en-NG')).toBe('ready')
    expect(available).toHaveBeenCalledWith({ langs: ['en-NG'], processLocally: true, quality: 'dictation' })
  })
  it('passes downloadable and downloading through, anything else is unavailable', async () => {
    for (const [raw, want] of [['downloadable', 'downloadable'], ['downloading', 'downloading'], ['unavailable', 'unavailable'], ['weird', 'unavailable']]) {
      install(fakeCtor({ available: vi.fn().mockResolvedValue(raw) }).Rec)
      expect(await localSpeechStatus('en-NG')).toBe(want)
    }
  })
  it('treats a throwing available() as unavailable', async () => {
    install(fakeCtor({ available: vi.fn().mockRejectedValue(new Error('x')) }).Rec)
    expect(await localSpeechStatus('en-NG')).toBe('unavailable')
  })
})

describe('install local pack', () => {
  it('returns false without install support and on a throw, true on success with quality dictation', async () => {
    install(fakeCtor().Rec)
    expect(await installLocalPack('en-NG')).toBe(false)
    install(fakeCtor({ available: vi.fn().mockResolvedValue('downloadable'), install: vi.fn().mockRejectedValue(new Error('x')) }).Rec)
    expect(await installLocalPack('en-NG')).toBe(false)
    const inst = vi.fn().mockResolvedValue(true)
    install(fakeCtor({ available: vi.fn().mockResolvedValue('downloadable'), install: inst }).Rec)
    expect(await installLocalPack('en-NG')).toBe(true)
    expect(inst).toHaveBeenCalledWith({ langs: ['en-NG'], processLocally: true, quality: 'dictation' })
  })
  it('falls back to the default quality when dictation is unavailable (the demo Mac, Chrome 158)', async () => {
    const available = vi.fn(async (o: unknown) => ((o as { quality?: string }).quality === 'dictation' ? 'unavailable' : 'downloadable'))
    const inst = vi.fn().mockResolvedValue(true)
    install(fakeCtor({ available, install: inst }).Rec)
    expect(await localSpeechStatus('en-NG')).toBe('downloadable')
    expect(await installLocalPack('en-NG')).toBe(true)
    expect(inst).toHaveBeenCalledWith({ langs: ['en-NG'], processLocally: true })
  })
  it('does not install when no quality level has a pack', async () => {
    const inst = vi.fn()
    install(fakeCtor({ available: vi.fn().mockResolvedValue('unavailable'), install: inst }).Rec)
    expect(await installLocalPack('en-NG')).toBe(false)
    expect(inst).not.toHaveBeenCalled()
  })
})

describe('listen with phrase hints', () => {
  class Phrase {
    text: string
    boost: number
    constructor(text: string, boost: number) {
      this.text = text
      this.boost = boost
    }
  }
  const opts = (hints?: string[]) => ({ lang: 'en-NG', hints, onText: vi.fn(), onEnd: vi.fn(), onError: vi.fn() })

  it('passes each hint to the recognizer with the gentle boost', () => {
    const { Rec, instances } = fakeCtor()
    const pushed: unknown[] = []
    ;(Rec.prototype as unknown as { phrases: unknown }).phrases = { push: (...x: unknown[]) => pushed.push(...x) }
    vi.stubGlobal('self', { SpeechRecognition: Rec, SpeechRecognitionPhrase: Phrase })
    expect(listen(opts(['pantoprazole', 'warfarin']))).not.toBeNull()
    expect(instances).toHaveLength(1)
    expect(pushed).toEqual([new Phrase('pantoprazole', HINT_BOOST), new Phrase('warfarin', HINT_BOOST)])
    expect(HINT_BOOST).toBe(2)
  })
  it('still listens locally when the browser has no phrase support', () => {
    const { Rec } = fakeCtor()
    vi.stubGlobal('self', { SpeechRecognition: Rec })
    expect(listen(opts(['pantoprazole']))).not.toBeNull()
    expect(speechDebug.processLocally).toBe(true)
  })
  it('survives a browser that rejects the hints', () => {
    const { Rec } = fakeCtor()
    ;(Rec.prototype as unknown as { phrases: unknown }).phrases = { push: () => { throw new Error('nope') } }
    vi.stubGlobal('self', { SpeechRecognition: Rec, SpeechRecognitionPhrase: Phrase })
    expect(listen(opts(['pantoprazole']))).not.toBeNull()
  })
})

describe('listen', () => {
  const opts = (over = {}) => ({ lang: 'en-NG', onText: vi.fn(), onEnd: vi.fn(), onError: vi.fn(), ...over })

  it('returns null (typing takes over) when there is no recognizer', () => {
    vi.stubGlobal('self', {})
    expect(listen(opts())).toBeNull()
  })
  it('returns null when processLocally is not supported or cannot be set to true, and never starts', () => {
    const noProp = fakeCtor({ noLocalProp: true })
    install(noProp.Rec)
    expect(listen(opts())).toBeNull()
    const locked = fakeCtor({ lockLocal: true })
    install(locked.Rec)
    expect(listen(opts())).toBeNull()
    expect(locked.instances[0].started).toBe(false)
    expect(speechDebug.processLocally).toBe(false)
  })
  it('starts local recognition, joins results and reports final', () => {
    const f = fakeCtor()
    install(f.Rec)
    const o = opts()
    const l = listen(o)
    expect(l).not.toBeNull()
    const rec = f.instances[0] as { started: boolean; processLocally: boolean; lang: string; onresult: (e: unknown) => void; onerror: (e: unknown) => void; onend: () => void }
    expect(rec.started).toBe(true)
    expect(rec.processLocally).toBe(true)
    expect(rec.lang).toBe('en-NG')
    expect(speechDebug.processLocally).toBe(true)
    rec.onresult({ results: [{ isFinal: true, 0: { transcript: 'two big ' } }, { isFinal: false, 0: { transcript: 'cannulae ' } }] })
    expect(o.onText).toHaveBeenCalledWith('two big cannulae', false)
    rec.onerror({ error: 'no-speech' })
    rec.onerror({})
    expect(o.onError.mock.calls).toEqual([['no-speech'], ['speech error']])
    rec.onend()
    expect(o.onEnd).toHaveBeenCalled()
    l?.stop()
    expect((f.instances[0] as { stopped: boolean }).stopped).toBe(true)
  })
})
