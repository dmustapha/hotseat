// File: src/ui/useAnswerInput.ts
// Owns the answer box: typed text, optional local speech, and the examiner's voice. Typed and spoken answers share one submit path.
import { useCallback, useEffect, useRef, useState } from 'react'
import { micErrorNote, toggleListening } from '../speech/micControl'
import { listen } from '../speech/recognizer'
import type { Listening } from '../speech/recognizer'
import { speak, stopSpeaking } from '../speech/voice'
import { actions, store } from '../store/session-store'

export interface AnswerInput {
  text: string
  setText(t: string): void
  /** Replace the box with a canned input (judge tray). It is typed text, marked by the same pipeline. */
  fill(t: string): void
  recognised: string
  listening: boolean
  micNote: string
  toggleMic(): void
  submit(): Promise<void>
}

export function useAnswerInput(promptText: string, spoken: boolean, lang: string, hints: string[] = []): AnswerInput {
  const [text, setText] = useState('')
  const [recognised, setRecognised] = useState('')
  const [mic, setMic] = useState<Listening | null>(null)
  const [micNote, setMicNote] = useState('')
  const micRef = useRef<Listening | null>(null)
  useEffect(() => {
    micRef.current = mic
  }, [mic])

  useEffect(() => {
    if (!spoken || !promptText) return
    micRef.current?.stop()
    // Echo guard: the mic stops when the examiner starts talking. The end of the question never touches the mic,
    // so a recognizer the student started afterwards keeps its handle (Stop still works, no second recognizer).
    speak(promptText, { onStart: () => { micRef.current?.stop(); setMic(null) } })
  }, [promptText, spoken])

  useEffect(() => () => {
    micRef.current?.stop()
    stopSpeaking()
  }, [])

  const stopMic = useCallback(() => {
    micRef.current?.stop()
    micRef.current = null
    setMic(null)
  }, [])

  const toggleMic = (): void => {
    // The ref, not the rendered state: two presses in one frame must not start two recognisers.
    const wasListening = micRef.current !== null
    const l = toggleListening(micRef, () => {
      stopSpeaking() // the mic must not hear the examiner's own voice
      return listen({
        lang,
        hints,
        onText: t => {
          setRecognised(t)
          setText(t)
        },
        onEnd: () => {
          micRef.current = null
          setMic(null)
        },
        onError: code => setMicNote(micErrorNote(code)),
      })
    })
    if (!wasListening) setMicNote(l ? '' : 'This browser cannot recognise speech on the laptop only, so the microphone is off. Type your answer instead.')
    setMic(l)
  }

  const submit = async (): Promise<void> => {
    stopMic()
    const sent = text
    const fromSpeech = recognised !== '' && recognised === sent
    await actions.submitAnswer(sent, recognised || sent, fromSpeech)
    if (store.get().error === null) {
      // Keep anything the student typed while the answer was being marked.
      setText(t => (t === sent ? '' : t))
      setRecognised('')
    }
  }

  const fill = (t: string): void => {
    setText(t)
    setRecognised('')
  }
  return { text, setText, fill, recognised, listening: mic !== null, micNote, toggleMic, submit }
}
