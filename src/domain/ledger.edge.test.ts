import { describe, expect, it } from 'vitest'
import { MAX_BOX, MS_PER_DAY, dayNumber, daysUntil, dueQueue, intervalFor, updateLedger } from './ledger'
import type { PointProgress } from './types'

const prog = (pointId: string, status: PointProgress['status'], creditRung: PointProgress['creditRung']): PointProgress => ({
  pointId, status, credit: 1, creditRung, rungAtDispute: null, outcome: null, quote: null, source: null, hedged: false, namedWord: null, refusedClaim: false, directionHold: null,
  appeal: { state: 'none', quote: null, reason: null, source: null },
})

describe('ledger edges', () => {
  it('never climbs past the top box', () => {
    let e = updateLedger([], 't', [prog('P1', 'credited', 'unprompted')], 1, null)
    for (let i = 0; i < 8; i++) e = updateLedger(e, 't', [prog('P1', 'credited', 'unprompted')], 1, null)
    expect(e[0].box).toBe(MAX_BOX)
  })
  it('a disputed or revealed point falls back to box 0 even from a high box', () => {
    let e = updateLedger([], 't', [prog('P1', 'credited', 'unprompted')], 1, null)
    e = updateLedger(e, 't', [prog('P1', 'disputed', null)], 2, null)
    expect(e[0].box).toBe(0)
  })
  it('keeps another topic untouched', () => {
    const a = updateLedger([], 'a', [prog('P1', 'credited', 'unprompted')], 1, null)
    const b = updateLedger(a, 'b', [prog('P1', 'open', null)], 1, null)
    expect(b.filter(x => x.topicId === 'a')).toHaveLength(1)
    expect(b.filter(x => x.topicId === 'a')[0].box).toBe(1)
  })
  it('clamps box and exam distance: negative box uses the first interval, zero days still gives one day', () => {
    expect(intervalFor(-3, null)).toBe(1)
    expect(intervalFor(99, null)).toBe(14)
    expect(intervalFor(4, 0)).toBe(1)
  })
  it('daysUntil handles no date, a bad date, a past date and a future date', () => {
    const today = dayNumber(Date.UTC(2026, 10, 29))
    expect(daysUntil(null, today)).toBeNull()
    expect(daysUntil('not a date', today)).toBeNull()
    expect(daysUntil('2026-11-01', today)).toBe(0)
    expect(daysUntil(new Date(Date.UTC(2026, 11, 9)).toISOString(), today)).toBe(10)
    expect(dayNumber(MS_PER_DAY * 3 + 5)).toBe(3)
  })
  it('dueQueue is empty for an unknown topic and breaks box ties by due day', () => {
    const e = updateLedger([], 't', [prog('P1', 'open', null), prog('P2', 'open', null)], 10, null)
    expect(dueQueue(e, 'zzz', 99)).toEqual([])
    const tied = [{ ...e[0], dueDay: 12 }, { ...e[1], dueDay: 11 }]
    expect(dueQueue(tied, 't', 12).map(x => x.pointId)).toEqual(['P2', 'P1'])
  })
})
