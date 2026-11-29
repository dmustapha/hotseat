import { describe, expect, it } from 'vitest'
import { editedWordCount } from './transcript'

describe('transcript edges', () => {
  it('two empty strings differ by nothing and a deletion counts one word', () => {
    expect(editedWordCount('', '')).toBe(0)
    expect(editedWordCount('give two big cannulae', 'give big cannulae')).toBe(1)
  })
  it('case and punctuation alone are not edits', () => {
    expect(editedWordCount('Give aspirin.', 'give ASPIRIN')).toBe(0)
  })
  it('clearing the whole transcript costs every word', () => {
    expect(editedWordCount('one two three', '')).toBe(3)
  })
  it('one replaced and one inserted word cost two', () => {
    expect(editedWordCount('two big canulae', 'two very big cannulae')).toBe(2)
  })
})
