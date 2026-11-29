// File: src/speech/voice.ts
const PREFERRED = ['en-GB', 'en-NG', 'en-US']

/** macOS ships these as joke or effect voices. They must never read an exam question. */
const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Eddy|Flo|Fred|Good News|Grandma|Grandpa|Jester|Junior|Kathy|Organ|Ralph|Reed|Rocko|Sandy|Shelley|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/i
/** Apple's higher quality downloads (System Settings, Spoken Content, Manage Voices). They sound far less robotic. */
const HIGH_QUALITY = /(premium|enhanced|siri|neural|natural)/i
const GOOD_NAMES = /^(Ava|Zoe|Evan|Allison|Susan|Serena|Kate|Jamie|Oliver|Stephanie|Nathan|Tom|Samantha|Daniel|Moira|Karen|Tessa|Rishi|Fiona)\b/i

export function rankVoice(v: { name: string; lang: string; localService: boolean }): number {
  if (!v.localService || NOVELTY.test(v.name)) return -1
  const lang = v.lang.replace('_', '-')
  const at = PREFERRED.findIndex(p => lang.startsWith(p))
  // An English locale outside the preferred list (en-AU) scores 0 here, so it never outranks en-GB.
  const langScore = at < 0 ? 0 : PREFERRED.length - at
  if (!PREFERRED.some(p => lang.startsWith(p)) && !lang.startsWith('en')) return 0
  return (HIGH_QUALITY.test(v.name) ? 100 : 0) + (GOOD_NAMES.test(v.name) ? 50 : 0) + (lang.startsWith('en') ? 10 : 0) + langScore
}

// Chrome fills the voice list asynchronously; asking once at load means it is ready by the first question.
if (typeof self !== 'undefined' && 'speechSynthesis' in self) self.speechSynthesis.getVoices()

export function pickVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in self)) return null
  const ranked = speechSynthesis
    .getVoices()
    .map(v => ({ v, score: rankVoice(v) }))
    .filter(x => x.score >= 0)
    .sort((a, b) => b.score - a.score)
  return ranked[0]?.v ?? null
}

export interface SpeakHooks {
  onStart?: () => void
  onEnd?: () => void
}

/** Speak with a local voice. onStart and onEnd let the caller pause recognition (echo guard). */
export function speak(text: string, hooks: SpeakHooks = {}): boolean {
  const voice = pickVoice()
  if (!voice) return false
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.rate = 0.92
  u.onstart = () => hooks.onStart?.()
  u.onend = () => hooks.onEnd?.()
  u.onerror = () => hooks.onEnd?.()
  speechSynthesis.speak(u)
  return true
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in self) speechSynthesis.cancel()
}
