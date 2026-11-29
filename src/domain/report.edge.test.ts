import { describe, expect, it } from 'vitest'
import { seedRubric } from '../seed/upper-gi-bleed'
import { citeItems, pointCovered, sessionStats, templatedReport } from './report'
import { applyGrades, startViva } from './viva'

const fresh = startViva(seedRubric())

describe('report edges', () => {
  it('drops an item with blank text even when its point is real', () => {
    const { items, dropped } = citeItems({ summary: '', items: [{ kind: 'strength', text: '   ', pointId: 'P2' }] }, fresh)
    expect(items).toEqual([])
    expect(dropped).toBe(1)
  })
  it('an empty draft keeps nothing and drops nothing', () => {
    expect(citeItems({ summary: '', items: [] }, fresh)).toEqual({ items: [], dropped: 0 })
  })
  it('stats of an untouched session are all zero except the total', () => {
    const s = sessionStats(fresh)
    expect(s.total).toBe(6)
    expect(s.credited + s.disputed + s.revealed + s.skipped + s.bluffs + s.hedges).toBe(0)
  })
  it('the templated twin lists at most three weaknesses, each with a note line, and no strengths when nothing was credited', () => {
    const r = templatedReport(fresh)
    expect(r.items.filter(i => i.kind === 'weakness')).toHaveLength(3)
    expect(r.items.some(i => i.kind === 'strength')).toBe(false)
    expect(r.summary).toMatch(/^0 of 6 points credited/)
    expect(r.dropped).toBe(0)
  })
  it('pointCovered reads the whole transcript against the anchors', () => {
    expect(pointCovered(fresh, 'P2')).toBe(false)
    const said = applyGrades(fresh, 'transfuse at 7', [], 0, 1)
    expect(pointCovered(said, 'P2')).toBe(true)
  })
})
