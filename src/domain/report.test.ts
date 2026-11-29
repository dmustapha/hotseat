// File: src/domain/report.test.ts
import { describe, expect, it } from 'vitest'
import { seedRubric } from '../seed/upper-gi-bleed'
import { citeItems, sessionStats, templatedReport } from './report'
import { applyGrades, startViva } from './viva'

const state = applyGrades(startViva(seedRubric()), 'Resuscitate, fluids, scope, transfuse.', [], 0, 1)

describe('report', () => {
  it('drops sentences that cite no real point and attaches the note line to the rest', () => {
    const { items, dropped } = citeItems(
      { summary: 's', items: [{ kind: 'weakness', text: 'Missed the threshold', pointId: 'P2' }, { kind: 'weakness', text: 'Made up', pointId: 'P99' }] },
      state,
    )
    expect(dropped).toBe(1)
    expect(items).toHaveLength(1)
    expect(items[0].noteLine).toContain('transfuse')
  })
  it('the templated twin cites a note line for every item and needs no network', () => {
    const r = templatedReport(state)
    expect(r.origin).toBe('templated')
    expect(r.items.every(i => i.noteLine.length > 0)).toBe(true)
    expect(sessionStats(state).total).toBe(6)
  })
})
