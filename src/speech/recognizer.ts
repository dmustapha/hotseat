// File: src/speech/recognizer.ts
export type SpeechStatus = 'ready' | 'downloadable' | 'downloading' | 'unavailable'

interface AlternativeLike {
  transcript: string
}
interface ResultLike {
  isFinal: boolean
  0: AlternativeLike
}
interface ResultEventLike {
  results: ArrayLike<ResultLike>
}
interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally?: boolean
  /** Chrome contextual biasing (SpeechRecognitionPhrase). Absent on older Chrome. */
  phrases?: { push(...items: unknown[]): number }
  onresult: ((e: ResultEventLike) => void) | null
  onerror: ((e: { error?: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}
interface RecognitionCtor {
  new (): RecognitionLike
  available?(o: { langs: string[]; processLocally: boolean; quality?: string }): Promise<string> // [VERIFIED option name] RB-4
  install?(o: { langs: string[]; processLocally: boolean; quality?: string }): Promise<boolean> // [VERIFIED option name] RB-4
}

const ctor = (): RecognitionCtor | undefined => {
  const g = self as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return g.SpeechRecognition ?? g.webkitSpeechRecognition
}

/**
 * Best on-device quality this machine has a pack for. Measured on the demo Mac (Chrome 158, 2026-11-29): 'dictation'
 * and 'conversation' report "unavailable" while the default level reports "downloadable", so asking only for
 * 'dictation' (RB-4) made the install fail. Try dictation first, then fall back to the default level.
 */
async function pickQuality(C: RecognitionCtor, lang: string): Promise<{ quality?: string; status: string }> {
  for (const quality of ['dictation', undefined]) {
    const status = await C.available!({ langs: [lang], processLocally: true, ...(quality ? { quality } : {}) })
    if (status !== 'unavailable') return { quality, status }
  }
  return { status: 'unavailable' }
}

export async function localSpeechStatus(lang: string): Promise<SpeechStatus> {
  const C = ctor()
  if (!C || !C.available) return 'unavailable'
  try {
    const { status } = await pickQuality(C, lang) // stays 'downloadable' until install() has run
    if (status === 'available') return 'ready'
    if (status === 'downloadable' || status === 'downloading') return status
    return 'unavailable'
  } catch {
    return 'unavailable'
  }
}

/** Download the on-device language pack. Needs a user gesture. */
export async function installLocalPack(lang: string): Promise<boolean> {
  const C = ctor()
  if (!C || !C.install || !C.available) return false
  try {
    const { quality, status } = await pickQuality(C, lang)
    if (status === 'unavailable') return false
    return await C.install({ langs: [lang], processLocally: true, ...(quality ? { quality } : {}) })
  } catch {
    return false
  }
}

export interface Listening {
  stop(): void
}

/** Read by the dev hook window.__hotseat.speech so a judge can see recognition ran locally. */
export const speechDebug = { processLocally: false }

/**
 * Boost for each hint. Measured on the demo Mac (Chrome 158, local recognizer, synthetic voice, 3 sentences, one run, not an
 * accuracy claim, evidence/speech-hints-2026-11-29.json): no hints lost rare drug names, boost 10 invented words that
 * nobody said, boost 2 heard the rare words and invented nothing. Hints must stay gentle: a made-up word could earn a mark.
 */
export const HINT_BOOST = 2

export interface ListenOptions {
  lang: string
  /** Words the rubric expects (rare drug names and scores); applied only when the browser supports phrase hints. */
  hints?: string[]
  onText(text: string, final: boolean): void
  onEnd(): void
  onError(message: string): void
}

function applyHints(rec: RecognitionLike, hints: string[] | undefined): void {
  const Phrase = (self as unknown as { SpeechRecognitionPhrase?: new (text: string, boost: number) => unknown }).SpeechRecognitionPhrase
  if (!hints?.length || !rec.phrases || !Phrase) return
  try {
    rec.phrases.push(...hints.map(h => new Phrase(h, HINT_BOOST)))
  } catch {
    // Hints are an accuracy aid only: recognition still runs locally without them.
  }
}

/**
 * Start local recognition. Returns null (use typing) when local processing cannot be guaranteed:
 * no server-side recognition is ever used (amendment A5).
 */
export function listen(o: ListenOptions): Listening | null {
  const C = ctor()
  if (!C) return null
  const rec = new C()
  if (!('processLocally' in rec)) return null
  rec.lang = o.lang
  rec.continuous = true
  rec.interimResults = true
  rec.processLocally = true
  if (rec.processLocally !== true) return null
  applyHints(rec, o.hints)
  speechDebug.processLocally = true
  rec.onresult = e => {
    let text = ''
    let final = false
    for (let i = 0; i < e.results.length; i++) {
      text += e.results[i][0].transcript
      final = e.results[i].isFinal
    }
    o.onText(text.trim(), final)
  }
  rec.onerror = e => o.onError(e.error ?? 'speech error')
  rec.onend = () => o.onEnd()
  rec.start()
  return { stop: () => rec.stop() }
}
