// File: src/domain/direction.ts
import { termMatcher } from './anchors'
import { normalise } from './text'
import type { AnchorGroup, DirectionHold, RubricPoint } from './types'

export type Direction = DirectionHold['wanted']

/** Explainable cue words, no model. A trailing * is a prefix. Negation flips a cue ("not give" is a stop). */
const STOP_CUES = ['stop*', 'withhold*', 'withheld', 'hold*', 'held', 'avoid*', 'discontinu*', 'revers*', 'cease*', 'omit*', 'halt*', 'suspend*', 'withdraw*', 'contraindicat*']
const GIVE_CUES = ['give', 'gives', 'giving', 'given', 'gave', 'start*', 'administer*', 'prescrib*', 'commence*', 'continu*', 'restart*', 'resum*']
const NEGATORS = ['not', 'no', 'never', 'without', 'cannot']
/** How many words before a cue a negator may sit ("would not routinely give"). */
const NEGATION_REACH = 2

/** The stop verbs a forged action point must anchor on (the repair group). */
export const STOP_VERB_TERMS = STOP_CUES.filter(t => t !== 'contraindicat*' && t !== 'withheld' && t !== 'held')

const cueMatches = (cues: string[], word: string): boolean => cues.some(c => (c.endsWith('*') ? word.startsWith(c.slice(0, -1)) : word === c))

const stripContractions = (text: string): string => text.replace(/n['’]t\b/gi, ' not')

function cueDirection(words: string[], i: number): Direction | null {
  const stop = cueMatches(STOP_CUES, words[i])
  if (!stop && !cueMatches(GIVE_CUES, words[i])) return null
  const negated = words.slice(Math.max(0, i - NEGATION_REACH), i).some(w => NEGATORS.includes(w))
  return stop !== negated ? 'stop' : 'give'
}

/** Direction a text asks for: stop, give, or null when it has no cue or cues that point both ways. */
export function directionOf(text: string): Direction | null {
  const words = normalise(stripContractions(text)).split(' ')
  const found = new Set(words.map((_, i) => cueDirection(words, i)).filter((d): d is Direction => d !== null))
  return found.size === 1 ? [...found][0] : null
}

const splitClauses = (text: string): string[] => text.split(/[.!?;,\n]|\b(?:and|but|however|although|though)\b/i).filter(c => c.trim().length > 0)

const stated = (term: string, wording: string): boolean => termMatcher(term)?.test(wording) ?? false

/**
 * The drug or action terms the point is about: every term of an anchor group that the point's own wording
 * states (so "PPI" is guarded because the notes say "proton pump inhibitor"). When a stop point also allows
 * reversal, a term the wording never names (vitamin K, PCC) is not guarded: giving it IS the reversal.
 */
function guardedTerms(point: RubricPoint, wanted: Direction): string[] {
  const wording = normalise(`${point.text} ${point.noteLine}`)
  const reversal = wanted === 'stop' && wording.includes('revers')
  const terms = point.groups.filter(g => g.terms.some(t => stated(t, wording))).flatMap(g => g.terms)
  return reversal ? terms.filter(t => stated(t, wording)) : terms
}

const label = (t: string): string => t.replace(/\*+\s*$/, '').trim()

/**
 * Direction guard. When the point asks for one direction (say stop) and the student's clause on the same
 * term goes the other way (say give), return the hold; null when there is no such clash.
 * A term the student also states in the point's direction elsewhere is not a clash.
 */
export function directionConflict(point: RubricPoint, answer: string): DirectionHold | null {
  const wanted = directionOf(point.text)
  if (!wanted) return null
  const guarded = guardedTerms(point, wanted)
  const affirmed = new Set<string>()
  const opposed = new Map<string, Direction>()
  splitClauses(answer).forEach(clause => {
    const said = directionOf(clause)
    if (!said) return
    const hay = normalise(stripContractions(clause))
    guarded.filter(t => termMatcher(t)?.test(hay)).forEach(t => (said === wanted ? affirmed.add(t) : opposed.set(t, said)))
  })
  const clash = [...opposed].find(([t]) => !affirmed.has(t))
  return clash ? { wanted, said: clash[1], term: label(clash[0]) } : null
}

export const directionReason = (h: DirectionHold): string => `The examiner checks direction: your answer says ${h.said}, the point is to ${h.wanted}.`

const isVerbGroup = (g: AnchorGroup): boolean => g.terms.length > 0 && g.terms.every(t => directionOf(t) === 'stop')

/**
 * Forge rule for a stop/withhold/reverse point: the anchors must carry the action verb as its own AND group,
 * so a drug name alone can never earn the mark. A missing verb group is added from the stop verbs when the
 * student's note line itself states a stop verb; otherwise null (the point is dropped).
 */
export function ensureActionVerb(text: string, noteLine: string, groups: AnchorGroup[], maxGroups: number): AnchorGroup[] | null {
  if (directionOf(text) !== 'stop' || groups.some(isVerbGroup)) return groups
  const verbs: AnchorGroup = { terms: STOP_VERB_TERMS }
  const stated = verbs.terms.some(t => termMatcher(t)?.test(normalise(noteLine)) ?? false)
  return stated ? [...groups.slice(0, maxGroups - 1), verbs] : null
}
