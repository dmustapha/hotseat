// File: src/domain/receipts.ts
import { normalise } from './text'
import { groupMatches } from './anchors'
import type { AnchorGroup } from './types'

export const MIN_NOTE_LINE_LENGTH = 8

/** Receipt side 1: the note line must appear verbatim in the student's notes. */
export function lineInNotes(noteLine: string, notes: string): boolean {
  const line = normalise(noteLine)
  // Within ONE line of the notes: two lines glued together are not a receipt the Reveal rung can show.
  return line.length >= MIN_NOTE_LINE_LENGTH && notes.split(/\r?\n/).some(l => ` ${normalise(l)} `.includes(` ${line} `))
}

/** Words that match almost any answer: as an anchor term they would turn the keyword voter into a rubber stamp. */
const STOPWORDS = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'is', 'it', 'be', 'as', 'by', 'for', 'with', 'do', 'i', 'we', 'you', 'he', 'she', 'they', 'this', 'that', 'if', 'so', 'up', 'go', 'get', 'would', 'will'])
const MAX_TERMS = 12
const MAX_TERM_CHARS = 40

function usableTerm(term: string): boolean {
  const prefix = term.endsWith('*')
  const body = normalise(term.replace(/\*+\s*$/, ''))
  if (body.length === 0 || body.length > MAX_TERM_CHARS || STOPWORDS.has(body)) return false
  return !prefix || body.length >= 3
}

/**
 * Receipt side 2: keep only the anchor groups that have at least one term occurring in the
 * note line, so a required term derives from the student's own words and not the model's.
 * Terms with no usable text, stopwords and stems shorter than 3 letters ("a*") are removed first.
 */
export function groupsWithReceipt(groups: AnchorGroup[], noteLine: string): AnchorGroup[] {
  return groups
    .map(g => ({ terms: g.terms.map(t => t.trim()).filter(usableTerm).slice(0, MAX_TERMS) }))
    .filter(g => g.terms.length > 0 && groupMatches(g, noteLine))
}
