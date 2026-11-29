import { describe, expect, it } from 'vitest'
import { joinAnswers, normalise, quoteInText, wordCount } from './text'

describe('text edges', () => {
  it('counts words after normalisation and returns 0 for empty or punctuation-only input', () => {
    expect(wordCount('Transfuse, at 7.5 g/dL!')).toBe(5)
    expect(wordCount('')).toBe(0)
    expect(wordCount(' ... ')).toBe(0)
  })
  it('joins only non-empty trimmed answers', () => {
    expect(joinAnswers(['  one ', '', '   ', 'two'])).toBe('one. two')
    expect(joinAnswers([])).toBe('')
  })
  it('rejects a quote that is too short or empty', () => {
    expect(quoteInText('', 'anything here')).toBe(false)
    expect(quoteInText('a', 'a banana')).toBe(false)
  })
  it('keeps a decimal point inside a number but drops a sentence full stop', () => {
    expect(normalise('Hb 7.5. Next')).toBe('hb 7.5 next')
  })
})
