// File: src/domain/anchors.test.ts
import { describe, expect, it } from 'vitest'
import { anchorsMatch, anyGroupMatches, namedWord, termMatcher } from './anchors'
import type { RubricPoint } from './types'

const point: RubricPoint = {
  id: 'P2',
  text: 'Transfuse below 7',
  noteLine: 'Transfuse when haemoglobin falls below 7 g/dL.',
  ask: 'When do you give blood?',
  cue: 'At what haemoglobin?',
  groups: [{ terms: ['transfus*', 'blood', 'haemoglobin'] }, { terms: ['7', 'seven'] }],
}

describe('anchors', () => {
  it('matches when every group matches', () => {
    expect(anchorsMatch(point, 'I would transfuse if the haemoglobin is under 7.')).toBe(true)
    expect(anchorsMatch(point, 'Transfuse if under seven')).toBe(true)
  })
  it('does not match a wrong number or a decimal of the right number', () => {
    expect(anchorsMatch(point, 'Transfuse at 10')).toBe(false)
    expect(anchorsMatch(point, 'Transfuse at 7.5')).toBe(false)
  })
  it('lets a whole number carry a unit but not extend into a longer number', () => {
    expect(anchorsMatch(point, 'Transfuse below 7g/dL')).toBe(true)
    expect(anchorsMatch(point, 'Transfuse at 70')).toBe(false)
  })
  it('treats a trailing star as a prefix and a plain term as a whole word', () => {
    expect(termMatcher('transfus*')?.test(' transfusion')).toBe(true)
    expect(termMatcher('cannula')?.test(' cannulae')).toBe(false)
  })
  it('names the word a bluffer said without the detail', () => {
    expect(namedWord(point, 'Resuscitate, fluids, transfuse.')).toBe('transfuse')
    expect(namedWord(point, 'Nothing relevant')).toBeNull()
    expect(namedWord(point, 'transfuse at 7')).toBeNull()
  })
  it('flags incidental matches as candidates', () => {
    expect(anyGroupMatches(point, 'give blood')).toBe(true)
    expect(anyGroupMatches(point, 'pancreas')).toBe(false)
  })
})
