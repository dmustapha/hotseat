// File: src/speech/voice.ts
const PREFERRED = ['en-GB', 'en-NG', 'en-US']

export function pickVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in self)) return null
  const local = speechSynthesis.getVoices().filter(v => v.localService)
  for (const lang of PREFERRED) {
    const hit = local.find(v => v.lang.replace('_', '-').startsWith(lang))
    if (hit) return hit
  }
  return local[0] ?? null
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
  u.rate = 0.95
  u.onstart = () => hooks.onStart?.()
  u.onend = () => hooks.onEnd?.()
  u.onerror = () => hooks.onEnd?.()
  speechSynthesis.speak(u)
  return true
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in self) speechSynthesis.cancel()
}
