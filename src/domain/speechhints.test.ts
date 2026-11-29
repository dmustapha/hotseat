import { describe, expect, it } from 'vitest'
import { MAX_HINTS, speechHints } from './speechhints'
import { seedRubric } from '../seed/upper-gi-bleed'
import type { Rubric } from './types'

describe('speech hints', () => {
  it('returns nothing without a rubric', () => {
    expect(speechHints(null)).toEqual([])
  })
  it('collects anchor terms, strips the prefix star, and skips digits and short words', () => {
    const r = seedRubric()
    r.points[0].groups = [{ terms: ['cannula*', 'two', '2', 'Large-bore'] }]
    const hints = speechHints(r)
    expect(hints).toContain('cannula')
    expect(hints).toContain('Large-bore')
    expect(hints).not.toContain('2')
    expect(hints).not.toContain('two')
  })
  it('deduplicates case-insensitively and caps the list', () => {
    const r = { ...seedRubric(), points: seedRubric().points.slice(0, 1) } as Rubric
    r.points[0].groups = [{ terms: ['Aspirin', 'aspirin', 'ASPIRIN'] }]
    expect(speechHints(r)).toEqual(['Aspirin'])
    const many = seedRubric()
    many.points[0].groups = [{ terms: Array.from({ length: 80 }, (_, i) => `term${String.fromCharCode(97 + (i % 26))}${i}`) }]
    expect(speechHints(many).length).toBe(MAX_HINTS)
  })
  it('only ever reads the rubric (pure)', () => {
    const r = seedRubric()
    const before = JSON.stringify(r)
    speechHints(r)
    expect(JSON.stringify(r)).toBe(before)
  })
})
