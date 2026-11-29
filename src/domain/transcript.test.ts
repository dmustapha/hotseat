// File: src/domain/transcript.test.ts
import { describe, expect, it } from 'vitest'
import { editedWordCount } from './transcript'

describe('transcript', () => {
  it('counts word edits', () => {
    expect(editedWordCount('give aspirin', 'give aspirin')).toBe(0)
    expect(editedWordCount('give aspirin', 'give no aspirin')).toBe(1)
    expect(editedWordCount('two big canulae', 'two big cannulae')).toBe(1)
    expect(editedWordCount('', 'hello there')).toBe(2)
  })
})
