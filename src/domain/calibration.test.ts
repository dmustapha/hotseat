// File: src/domain/calibration.test.ts
import { describe, expect, it } from 'vitest'
import { summariseChecks, summariseRuns } from './calibration'
import type { CheckResult } from './types'

const row = (o: Partial<CheckResult>): CheckResult => ({ answerLabel: 'a', pointId: 'P1', truth: false, codeYes: false, nanoYes: false, nanoVerified: false, outcome: 'none', ...o })

describe('calibration', () => {
  const rows = [
    row({ truth: true, codeYes: true, nanoYes: true, nanoVerified: true, outcome: 'full' }),
    row({ truth: false, codeYes: true, nanoYes: false, nanoVerified: false, outcome: 'disputed' }),
    row({ truth: true, codeYes: false, nanoYes: false, nanoVerified: false, outcome: 'none' }),
  ]
  it('tallies unearned and missed per voter and counts disagreements', () => {
    const s = summariseChecks(rows)
    expect(s.code).toEqual({ unearned: 1, missed: 1 })
    expect(s.pipeline).toEqual({ unearned: 0, missed: 1 })
    expect(s.disagreements).toBe(1)
    expect(s.agreedUnearned).toBe(0)
  })
  it('reports ranges across runs and nothing for zero runs', () => {
    expect(summariseRuns([])).toBeNull()
    const r = summariseRuns([summariseChecks(rows), summariseChecks(rows.slice(0, 1))])
    expect(r?.runs).toBe(2)
    expect(r?.disagreements).toEqual({ min: 0, max: 1 })
  })
})
