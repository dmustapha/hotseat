// File: src/domain/receipts.ts
import { normalise } from './text'
import { groupMatches } from './anchors'
import type { AnchorGroup } from './types'

export const MIN_NOTE_LINE_LENGTH = 8

/** Receipt side 1: the note line must appear verbatim in the student's notes. */
export function lineInNotes(noteLine: string, notes: string): boolean {
  const line = normalise(noteLine)
  return line.length >= MIN_NOTE_LINE_LENGTH && normalise(notes).includes(line)
}

/**
 * Receipt side 2: keep only the anchor groups that have at least one term occurring in the
 * note line, so a required term derives from the student's own words and not the model's.
 * Terms with no usable text are removed first.
 */
export function groupsWithReceipt(groups: AnchorGroup[], noteLine: string): AnchorGroup[] {
  return groups
    .map(g => ({ terms: g.terms.map(t => t.trim()).filter(t => t.replace(/\*/g, '').trim().length > 0) }))
    .filter(g => g.terms.length > 0 && groupMatches(g, noteLine))
}
