import { describe, expect, it } from 'vitest'
import { summariseChecks, summariseRuns } from './calibration'
import type { CheckResult } from './types'

const row = (o: Partial<CheckResult>): CheckResult => ({ answerLabel: 'a', pointId: 'P1', truth: false, codeYes: false, nanoYes: false, nanoVerified: false, outcome: 'none', ...o })

describe('calibration edges', () => {
  it('an empty run has zero everything and a 0 percent disagreement, not NaN', () => {
    const s = summariseChecks([])
    expect(s.checks).toBe(0)
    expect(s.disagreementPct).toBe(0)
    expect(s.code).toEqual({ unearned: 0, missed: 0 })
  })
  it('counts an agreed unearned mark and rounds the disagreement share to one decimal', () => {
    const rows = [row({ codeYes: true, nanoYes: true, nanoVerified: true, outcome: 'full' }), row({}), row({ codeYes: true })]
    const s = summariseChecks(rows)
    expect(s.agreedUnearned).toBe(1)
    expect(s.disagreements).toBe(1)
    expect(s.disagreementPct).toBe(33.3)
  })
  it('the model saying yes with an unverified quote disagrees with code that says yes', () => {
    const s = summariseChecks([row({ codeYes: true, nanoYes: true, nanoVerified: false, outcome: 'disputed' })])
    expect(s.disagreements).toBe(1)
    expect(s.nano.unearned).toBe(1)
    expect(s.pipeline.unearned).toBe(0)
  })
  it('a single run has a degenerate range (min equals max)', () => {
    const r = summariseRuns([summariseChecks([row({ codeYes: true })])])
    expect(r?.runs).toBe(1)
    expect(r?.codeUnearned).toEqual({ min: 1, max: 1 })
  })
})
