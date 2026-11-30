// File: src/domain/anchors.ts
import { MAX_NAMED_WORD_CHARS } from './limits'
import { normalise, numberWordsToDigits } from './text'
import type { AnchorGroup, RubricPoint } from './types'

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Build the matcher for one term. A trailing * makes it a prefix match. Returns null for an empty term. */
export function termMatcher(term: string): RegExp | null {
  const prefix = term.trim().endsWith('*')
  const body = numberWordsToDigits(normalise(term.replace(/\*+\s*$/, '')))
  if (body.length === 0) return null
  const pattern = escapeRegex(body).replace(/ /g, '\\s+')
  if (prefix) return new RegExp(`(?:^|\\s)${pattern}`)
  // A whole number may carry a unit ("7g") but is never a prefix of a longer number or a decimal ("70", "7.5").
  if (/^\d+(\.\d+)?$/.test(body)) return new RegExp(`(?:^|\\s)${pattern}(?![\\d.])`)
  return new RegExp(`(?:^|\\s)${pattern}(?=\\s|$)`)
}

function firstHit(group: AnchorGroup, haystack: string): RegExpExecArray | null {
  for (const term of group.terms) {
    const matcher = termMatcher(term)
    const hit = matcher ? matcher.exec(haystack) : null
    if (hit) return hit
  }
  return null
}

export function groupMatches(group: AnchorGroup, text: string): boolean {
  return firstHit(group, numberWordsToDigits(normalise(text))) !== null
}

/** Which groups of a point matched the text, in group order. */
export function groupHits(point: RubricPoint, text: string): boolean[] {
  const haystack = numberWordsToDigits(normalise(text))
  return point.groups.map(g => firstHit(g, haystack) !== null)
}

/** All groups matched (and the point has at least one group). */
export function anchorsMatch(point: RubricPoint, text: string): boolean {
  const hits = groupHits(point, text)
  return hits.length > 0 && hits.every(Boolean)
}

/** At least one group matched: the point is a candidate for the model vote. */
export function anyGroupMatches(point: RubricPoint, text: string): boolean {
  return groupHits(point, text).some(Boolean)
}

function expandToWord(text: string, start: number, end: number): string {
  let from = start
  let to = end
  while (from > 0 && /\p{L}/u.test(text[from - 1])) from--
  while (to < text.length && /\p{L}/u.test(text[to])) to++
  return text.slice(from, to).trim()
}

/**
 * "Named is not answered": some group matched but not all. Returns the word the
 * student said (from the first matched group), or null when nothing or everything matched.
 */
const NUMBER_WORDS = /^(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|\d+(\.\d+)?)$/

export function namedWord(point: RubricPoint, text: string): string | null {
  const haystack = numberWordsToDigits(normalise(text))
  const hits = point.groups.map(g => firstHit(g, haystack))
  const matched = hits.filter((h): h is RegExpExecArray => h !== null)
  if (matched.length === 0 || matched.length === hits.length) return null
  // A bare number is a detail, not a named topic: "within 24 hours" must not become "You named 24".
  const first = matched.find(h => !NUMBER_WORDS.test(h[0].trim()))
  if (!first) return null
  const lead = first[0].length - first[0].trimStart().length
  const word = expandToWord(haystack, first.index + lead, first.index + first[0].length)
  // A run-on blob is not a word the examiner should repeat back ("You named transfusionaaaa...").
  return word.length > MAX_NAMED_WORD_CHARS ? null : word
}
