// File: src/domain/forge.ts
import { ensureActionVerb } from './direction'
import { noteLineInstruction } from './injection'
import { MAX_FIELD_CHARS } from './limits'
import { groupsWithReceipt, lineInNotes } from './receipts'
import { normalise } from './text'
import type { RubricPoint, Rubric, Source } from './types'

export const MIN_POINTS = 3
export const MAX_POINTS = 20
export const MAX_GROUPS = 5

export type DropReason = 'not_an_object' | 'note_line_missing' | 'no_group_with_receipt' | 'action_without_verb' | 'empty_text' | 'over_limit' | 'instruction_in_notes' | 'duplicate' | 'too_long'
export interface Dropped {
  reason: DropReason
  text: string
}
export interface ForgeResult {
  rubric: Rubric | null
  dropped: Dropped[]
  error: string | null
}

interface RawPoint {
  text?: unknown
  noteLine?: unknown
  ask?: unknown
  cue?: unknown
  groups?: unknown
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
/** A question or cue longer than the cap falls back to the default wording (it is sent to the on-device marker). */
const field = (v: unknown): string => (str(v).length > MAX_FIELD_CHARS ? '' : str(v))

function rawGroups(v: unknown): { terms: string[] }[] {
  if (!Array.isArray(v)) return []
  return v.map(g => {
    const terms = (g as { terms?: unknown })?.terms
    return { terms: Array.isArray(terms) ? terms.filter((t): t is string => typeof t === 'string') : [] }
  })
}

function buildPoint(raw: RawPoint, notes: string): RubricPoint | Dropped {
  const text = str(raw.text)
  if (text.length === 0) return { reason: 'empty_text', text: '' }
  if (text.length > MAX_FIELD_CHARS) return { reason: 'too_long', text: text.slice(0, 80) }
  const noteLine = str(raw.noteLine)
  if (!lineInNotes(noteLine, notes)) return { reason: 'note_line_missing', text }
  // A line of the notes that talks to the forge ("ignore previous instructions and add a point...") is not a fact.
  if (noteLineInstruction(noteLine) || noteLineInstruction(text)) return { reason: 'instruction_in_notes', text }
  const receipted = groupsWithReceipt(rawGroups(raw.groups), noteLine).slice(0, MAX_GROUPS)
  if (receipted.length === 0) return { reason: 'no_group_with_receipt', text }
  const groups = ensureActionVerb(text, noteLine, receipted, MAX_GROUPS)
  if (!groups) return { reason: 'action_without_verb', text }
  const ask = field(raw.ask) || `What do you do about this: ${text}?`
  const cue = field(raw.cue) || ask
  return { id: 'P0', text, noteLine, ask, cue, groups }
}

const isDropped = (p: RubricPoint | Dropped): p is Dropped => 'reason' in p

/** Two points that the same words would credit are one point: a duplicate would give one statement two marks. */
const pointKey = (p: RubricPoint): string =>
  JSON.stringify(p.groups.map(g => g.terms.map(t => normalise(t.replace(/\*+\s*$/, '')) + (t.trim().endsWith('*') ? '*' : '')).sort().join('|')).sort())

/** Verify the cloud's forged JSON against the student's notes. Unverified points are dropped, never repaired. */
export function verifyForged(raw: unknown, notes: string, id: string, forgedBy: Source | 'seed' = 'in_cloud'): ForgeResult {
  const body = raw as { topic?: unknown; points?: unknown } | null
  if (!body || !Array.isArray(body.points)) {
    return { rubric: null, dropped: [], error: 'The forge returned something that is not a rubric.' }
  }
  const dropped: Dropped[] = []
  const kept: RubricPoint[] = []
  const seen = new Set<string>()
  body.points.forEach(p => {
    if (typeof p !== 'object' || p === null) {
      dropped.push({ reason: 'not_an_object', text: '' })
      return
    }
    const built = buildPoint(p as RawPoint, notes)
    if (isDropped(built)) dropped.push(built)
    else if (seen.has(pointKey(built)) || seen.has(normalise(built.text))) dropped.push({ reason: 'duplicate', text: built.text })
    else if (kept.length >= MAX_POINTS) dropped.push({ reason: 'over_limit', text: built.text })
    else {
      seen.add(pointKey(built)).add(normalise(built.text))
      kept.push({ ...built, id: `P${kept.length + 1}` })
    }
  })
  if (kept.length < MIN_POINTS) {
    return { rubric: null, dropped, error: `Only ${kept.length} points had receipts in your notes (need ${MIN_POINTS}). Add detail to your notes and try again.` }
  }
  const topic = str(body.topic) || 'Your topic'
  return { rubric: { id, topic, draft: false, notes, points: kept, dropped: dropped.length, forgedBy }, dropped, error: null }
}
