// File: src/domain/hedge.ts
import { normalise } from './text'

const HEDGES = [
  'i think',
  'probably',
  'maybe',
  'perhaps',
  'not sure',
  'i guess',
  'sort of',
  'kind of',
  'might be',
  'possibly',
  'i believe',
]

/** A hedge flag is code, not a model opinion. */
export function isHedged(answer: string): boolean {
  const text = ` ${normalise(answer)} `
  return HEDGES.some(h => text.includes(` ${h} `))
}

export const COMMIT_LINE = 'Commit. Say it without "I think" or "probably".'
