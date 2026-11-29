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

/** True when the quote appears word for word in the text after normalisation. */
export function quoteInText(quote: string, text: string): boolean {
  const needle = normalise(quote)
  return needle.length >= MIN_QUOTE_LENGTH && normalise(text).includes(needle)
}

export function wordCount(input: string): number {
  const n = normalise(input)
  return n.length === 0 ? 0 : n.split(' ').length
}

/** Everything the student said in a session, used as the appeal context. */
export function joinAnswers(answers: string[]): string {
  return answers.map(a => a.trim()).filter(a => a.length > 0).join('. ')
}
