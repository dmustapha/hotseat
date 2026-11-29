// Pure-logic tests with a FAKE speechSynthesis. Not a live voice check (DAMI-ASSIST on #/smoke).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pickVoice, rankVoice, speak, stopSpeaking } from './voice'

const voice = (lang: string, localService = true, name = lang) => ({ lang, localService, name }) as SpeechSynthesisVoice

function fakeSynth(voices: SpeechSynthesisVoice[]) {
  const spoken: Array<{ text: string; voice: unknown; onstart?: () => void; onend?: () => void; onerror?: () => void }> = []
  const synth = { getVoices: () => voices, cancel: vi.fn(), speak: (u: unknown) => spoken.push(u as never) }
  class Utt {
    voice: unknown
    rate = 1
    onstart?: () => void
    onend?: () => void
    onerror?: () => void
    text: string
    constructor(text: string) {
      this.text = text
    }
  }
  vi.stubGlobal('self', { speechSynthesis: synth })
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('SpeechSynthesisUtterance', Utt)
  return { synth, spoken }
}

afterEach(() => vi.unstubAllGlobals())

describe('voice ranking', () => {
  it('prefers Premium and Enhanced voices over the basic ones', () => {
    fakeSynth([voice('en-GB', true, 'Daniel'), voice('en-US', true, 'Ava (Premium)'), voice('en-GB', true, 'Serena (Enhanced)')])
    expect(pickVoice()?.name).toMatch(/Premium|Enhanced/)
  })
  it('never picks a novelty voice when a normal one exists', () => {
    fakeSynth([voice('en-GB', true, 'Eddy (English (United Kingdom))'), voice('en-GB', true, 'Grandpa (English (United Kingdom))'), voice('en-US', true, 'Samantha')])
    expect(pickVoice()?.name).toBe('Samantha')
    expect(rankVoice({ name: 'Zarvox', lang: 'en-US', localService: true })).toBe(-1)
  })
  it('rejects online voices and falls back to a non-novelty voice when no English one exists', () => {
    expect(rankVoice({ name: 'Google UK English Male', lang: 'en-GB', localService: false })).toBe(-1)
    fakeSynth([voice('de-DE', true, 'Anna'), voice('en-GB', false, 'Google UK English Female')])
    expect(pickVoice()?.name).toBe('Anna')
  })
})

describe('voice', () => {
  it('prefers en-GB over en-NG over en-US among local voices, ignoring remote ones', () => {
    fakeSynth([voice('en-US'), voice('en-GB', false), voice('en_NG'), voice('fr-FR')])
    expect(pickVoice()?.lang).toBe('en_NG')
    fakeSynth([voice('en-US'), voice('en-GB')])
    expect(pickVoice()?.lang).toBe('en-GB')
  })
  it('falls back to the first local voice, and to null when there is none or no synthesis', () => {
    fakeSynth([voice('de-DE'), voice('fr-FR')])
    expect(pickVoice()?.lang).toBe('de-DE')
    fakeSynth([voice('en-GB', false)])
    expect(pickVoice()).toBeNull()
    vi.stubGlobal('self', {})
    expect(pickVoice()).toBeNull()
  })
  it('speak returns false with no voice and nothing is spoken', () => {
    const f = fakeSynth([])
    expect(speak('hello')).toBe(false)
    expect(f.spoken).toHaveLength(0)
  })
  it('speak cancels earlier speech, sets the local voice and fires the echo-guard hooks', () => {
    const f = fakeSynth([voice('en-GB')])
    const hooks = { onStart: vi.fn(), onEnd: vi.fn() }
    expect(speak('Why transfuse?', hooks)).toBe(true)
    expect(f.synth.cancel).toHaveBeenCalled()
    const u = f.spoken[0]
    expect(u.text).toBe('Why transfuse?')
    u.onstart?.()
    u.onend?.()
    u.onerror?.()
    expect(hooks.onStart).toHaveBeenCalledTimes(1)
    expect(hooks.onEnd).toHaveBeenCalledTimes(2)
  })
  it('speak works without hooks and stopSpeaking is safe without synthesis', () => {
    const f = fakeSynth([voice('en-GB')])
    expect(speak('hi')).toBe(true)
    f.spoken[0].onstart?.()
    stopSpeaking()
    expect(f.synth.cancel).toHaveBeenCalledTimes(2)
    vi.stubGlobal('self', {})
    expect(() => stopSpeaking()).not.toThrow()
  })
})
