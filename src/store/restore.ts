// File: src/store/restore.ts
// Saved state from this browser may be from an older build, hand-edited or half-written. Anything that is not the
// shape the screens read is dropped (never rendered), and the student is told, instead of a white screen.
import type { AppealState, LedgerEntry, Rubric, RubricPoint, VivaState } from '../domain/types'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const strArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr)

const isPoint = (p: unknown): p is RubricPoint =>
  isObj(p) && isStr(p.id) && isStr(p.text) && isStr(p.noteLine) && isStr(p.ask) && isStr(p.cue) &&
  Array.isArray(p.groups) && p.groups.length > 0 && p.groups.every(g => isObj(g) && strArray(g.terms))

export function isRubric(v: unknown): v is Rubric {
  return isObj(v) && isStr(v.id) && isStr(v.topic) && isStr(v.notes) && typeof v.draft === 'boolean' && Array.isArray(v.points) && v.points.length > 0 && v.points.every(isPoint)
}

const APPEAL_STATES: AppealState[] = ['none', 'queued', 'running', 'upheld', 'denied', 'error', 'locked']
const PROMPT_KINDS = ['open', 'more', 'targeted', 'reveal', 'done']

const isProgress = (p: unknown, id: string): boolean =>
  isObj(p) && p.pointId === id && isStr(p.status) && typeof p.credit === 'number' && Number.isFinite(p.credit) &&
  isObj(p.appeal) && APPEAL_STATES.includes(p.appeal.state as AppealState)

export function isViva(v: unknown): v is VivaState {
  if (!isObj(v) || !isRubric(v.rubric) || !strArray(v.order) || !isObj(v.progress) || !Array.isArray(v.turns)) return false
  if (typeof v.startedAt !== 'number' || typeof v.probes !== 'number' || !isObj(v.prompt) || !PROMPT_KINDS.includes(v.prompt.kind as string)) return false
  const ids = new Set((v.rubric as Rubric).points.map(p => p.id))
  const promptPoint = (v.prompt as Record<string, unknown>).pointId
  // A prompt that asks about a point the rubric no longer has would render a question nobody can answer.
  if (promptPoint !== null && promptPoint !== undefined && !(isStr(promptPoint) && ids.has(promptPoint))) return false
  const progress = v.progress
  return v.order.every(id => ids.has(id) && isProgress(progress[id], id)) && v.turns.every(t => isObj(t) && isStr(t.answer))
}

/** A ledger entry the revision queue can schedule from: whole-number box and due day, named point. */
export const isLedgerEntry = (e: unknown): e is LedgerEntry =>
  isObj(e) && isStr(e.topicId) && isStr(e.pointId) && Number.isInteger(e.box) && Number.isInteger(e.dueDay)

/**
 * A reload during an appeal leaves its point "running" with no call in flight, and canAppeal refuses a running point,
 * so it was stuck for good. On load it goes back to queued when its job is still waiting, otherwise to error (re-appealable).
 */
export function settleInterrupted(viva: VivaState, hasJob: (pointId: string) => boolean): VivaState {
  let progress = viva.progress
  viva.order.forEach(id => {
    const p = progress[id]
    if (p.appeal.state !== 'running') return
    const appeal = hasJob(id) ? { ...p.appeal, state: 'queued' as const } : { ...p.appeal, state: 'error' as const, reason: 'The page was reloaded while the cloud was deciding. Press Appeal to try again.' }
    progress = { ...progress, [id]: { ...p, appeal } }
  })
  return progress === viva.progress ? viva : { ...viva, progress }
}

export const RESTORE_NOTE = 'Part of your saved session could not be read (it came from an older version or was damaged), so it was cleared. Everything else was kept.'
export const STORAGE_NOTE = 'This browser is not saving Hot Seat (storage is full or blocked, as in a private window). Your session works until you close this tab.'
export const OTHER_TAB_NOTE = 'Hot Seat is open in another tab. Use one tab: whichever tab changes something last overwrites the saved session.'
