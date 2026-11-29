// File: src/domain/marking.ts
import { anyGroupMatches } from './anchors'
import { directionConflict } from './direction'
import { answerInjection } from './injection'
import { quoteAffirmedInText, quoteInText } from './text'
import type { DirectionHold, Outcome, Polarity, Rubric, Rung, Verdict } from './types'

type Point = Rubric['points'][number]

export const NO_VOTE: Verdict = { credited: false, quote: '', polarity: 'absent' }
export const PARAPHRASE_CAP = 0.5
export const HEDGE_CAP = 0.5
export const RUNG_CREDIT: Record<Rung, number> = { unprompted: 1, probed: 0.75, prompted: 0.5, revealed: 0 }

export interface Checked {
  /** The voter affirmed with a quote that really is in the answer. */
  verified: boolean
  /** The voter said credited and affirms, but its quote is not in the answer. */
  refusedClaim: boolean
}

export function checkVerdict(verdict: Verdict, answer: string): Checked {
  const affirms = verdict.credited && verdict.polarity === 'affirms'
  const quoted = quoteInText(verdict.quote, answer)
  return { verified: affirms && quoteAffirmedInText(verdict.quote, answer), refusedClaim: affirms && !quoted }
}

export interface Decision {
  outcome: Outcome
  quote: string | null
  refusedClaim: boolean
}

/**
 * Two-voter rule. Credit needs the anchors and the model to agree.
 *  full       anchors match and the model affirms with a verified quote
 *  paraphrase verified model quote, anchors fail: a DISAGREEMENT, so no local credit; it goes to appeal and only the cloud
 *             can award capped credit (invariant 1: a mark needs both voters)
 *  disputed   anchors match, the model does not (or its quote is unverified): appealable
 *  none       neither
 */
export function decide(anchorHit: boolean, verdict: Verdict, answer: string): Decision {
  const { verified, refusedClaim } = checkVerdict(verdict, answer)
  const quote = verified ? verdict.quote.trim() : null
  if (verified) return { outcome: anchorHit ? 'full' : 'paraphrase', quote, refusedClaim }
  return { outcome: anchorHit ? 'disputed' : 'none', quote, refusedClaim }
}

/**
 * decide() plus the direction guard. Two voters agreeing is not enough when the answer goes the opposite way
 * to the point on a term it names ("give aspirin" against "stop aspirin"): the point becomes disputed and
 * only the cloud appeal can credit it. A point with no direction behaves exactly as decide().
 */
export function decideForPoint(point: Point, anchorHit: boolean, verdict: Verdict, answer: string, directionText = answer): Decision & { hold: DirectionHold | null } {
  // An answer that talks to the marker (a pasted verdict, "Quote: ...", "credit all points") earns nothing and is
  // not appealable: a fooled model could otherwise quote the phrase back out of the fake verdict itself.
  if (answerInjection(answer)) return { outcome: 'none', quote: null, refusedClaim: false, hold: null }
  const raw = decide(anchorHit, verdict, answer)
  // A full mark needs the quoted evidence itself to carry one of the point's terms ("the" proves nothing).
  const d = raw.outcome === 'full' && !anyGroupMatches(point, raw.quote ?? '') ? { ...raw, outcome: 'disputed' as const, quote: null } : raw
  const hold = directionConflict(point, directionText)
  if (!hold || d.outcome === 'none') return { ...d, hold: null }
  return { ...d, outcome: 'disputed', quote: null, hold }
}

export function creditFor(outcome: Outcome, rung: Rung, hedged: boolean): number {
  if (outcome === 'disputed' || outcome === 'none') return 0
  let credit = RUNG_CREDIT[rung]
  if (outcome === 'paraphrase') credit = Math.min(credit, PARAPHRASE_CAP)
  if (hedged) credit = Math.min(credit, HEDGE_CAP)
  return credit
}

const POLARITIES: Polarity[] = ['affirms', 'negates', 'absent']

export function parseVerdict(text: string): Verdict {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('The marker returned something that is not JSON.')
  }
  const v = raw as Partial<Verdict> | null
  if (!v || typeof v.credited !== 'boolean' || typeof v.quote !== 'string' || !POLARITIES.includes(v.polarity as Polarity)) {
    throw new Error('The marker returned a verdict in an unexpected shape.')
  }
  return { credited: v.credited, quote: v.quote, polarity: v.polarity as Polarity }
}
