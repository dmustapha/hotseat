// File: src/domain/appeal.ts
import { anchorsMatch } from './anchors'
import { creditFor } from './marking'
import { quoteInText } from './text'
import { pointById, transcriptOf } from './viva'
import type { AppealVerdict, PointProgress, Source, VivaState } from './types'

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
  return { ...state, progress: { ...state.progress, [pointId]: { ...p, appeal: { ...p.appeal, ...appeal } } } }
}

/**
 * Apply a cloud verdict. An upheld verdict changes the mark only if its quote exists in the student's
 * words and its polarity affirms; the credit is FULL when the anchors match the transcript, capped otherwise.
 * Anything else leaves the mark unchanged and records why.
 */
export function applyAppeal(state: VivaState, pointId: string, verdict: AppealVerdict, source: Source): VivaState {
  const p = state.progress[pointId]
  const point = pointById(state, pointId)
  const transcript = transcriptOf(state)
  const verified = verdict.verdict === 'upheld' && verdict.polarity === 'affirms' && quoteInText(verdict.quote, transcript)
  if (!verified) {
    const reason = verdict.verdict === 'upheld' ? 'The cloud upheld but its quote is not in your words, so the mark stays.' : verdict.reason
    return markAppealState(state, pointId, { state: 'denied', quote: null, reason, source })
  }
  const outcome = anchorsMatch(point, transcript) ? 'full' : 'paraphrase'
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
    appeal: { state: 'upheld', quote: verdict.quote.trim(), reason: verdict.reason, source },
  }
  return { ...state, progress: { ...state.progress, [pointId]: next } }
}
