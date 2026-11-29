// File: src/domain/speechhints.ts
// Pure: the words the examiner expects, handed to the on-device recognizer as gentle hints.
import { normalise } from './text'
import type { Rubric } from './types'

export const MAX_HINTS = 40
const MIN_LENGTH = 4

/**
 * Anchor terms of every point, deduplicated, with trailing * removed. Digits and very short terms are skipped:
 * hints are for rare words the recognizer would otherwise mishear (pantoprazole, warfarin, Blatchford).
 */
export function speechHints(rubric: Rubric | null): string[] {
  if (!rubric) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const point of rubric.points) {
    for (const group of point.groups) {
      for (const raw of group.terms) {
        const term = raw.replace(/\*+$/, '').trim()
        const key = term.toLowerCase()
        if (term.length < MIN_LENGTH || !/[a-z]/i.test(term) || seen.has(key)) continue
        seen.add(key)
        out.push(term)
        if (out.length === MAX_HINTS) return out
      }
    }
  }
  return out
}

/**
 * Hint-echo guard. A biased recogniser can "hear" the hint list itself. A spoken transcript made ONLY of hint words
 * (three or more, nothing else) is treated as a possible mishearing and is not marked; the student says it again.
 */
export function isHintEcho(transcript: string, hints: string[]): boolean {
  const vocab = new Set(hints.flatMap(h => normalise(h).split(' ')).filter(w => w.length > 0))
  const words = normalise(transcript).split(' ').filter(w => w.length > 0)
  return words.length >= 3 && words.every(w => vocab.has(w))
}

export const HINT_ECHO_NOTE = 'The recogniser returned only the words the examiner expects, which can be a mishearing, so nothing was marked. Say it again in a sentence, or type it.'
