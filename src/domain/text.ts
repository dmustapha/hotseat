// File: src/domain/text.ts

/**
 * Code reads text the way a person reads it. NFKD folds fullwidth and styled letters ("ｎｏｔ", "𝐧𝐨𝐭") to plain ones and
 * splits accents off their letters; invisible format characters (zero-width space and joiners, soft hyphen, word joiner,
 * BOM, bidi marks) and every combining mark are then removed, so "n\u200Bot", "n̷o̷t̷" and "nót" all read "not".
 * Matching becomes accent-insensitive on both sides (answer, quote, anchors, notes), which is what a marker wants.
 * Without this a negator hidden by an invisible character or an accent was not read as a negator, and an affirmed
 * quote passed the check (stress fuzz, 2026-11-30).
 */
export const visible = (input: string): string => input.normalize('NFKD').replace(/[\p{Cf}\p{M}]/gu, '')

/** Cyrillic and Greek letters that look like Latin ones. Folded only inside a word that also has Latin letters. */
const LOOKALIKES: Record<string, string> = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'һ': 'h', 'ӏ': 'l', 'ԛ': 'q', 'ԝ': 'w', 'к': 'k', 'м': 'm', 'т': 't', 'в': 'b', 'н': 'h',
  'ο': 'o', 'α': 'a', 'ε': 'e', 'ι': 'i', 'κ': 'k', 'ν': 'v', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x',
}
const LOOKALIKE_CLASS = new RegExp(`[${Object.keys(LOOKALIKES).join('')}]`, 'g')

const ALL_LOOKALIKE = new RegExp(`^[${Object.keys(LOOKALIKES).join('')}]+$`)

/**
 * "nоt" with a Cyrillic о is "not". A word is folded when it mixes Latin with look-alikes, or when it is made only of
 * look-alikes inside Latin text ("give а PPI"). A Cyrillic or Greek word in Cyrillic or Greek text is left alone.
 */
const foldLookalikes = (lower: string): string => {
  const latinText = /[a-z]/.test(lower)
  return lower.replace(/[\p{L}\p{N}]+/gu, word => (/[a-z]/.test(word) || (latinText && ALL_LOOKALIKE.test(word)) ? word.replace(LOOKALIKE_CLASS, c => LOOKALIKES[c]) : word))
}

