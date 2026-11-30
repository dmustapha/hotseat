// File: src/domain/viva.ts
import { anyGroupMatches, anchorsMatch, namedWord } from './anchors'
import { isHedged } from './hedge'
import { MAX_PROBES, donePrompt, morePrompt, openingPrompt, revealPrompt, targetedPrompt } from './ladder'
import { directionReason } from './direction'
import { NO_VOTE, creditFor, decideForPoint } from './marking'
import type { Graded, PointProgress, Rubric, RubricPoint, Rung, VivaState } from './types'

const emptyProgress = (pointId: string): PointProgress => ({
  pointId,
  status: 'open',
  credit: 0,
  creditRung: null,
  rungAtDispute: null,
  outcome: null,
  quote: null,
  source: null,
  hedged: false,
  namedWord: null,
  refusedClaim: false,
  directionHold: null,
  appeal: { state: 'none', quote: null, reason: null, source: null },
})

/** Start a viva over the whole rubric or only over the given point ids (tomorrow's queue). */
export function startViva(rubric: Rubric, onlyPointIds?: string[]): VivaState {
  const order = rubric.points.map(p => p.id).filter(id => !onlyPointIds || onlyPointIds.includes(id))
  const progress: Record<string, PointProgress> = {}
  order.forEach(id => {
    progress[id] = emptyProgress(id)
  })
  return { rubric, order, progress, prompt: openingPrompt(rubric), turns: [], probes: 0, startedAt: Date.now() }
}

export const pointById = (state: VivaState, id: string): RubricPoint => {
  const point = state.rubric.points.find(p => p.id === id)
  if (!point) throw new Error(`Unknown point ${id}`)
  return point
}

export const openIds = (state: VivaState): string[] => state.order.filter(id => state.progress[id].status === 'open')

/**
 * Which points the on-device model is asked about for this answer (call budget, amendment A3).
 * Open and "anything else" turns: every open point with any anchor group matched.
 * Targeted turn: the asked point plus any open point with an anchor group matched.
 */
export function candidates(state: VivaState, answer: string): string[] {
  const open = openIds(state)
  const asked = state.prompt.kind === 'targeted' ? state.prompt.pointId : null
  return open.filter(id => id === asked || anyGroupMatches(pointById(state, id), answer))
}

function rungFor(state: VivaState, pointId: string): Rung {
  if (state.prompt.kind !== 'targeted' || state.prompt.pointId !== pointId) return 'unprompted'
  return state.progress[pointId].namedWord ? 'probed' : 'prompted'
}

function grade(state: VivaState, answer: string, hedged: boolean, g: Graded): PointProgress {
  const point = pointById(state, g.pointId)
  const before = state.progress[g.pointId]
  const rung = rungFor(state, g.pointId)
  // On the targeted turn for this point, groups named earlier plus the new detail count together
  // ("You named transfusion. At what haemoglobin?" then "under seven"); the quote must still be in the new answer.
  const asked = state.prompt.kind === 'targeted' && state.prompt.pointId === g.pointId
  const context = asked ? `${transcriptOf(state)}. ${answer}` : answer
  // Direction is read over the same context, so 'give aspirin' said on an earlier turn still holds the stop point.
  const d = decideForPoint(point, anchorsMatch(point, context), g.verdict ?? NO_VOTE, answer, context)
  const named = namedWord(point, answer) ?? before.namedWord
  const base = { ...before, outcome: d.outcome, source: g.source ?? before.source, hedged, namedWord: named, refusedClaim: d.refusedClaim, directionHold: d.hold }
  if (d.outcome === 'full') {
    return { ...base, status: 'credited', credit: creditFor(d.outcome, rung, hedged), creditRung: rung, quote: d.quote, namedWord: null, refusedClaim: false, directionHold: null }
  }
  if (d.outcome === 'disputed' || d.outcome === 'paraphrase') {
    return { ...base, status: 'disputed', rungAtDispute: rung, appeal: { state: 'queued', quote: null, reason: d.hold ? directionReason(d.hold) : null, source: null } }
  }
  return base
}

function advance(state: VivaState): VivaState {
  const open = openIds(state)
  const prompt = state.prompt
  if (open.length === 0) return { ...state, prompt: donePrompt() }
  if (prompt.kind === 'open') return { ...state, prompt: morePrompt() }
  if (prompt.kind === 'targeted' && prompt.pointId && state.progress[prompt.pointId].status === 'open') {
    const asked = pointById(state, prompt.pointId)
    const progress = { ...state.progress, [asked.id]: { ...state.progress[asked.id], status: 'revealed' as const } }
    return { ...state, progress, prompt: revealPrompt(asked) }
  }
  return nextTargeted(state)
}

function nextTargeted(state: VivaState): VivaState {
  const open = openIds(state)
  if (open.length === 0) return { ...state, prompt: donePrompt() }
  if (state.probes >= MAX_PROBES) {
    const progress = { ...state.progress }
    open.forEach(id => {
      progress[id] = { ...progress[id], status: 'skipped' }
    })
    return { ...state, progress, prompt: donePrompt() }
  }
  const named = open.filter(id => state.progress[id].namedWord !== null)
  const point = pointById(state, (named.length > 0 ? named : open)[0])
  return { ...state, probes: state.probes + 1, prompt: targetedPrompt(point, state.progress[point.id].namedWord) }
}

/** Apply the model votes for one answer and move the ladder on. The edited text is what is marked (A5). */
export function applyGrades(state: VivaState, answer: string, grades: Graded[], editedWords: number, at: number): VivaState {
  const hedged = isHedged(answer)
  const progress = { ...state.progress }
  grades.forEach(g => {
    if (progress[g.pointId]?.status === 'open') progress[g.pointId] = grade(state, answer, hedged, g)
  })
  const turn = { index: state.turns.length, promptKind: state.prompt.kind, pointId: state.prompt.pointId, answer, editedWords, at }
  return advance({ ...state, progress, turns: [...state.turns, turn] })
}

/** The student acknowledged a reveal; ask the next targeted question. */
export function afterReveal(state: VivaState): VivaState {
  return state.prompt.kind === 'reveal' ? nextTargeted(state) : state
}

/** The student ends the viva early: every point still open stays unmarked (skipped, score 0) and the viva is done. */
export function endViva(state: VivaState): VivaState {
  const progress = { ...state.progress }
  openIds(state).forEach(id => {
    progress[id] = { ...progress[id], status: 'skipped' }
  })
  return { ...state, progress, prompt: donePrompt() }
}

export const isDone = (state: VivaState): boolean => state.prompt.kind === 'done'

export function score(state: VivaState): { earned: number; possible: number } {
  const earned = state.order.reduce((sum, id) => sum + state.progress[id].credit, 0)
  return { earned, possible: state.order.length }
}

export const transcriptOf = (state: VivaState): string => state.turns.map(t => t.answer).join('. ')
