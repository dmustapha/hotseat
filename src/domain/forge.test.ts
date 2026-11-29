// File: src/domain/forge.test.ts
import { describe, expect, it } from 'vitest'
import { MIN_POINTS, verifyForged } from './forge'
import { SEED_NOTES, seedRubric } from '../seed/upper-gi-bleed'

describe('forge', () => {
  it('the seed passes its own receipts and is a draft', () => {
    const r = seedRubric()
    expect(r.points).toHaveLength(6)
    expect(r.draft).toBe(true)
    expect(r.dropped).toBe(0)
  })
  it('drops a point whose note line is not in the notes', () => {
    const raw = { topic: 't', points: [{ text: 'x', noteLine: 'This line is not in the notes at all', ask: 'a', cue: 'c', groups: [{ terms: ['x'] }] }] }
    const res = verifyForged(raw, SEED_NOTES, 'id')
    expect(res.rubric).toBeNull()
    expect(res.dropped[0].reason).toBe('note_line_missing')
  })
  it('refuses a rubric with fewer than the minimum points', () => {
    const raw = { topic: 't', points: [{ text: 'x', noteLine: 'Arrange urgent endoscopy within 24 hours of presentation.', ask: 'a', cue: 'c', groups: [{ terms: ['endoscop*'] }] }] }
    expect(verifyForged(raw, SEED_NOTES, 'id').error).toContain(String(MIN_POINTS))
  })
  it('rejects a non-object payload', () => {
    expect(verifyForged('nonsense', SEED_NOTES, 'id').rubric).toBeNull()
  })
})
