// File: src/domain/appeal.ts
import { anchorsMatch, anyGroupMatches } from './anchors'
import { directionConflict, directionOf, directionReason } from './direction'
import { answerInjection } from './injection'
import { creditFor } from './marking'
import { quoteAffirmedInText } from './text'
import { pointById, transcriptOf } from './viva'
import type { AppealVerdict, PointProgress, RubricPoint, Source, VivaState } from './types'

/**
 * Only a Disputed point can be appealed (the two voters disagreed). A point the examiner revealed or skipped,
 * or one both voters refused, cannot be appealed: the cloud never overrules an agreed refusal.
 * A point locked by the privacy switch becomes appealable again if the student turns the switch off.
 * Each point gets ONE cloud appeal per session: a denied verdict is final, so the cloud cannot be re-rolled.
 */
export function canAppeal(state: VivaState, pointId: string): boolean {
  const p = state.progress[pointId]
  if (!p || p.status !== 'disputed') return false
  return p.appeal.state !== 'running' && p.appeal.state !== 'upheld' && p.appeal.state !== 'denied'
}

export function markAppealState(state: VivaState, pointId: string, appeal: Partial<PointProgress['appeal']>): VivaState {
  const p = state.progress[pointId]
  // A saved job can name a point this session does not have (an older build, a deleted point): nothing to mark.
  if (!p) return state
  return { ...state, progress: { ...state.progress, [pointId]: { ...p, appeal: { ...p.appeal, ...appeal } } } }
}

/**
 * Direction guard on an upheld quote: it must not go against the point, and a point held for direction
 * needs a quote that states the wanted direction itself.
 */
function wrongWayReason(point: RubricPoint, p: PointProgress, quote: string): string | null {
  const clash = directionConflict(point, quote)
  if (clash) return directionReason(clash)
  if (p.directionHold && directionOf(quote) !== p.directionHold.wanted) return directionReason(p.directionHold)
  return null
}

/**
 * Apply a cloud verdict. An upheld verdict changes the mark only if its quote exists in the student's
 * words and its polarity affirms; the credit is FULL when the anchors match the transcript, capped otherwise.
 * Anything else leaves the mark unchanged and records why.
 */
export function applyAppeal(state: VivaState, pointId: string, verdict: AppealVerdict, source: Source): VivaState {
  const p = state.progress[pointId]
  // One verdict per point: a duplicate or late job can never re-roll a final verdict or touch a point that is not Disputed.
  if (!p || p.status !== 'disputed' || p.appeal.state === 'upheld' || p.appeal.state === 'denied') return state
  const point = pointById(state, pointId)
  const transcript = transcriptOf(state)
  // The quote must sit inside ONE of the student's answers (never stitched across two turns) and not be negated there.
  // A turn that talks to the marker (a pasted verdict or quote label) is never evidence for an appeal.
  const verified = verdict.verdict === 'upheld' && verdict.polarity === 'affirms' && state.turns.some(t => !answerInjection(t.answer) && quoteAffirmedInText(verdict.quote, t.answer))
  const wrongWay = verified ? wrongWayReason(point, p, verdict.quote) : null
  if (!verified || wrongWay) {
    const reason = wrongWay ?? (verdict.verdict === 'upheld' ? 'The cloud upheld but its quote is not in your words, so the mark stays.' : verdict.reason)
    return markAppealState(state, pointId, { state: 'denied', quote: null, reason, source })
  }
  const outcome = anchorsMatch(point, transcript) && anyGroupMatches(point, verdict.quote) ? 'full' : 'paraphrase'
  const rung = p.rungAtDispute ?? 'prompted'
  const next: PointProgress = {
    ...p,
    status: 'credited',
    outcome,
    credit: creditFor(outcome, rung, p.hedged),
    creditRung: rung,
    quote: verdict.quote.trim(),
    source,
    refusedClaim: false,
    directionHold: null,
    appeal: { state: 'upheld', quote: verdict.quote.trim(), reason: verdict.reason, source },
  }
  return { ...state, progress: { ...state.progress, [pointId]: next } }
}
