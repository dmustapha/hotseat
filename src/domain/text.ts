// File: src/domain/text.ts
/** Lowercase, hyphens to spaces, strip punctuation, keep decimal points, collapse spaces. */
export function normalise(input: string): string {
  return input
    .toLowerCase()
    .replace(/[-\u2010-\u2015]/g, ' ')
    .replace(/[^\p{L}\p{N}.\s]/gu, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export const MIN_QUOTE_LENGTH = 3

/** Words that negate what follows. Typed answers often drop the apostrophe ("dont", "wouldnt"). */
export const NEGATORS = ['not', 'no', 'never', 'without', 'cannot', 'nor', 'neither', 'dont', 'doesnt', 'didnt', 'wont', 'wouldnt', 'shouldnt', 'couldnt', 'cant', 'isnt', 'arent', 'wasnt', 'werent', 'mustnt', 'neednt', 'havent', 'hasnt']

/** "don't" becomes "do not" so the negator survives normalisation. */
export const expandContractions = (text: string): string => text.replace(/n['’]t\b/gi, ' not')

/** True when the quote appears in the text after normalisation (substring; the credit check below is stricter). */
export function quoteInText(quote: string, text: string): boolean {
  const needle = normalise(quote)
  return needle.length >= MIN_QUOTE_LENGTH && normalise(text).includes(needle)
}

/** How many words before a quote a negator may sit and still flip it ("I would not | transfuse below 7"). */
const QUOTE_NEGATION_REACH = 2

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
    if (!words.slice(Math.max(0, i - QUOTE_NEGATION_REACH), i).some(w => NEGATORS.includes(w))) return true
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
