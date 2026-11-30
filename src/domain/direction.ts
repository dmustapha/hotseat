// File: src/domain/direction.ts
import { termMatcher } from './anchors'
import { expandContractions as stripContractions, hasNegator, negatedBefore, normalise, numberWordsToDigits } from './text'
import type { AnchorGroup, DirectionHold, RubricPoint } from './types'

export type Direction = DirectionHold['wanted']

/** Explainable cue words, no model. A trailing * is a prefix. Negation flips a cue ("not give" is a stop). */
const STOP_CUES = ['stop*', 'withhold*', 'withheld', 'hold*', 'held', 'avoid*', 'discontinu*', 'revers*', 'cease*', 'omit*', 'halt*', 'suspend*', 'withdraw*', 'contraindicat*']
const GIVE_CUES = ['give', 'gives', 'giving', 'given', 'gave', 'start*', 'administer*', 'prescrib*', 'commence*', 'continu*', 'restart*', 'resum*', 'keep', 'keeps', 'keeping', 'kept']
/** Words right after a give cue that turn it into a stop ("give no aspirin"). */
const AFTER_NEGATORS = ['no', 'none', 'nothing']

/** The stop verbs a forged action point must anchor on (the repair group). */
export const STOP_VERB_TERMS = STOP_CUES.filter(t => t !== 'contraindicat*' && t !== 'withheld' && t !== 'held')

const cueMatches = (cues: string[], word: string): boolean => cues.some(c => (c.endsWith('*') ? word.startsWith(c.slice(0, -1)) : word === c))

const isStop = (word: string | undefined): boolean => word !== undefined && cueMatches(STOP_CUES, word)
const isCue = (word: string): boolean => isStop(word) || cueMatches(GIVE_CUES, word)
/** Words that may sit between a stop cue and the give cue it governs: "avoid routinely giving", "hold off on giving". */
const BRIDGE = new Set(['off', 'on', 'from', 'to', 'the', 'ever', 'routinely', 'simply', 'just', 'really', 'definitely', 'blindly', 'normally', 'always', 'automatically', 'unnecessarily', 'actually', 'honestly', 'even'])
const GOVERN_REACH = 6

/** "avoid giving", "avoid routinely giving": a give cue after a stop cue (only bridge words between) belongs to it. */
function governed(words: string[], i: number): boolean {
  if (isStop(words[i])) return false
  for (let j = i - 1; j >= 0 && i - j <= GOVERN_REACH; j--) {
    if (isStop(words[j])) return true
    if (!BRIDGE.has(words[j])) return false
  }
  return false
}

function cueDirection(words: string[], i: number): Direction | null {
  if (!isCue(words[i])) return null
  if (governed(words, i)) return 'stop'
  const negated = negatedBefore(words, i) || (!isStop(words[i]) && AFTER_NEGATORS.includes(words[i + 1]))
  return isStop(words[i]) !== negated ? 'stop' : 'give'
}

const wordsOf = (text: string): string[] => normalise(stripContractions(text)).split(' ')

/** Direction a text asks for: stop, give, or null when it has no cue or cues that point both ways. */
export function directionOf(text: string): Direction | null {
  const words = wordsOf(text)
  const found = new Set(words.map((_, i) => cueDirection(words, i)).filter((d): d is Direction => d !== null))
  return found.size === 1 ? [...found][0] : null
}

const CLAUSE_BREAK = /([.!?;,\n]|\b(?:and|but|however|although|though|then|also|plus|while|whereas|or|nor|instead)\b)/i

/**
 * Clauses of an answer. A negation carries over "or": "I would never withhold or hold off aspirin" says neither,
 * so the clause after "or" inherits the negator when it has none of its own.
 */
function splitClauses(text: string): string[] {
  const parts = text.split(CLAUSE_BREAK)
  const out: string[] = []
  for (let k = 0; k < parts.length; k += 2) {
    const clause = parts[k]
    if (clause.trim().length === 0) continue
    const carried = k > 0 && parts[k - 1].toLowerCase() === 'or' && out.length > 0 && hasNegator(out[out.length - 1]) && !hasNegator(clause)
    out.push(carried ? `not ${clause}` : clause)
  }
  return out
}

/**
 * A clause with two independent cues ("stop warfarin give aspirin", common in speech with no punctuation) is cut
 * at the second cue, so each part keeps its own direction instead of the whole clause reading as "no direction".
 */
function segments(clause: string): string[] {
  const words = wordsOf(clause)
  const starts = words.map((w, i) => (isCue(w) && !governed(words, i) ? i : -1)).filter(i => i >= 0)
  if (starts.length <= 1) return [clause]
  return starts.map((s, k) => words.slice(k === 0 ? 0 : s, starts[k + 1] ?? words.length).join(' '))
}

const stated = (term: string, wording: string): boolean => termMatcher(term)?.test(wording) ?? false

/**
 * The drug or action terms the point is about: every term of an anchor group that the point's own wording
 * states (so "PPI" is guarded because the notes say "proton pump inhibitor"). When a stop point also allows
 * reversal, a term the wording never names (vitamin K, PCC) is not guarded: giving it IS the reversal.
 */
function guardedTerms(point: RubricPoint, wanted: Direction): string[] {
  const wording = numberWordsToDigits(normalise(`${point.text} ${point.noteLine}`))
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
  splitClauses(answer).flatMap(segments).forEach(clause => {
    const said = directionOf(clause)
    if (!said) return
    const hay = numberWordsToDigits(normalise(stripContractions(clause)))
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
