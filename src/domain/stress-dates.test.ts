// Stress class 8: the exam-date queue with a past date, today, 400 days away, an invalid date and the local calendar.
import { afterEach, describe, expect, it } from 'vitest'
import { MS_PER_DAY, daysToExam, daysUntil, dueQueue, intervalFor, localDayNumber, updateLedger } from './ledger'
import { examLine } from '../ui/labels'
import type { PointProgress } from './types'

const today = Math.floor(Date.UTC(2026, 10, 30) / MS_PER_DAY)
const credited = (id: string): PointProgress => ({
  pointId: id, status: 'credited', credit: 1, creditRung: 'unprompted', rungAtDispute: null, outcome: 'full', quote: 'q', source: 'on_device',
  hedged: false, namedWord: null, refusedClaim: false, directionHold: null, appeal: { state: 'none', quote: null, reason: null, source: null },
})
const origTZ = process.env.TZ
afterEach(() => {
  process.env.TZ = origTZ
})

describe('stress dates: the exam-date line and pacing', () => {
  it('past date: pacing treats it as today (0) but the line says the date has passed, never "today"', () => {
    expect(daysUntil('2026-11-01', today)).toBe(0)
    expect(daysToExam('2026-11-01', today)).toBe(-29)
    expect(examLine(daysToExam('2026-11-01', today))).toMatch(/has passed/)
  })
  it('today: 0 days, the line says today, every interval is at least one day', () => {
    expect(daysToExam('2026-11-30', today)).toBe(0)
    expect(examLine(0)).toMatch(/today/)
    for (let box = 0; box <= 4; box++) expect(intervalFor(box, 0)).toBe(1)
  })
  it('400 days away: the base Leitner intervals apply unchanged', () => {
    const days = daysUntil(new Date(Date.UTC(2028, 0, 4)).toISOString().slice(0, 10), today)!
    expect(days).toBe(400)
    expect([0, 1, 2, 3, 4].map(b => intervalFor(b, days))).toEqual([1, 2, 4, 7, 14])
  })
  it('invalid dates (a 30 February, a 13th month, junk, a number) give no date, never a silent wrong one', () => {
    for (const bad of ['2026-02-30', '2026-13-01', 'soon', '', '9999-99-99']) {
      expect(daysUntil(bad, today)).toBeNull()
      expect(daysToExam(bad, today)).toBeNull()
    }
    expect(daysUntil(12 as unknown as string, today)).toBeNull()
  })
  it('a past exam still lets the ledger run: a credited point comes due again tomorrow', () => {
    const ledger = updateLedger([], 't', [credited('P1')], today, daysUntil('2026-01-01', today))
    expect(ledger[0].dueDay).toBe(today + 1)
    expect(dueQueue(ledger, 't', today + 1)).toHaveLength(1)
  })
})

describe('stress dates: local calendar day, not UTC', () => {
  it('17:00 in Los Angeles on 1 Dec is 1 Dec (UTC already says 2 Dec)', () => {
    process.env.TZ = 'America/Los_Angeles'
    const ms = Date.UTC(2026, 11, 2, 1, 0) // 2 Dec 01:00 UTC = 1 Dec 17:00 PST
    expect(localDayNumber(ms)).toBe(Math.floor(Date.UTC(2026, 11, 1) / MS_PER_DAY))
    expect(daysToExam('2026-12-02', localDayNumber(ms))).toBe(1)
  })
  it('00:30 in Lagos on 1 Dec is 1 Dec (UTC still says 30 Nov)', () => {
    process.env.TZ = 'Africa/Lagos'
    const ms = Date.UTC(2026, 10, 30, 23, 30)
    expect(localDayNumber(ms)).toBe(Math.floor(Date.UTC(2026, 11, 1) / MS_PER_DAY))
    expect(examLine(daysToExam('2026-12-01', localDayNumber(ms)))).toMatch(/today/)
  })
})
