// File: src/speech/micControl.ts
import type { Listening } from './recognizer'

export interface MicSlot {
  current: Listening | null
}

/**
 * One recogniser at a time. The slot is read and written synchronously, so a second press in the same frame (before
 * React re-renders) stops the first recogniser instead of starting a second one whose handle would be lost.
 */
export function toggleListening(slot: MicSlot, start: () => Listening | null): Listening | null {
  if (slot.current) {
    slot.current.stop()
    slot.current = null
    return null
  }
  slot.current = start()
  return slot.current
}

/** Plain words for the recogniser's error codes. "aborted" is our own stop, so it says nothing. */
export function micErrorNote(code: string): string {
  const notes: Record<string, string> = {
    aborted: '',
    'no-speech': 'No speech was heard. Press Speak and try again, or type your answer.',
    'not-allowed': 'Chrome is blocking the microphone for this page. Allow it from the address bar, or type your answer.',
    'service-not-allowed': 'Chrome is blocking the microphone for this page. Allow it from the address bar, or type your answer.',
    'audio-capture': 'No microphone was found. Type your answer.',
    network: 'Recognition stopped because it needed a connection. Type your answer, or press Speak again.',
    'language-not-supported': 'The speech pack for this language is not on this laptop. Type your answer.',
  }
  return notes[code] ?? 'The microphone stopped. You can keep typing.'
}
