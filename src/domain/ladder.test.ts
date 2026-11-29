// File: src/domain/ladder.test.ts
import { describe, expect, it } from 'vitest'
import { MORE_TEXT, morePrompt, revealPrompt, targetedPrompt } from './ladder'
import { seedRubric } from '../seed/upper-gi-bleed'

describe('ladder', () => {
  const point = seedRubric().points[1]
  it('asks for the missing detail when a keyword was named', () => {
    expect(targetedPrompt(point, 'transfuse').text).toBe('You named transfuse. At what haemoglobin?')
  })
  it('asks the open question when nothing was named', () => {
    expect(targetedPrompt(point, null).text).toBe(point.ask)
  })
  it('reveal quotes the students own note line, never a new fact', () => {
    expect(revealPrompt(point).text).toContain(point.noteLine)
    expect(morePrompt().text).toBe(MORE_TEXT)
  })
})
