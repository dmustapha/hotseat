// File: src/domain/ledger.test.ts
import { describe, expect, it } from 'vitest'
import { dueQueue, intervalFor, updateLedger } from './ledger'
import type { PointProgress } from './types'

const prog = (pointId: string, status: PointProgress['status'], creditRung: PointProgress['creditRung']): PointProgress => ({
  pointId, status, credit: 1, creditRung, rungAtDispute: null, outcome: null, quote: null, source: null, hedged: false, namedWord: null, refusedClaim: false, directionHold: null,
  appeal: { state: 'none', quote: null, reason: null, source: null },
})

describe('ledger', () => {
  it('climbs a box only on an unprompted credit, otherwise falls to box 0', () => {
    const e = updateLedger([], 't', [prog('P1', 'credited', 'unprompted'), prog('P2', 'credited', 'probed')], 100, null)
    expect(e.find(x => x.pointId === 'P1')?.box).toBe(1)
    expect(e.find(x => x.pointId === 'P2')?.box).toBe(0)
    expect(e.find(x => x.pointId === 'P1')?.dueDay).toBe(102)
  })
  it('keeps ledger entries for points not practised in this session', () => {
    const first = updateLedger([], 't', [prog('P1', 'credited', 'unprompted'), prog('P2', 'open', null)], 100, null)
    const second = updateLedger(first, 't', [prog('P2', 'credited', 'unprompted')], 101, null)
    expect(second.map(e => e.pointId).sort()).toEqual(['P1', 'P2'])
  })
  it('squeezes intervals when the exam is close', () => {
    expect(intervalFor(4, 4)).toBe(2)
    expect(intervalFor(4, null)).toBe(14)
  })
  it('lists due points, lowest box first', () => {
    const e = updateLedger([], 't', [prog('P1', 'credited', 'unprompted'), prog('P2', 'open', null)], 100, null)
    expect(dueQueue(e, 't', 101).map(x => x.pointId)).toEqual(['P2'])
    expect(dueQueue(e, 't', 102).map(x => x.pointId)).toEqual(['P2', 'P1'])
  })
})
