// File: src/domain/text.test.ts
import { describe, expect, it } from 'vitest'
import { joinAnswers, normalise, quoteInText, wordCount } from './text'

describe('text', () => {
  it('normalises punctuation, hyphens and keeps decimals', () => {
    expect(normalise('Glasgow-Blatchford, 7.5 g/dL!')).toBe('glasgow blatchford 7.5 g dl')
  })
  it('accepts a quote that is in the answer and rejects one that is not', () => {
    expect(quoteInText('under seven', 'I would transfuse if Hb is under seven.')).toBe(true)
    expect(quoteInText('give aspirin', 'I would transfuse')).toBe(false)
  })
  it('rejects a too-short quote', () => {
    expect(quoteInText('no', 'no')).toBe(false)
  })
  it('counts words and joins answers', () => {
    expect(wordCount('two big cannulae')).toBe(3)
    expect(joinAnswers([' a ', '', 'b'])).toBe('a. b')
  })
})