/** Lowercase, hyphens to spaces, strip punctuation, keep decimal points, collapse spaces. */
export function normalise(input: string): string {
  return foldLookalikes(visible(input).toLowerCase())
    .replace(/[-\u2010-\u2015]/g, ' ')
    .replace(/(\d)\s?\/\s?(?=\d)/g, '$1.')
    .replace(/[^\p{L}\p{N}.\s]/gu, ' ')
    .replace(/\.(?!\d)|(?<=[^\d\s])\.(?=\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = new Map(Object.entries({ twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }))
const UNIT_VALUE = new Map([...UNITS.map((w, i): [string, number] => [w, i]), ['nought', 0], ['naught', 0]])
const SCALES = new Map([['thousand', 1_000], ['million', 1_000_000]])
/** A recogniser may split "seventeen" into "seven teen" and "seventy" into "seven ty": the pair is one number, never the 7. */
const SPLIT_TEEN = new Map(Object.entries({ three: 13, thir: 13, four: 14, five: 15, fif: 15, six: 16, seven: 17, eight: 18, nine: 19 }))
const SPLIT_TY = new Map(Object.entries({ thir: 30, four: 40, fif: 50, six: 60, seven: 70, eight: 80, nine: 90 }))
const isDigit = (w: string | undefined): boolean => w !== undefined && /^\d$/.test(w)

interface Run {
  total: number
  current: number
  lastWasUnit: boolean
  scaled: boolean
}

/** Does a number word or single digit (not a tens word) start at words[i]? Used to accept "hundred and seven". */
const startsNumber = (w: string | undefined): boolean => w !== undefined && (UNIT_VALUE.has(w) || TENS.has(w) || isDigit(w) || SPLIT_TEEN.has(w))

/** One step of a run. Returns how many words it consumed, or 0 when the run stops here. */
function step(run: Run, words: string[], i: number, from: number): number {
  const w = words[i]
  const next = words[i + 1]
  const tail = run.current % 100
  if (SPLIT_TEEN.has(w) && next === 'teen' && !run.lastWasUnit && tail === 0) {
    run.current += SPLIT_TEEN.get(w)!
    run.lastWasUnit = true
    return 2
  }
  if (SPLIT_TY.has(w) && next === 'ty' && tail === 0) {
    run.current += SPLIT_TY.get(w)!
    run.lastWasUnit = false
    return 2
  }
  const unit = UNIT_VALUE.get(w) ?? (isDigit(w) ? Number(w) : undefined)
  if (unit !== undefined && !run.lastWasUnit && !(tail >= 20 && unit >= 10)) {
    run.current += unit
    run.lastWasUnit = true
    return 1
  }
  if (TENS.has(w) && tail === 0) {
    run.current += TENS.get(w)!
    run.lastWasUnit = false
    return 1
  }
  // "70 thousand": a multi-digit token is a number only as the start of a scaled run.
  if (i === from && /^\d{2,}$/.test(w) && next !== undefined && (next === 'hundred' || SCALES.has(next))) {
    run.current = Number(w)
    run.lastWasUnit = false
    return 1
  }
  if (w === 'hundred' && (run.current === 0 || run.current < 100)) {
    run.current = (run.current || 1) * 100
    run.lastWasUnit = false
    return 1
  }
  if (SCALES.has(w) && (run.current > 0 || run.total > 0 || i === from)) {
    run.total += (run.current || 1) * SCALES.get(w)!
    run.current = 0
    run.lastWasUnit = false
    run.scaled = true
    return 1
  }
  // "one hundred and seven", "one thousand and seven": the "and" belongs to the number.
  if (w === 'and' && i > from && (run.current >= 100 || run.scaled) && tail === 0 && startsNumber(next)) return 1
  return 0
}

/** One run of number words ("twenty four", "one hundred and twenty", "seven teen") as a number, and where the run stops. */
function readNumber(words: string[], from: number): { value: number; next: number } | null {
  const run: Run = { total: 0, current: 0, lastWasUnit: false, scaled: false }
  let i = from
  while (i < words.length) {
    const used = step(run, words, i, from)
    if (used === 0) break
    i += used
  }
  if (i === from) return null
  // A lone digit stays as the student typed it ("7", "24"): only runs that involve words or several tokens are rewritten.
  if (i - from === 1 && /^\d+$/.test(words[from])) return null
  return { value: run.total + run.current, next: i }
}

const FRACTION_DIGITS = '(?:\\d|oh|nought|naught)'
const ZERO_WORD = /^(?:oh|nought|naught)$/
const decimals = (first: string, rest: string): string => `${first}${rest}`.trim().split(/ +/).map(d => (ZERO_WORD.test(d) ? '0' : d)).join('')
/** A point is "this point 5" (a spot in the argument), not a decimal, after these words. */
const POINT_AS_NOUN = new Set(['this', 'that', 'the', 'a', 'at', 'key', 'main', 'same', 'each', 'another', 'next', 'first', 'second', 'last'])

/**
 * Number words become digits so the digit guard sees what a recogniser hears: "twenty seven" is 27, "seven point five" is
 * 7.5, "7 out of 10" and "seven over ten" are 7.10 (a decimal-looking token, never the bare 7), "one hundred and seven"
 * is 107 and "seven teen" is 17. Input is already normalised.
 */
export function numberWordsToDigits(normalised: string): string {
  const words = normalised.split(' ')
  const out: string[] = []
  for (let i = 0; i < words.length; ) {
    const n = readNumber(words, i)
    out.push(n ? String(n.value) : words[i])
    i = n ? n.next : i + 1
  }
  return out
    .join(' ')
    .replace(new RegExp(`\\b(\\d+) point (\\d+|oh|nought|naught)((?: ${FRACTION_DIGITS})*)(?=\\s|$)`, 'g'), (_m, whole: string, first: string, rest: string) => `${whole}.${decimals(first, rest)}`)
    .replace(new RegExp(`(?<=^|\\s)point (\\d+|oh|nought|naught)((?: ${FRACTION_DIGITS})*)(?=\\s|$)`, 'g'), (m, first: string, rest: string, at: number, whole: string) => {
      const before = whole.slice(0, at).trimEnd().split(' ').pop() ?? ''
      return POINT_AS_NOUN.has(before) ? m : `0.${decimals(first, rest)}`
    })
    .replace(/\b(\d+(?:\.\d+)?) (?:out of|over|slash|upon) (\d+(?:\.\d+)?)\b/g, '$1.$2')
}

export const MIN_QUOTE_LENGTH = 3

/** Words that negate what follows. Typed answers often drop the apostrophe ("dont", "wouldnt"). */
export const NEGATORS = ['not', 'no', 'never', 'without', 'cannot', 'nor', 'neither', 'dont', 'doesnt', 'didnt', 'wont', 'wouldnt', 'shouldnt', 'couldnt', 'cant', 'isnt', 'arent', 'wasnt', 'werent', 'mustnt', 'neednt', 'havent', 'hasnt']

/** "don't" becomes "do not" so the negator survives normalisation. */
export const expandContractions = (text: string): string => visible(text).replace(/n['’ʼ`´′]t\b/gi, ' not')

/** True when the quote appears in the text after normalisation (substring; the credit check below is stricter). */
export function quoteInText(quote: string, text: string): boolean {
  const needle = normalise(quote)
  return needle.length >= MIN_QUOTE_LENGTH && normalise(text).includes(needle)
}

/** True when the text contains any negator word. */
export const hasNegator = (text: string): boolean => normalise(expandContractions(text)).split(' ').some(w => NEGATORS.includes(w))

/**
 * How many words before a cue or quote a negator may sit and still flip it ("do not under any circumstances give").
 * Wide on purpose: a negator that reaches too far only sends an affirmed answer to appeal, while one that stops short
 * credits the opposite of what the student said (stress round 2: "I would not routinely or blindly ... give" at 4+ words).
 */
export const NEGATION_REACH = 12

/** A new clause starts here: a negator before it belongs to the earlier clause ("do not worry, I would stop"). */
const CLAUSE_STARTS = ['i', 'but', 'and', 'then', 'so', 'however', 'although', 'though', 'because', 'while']

/** "not hesitate to give" and "do not delay giving" say the opposite of a negation, so they are not negators. */
const CANCELLED_NEGATION = new RegExp(`\\b(?:${NEGATORS.join('|')})\\s+(?:hesitat\\w*|delay\\w*|wait\\w*|reluctan\\w*)\\b`, 'g')

/** True when a negator sits within NEGATION_REACH words before position i of the normalised, contraction-expanded words. */
export function negatedBefore(words: string[], i: number): boolean {
  const window = words.slice(Math.max(0, i - NEGATION_REACH), i)
  const start = Math.max(...CLAUSE_STARTS.map(w => window.lastIndexOf(w))) + 1
  const live = window.slice(start).join(' ').replace(CANCELLED_NEGATION, ' ').split(' ')
  return live.some(w => NEGATORS.includes(w))
}

/**
 * The quote is in the text as whole words ("ion" is not in "transfusion") AND at least one occurrence is not
 * negated just before it. A model that cuts "I would not transfuse below 7" down to "transfuse below 7" and calls
 * it affirming does not get the mark.
 */
export function quoteAffirmedInText(quote: string, text: string): boolean {
  if (normalise(quote).length < MIN_QUOTE_LENGTH) return false
  const needle = normalise(expandContractions(quote)).split(' ')
  const words = normalise(expandContractions(text)).split(' ')
  for (let i = 0; i + needle.length <= words.length; i++) {
    if (words.slice(i, i + needle.length).join(' ') !== needle.join(' ')) continue
    if (!negatedBefore(words, i)) return true
  }
  return false
}

export function wordCount(input: string): number {
  const n = normalise(input)
  return n.length === 0 ? 0 : n.split(' ').length
}

/** Everything the student said in a session, used as the appeal context. */
export function joinAnswers(answers: string[]): string {
  return answers.map(a => a.trim()).filter(a => a.length > 0).join('. ')
}
