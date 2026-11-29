// File: src/domain/appeal.test.ts
import { describe, expect, it } from 'vitest'
import { seedRubric } from '../seed/upper-gi-bleed'
import { applyAppeal, canAppeal } from './appeal'
import { applyGrades, startViva } from './viva'
import type { Graded } from './types'

const no = (pointId: string): Graded => ({ pointId, verdict: { credited: false, quote: '', polarity: 'absent' }, source: 'on_device' })

function disputed() {
  return applyGrades(startViva(seedRubric()), 'I would give aspirin for the pain', [no('P6')], 0, 1)
}

describe('appeal', () => {
  it('can appeal a disputed point', () => {
    expect(canAppeal(disputed(), 'P6')).toBe(true)
  })
  it('an upheld verdict with a real quote and affirming polarity credits the point', () => {
    const s = applyAppeal(disputed(), 'P6', { verdict: 'upheld', quote: 'give aspirin', polarity: 'affirms', reason: 'states it' }, 'in_cloud')
    expect(s.progress.P6.status).toBe('credited')
    expect(s.progress.P6.appeal.state).toBe('upheld')
    expect(s.progress.P6.source).toBe('in_cloud')
  })
  it('a denied verdict leaves the mark and records the reason', () => {
    const s = applyAppeal(disputed(), 'P6', { verdict: 'denied', quote: 'give aspirin', polarity: 'negates', reason: 'Aspirin is the drug to stop.' }, 'in_cloud')
    expect(s.progress.P6.status).toBe('disputed')
    expect(s.progress.P6.appeal.state).toBe('denied')
  })
  it('an upheld verdict with an invented quote changes nothing', () => {
    const s = applyAppeal(disputed(), 'P6', { verdict: 'upheld', quote: 'stop warfarin and reverse it', polarity: 'affirms', reason: 'x' }, 'in_cloud')
    expect(s.progress.P6.status).toBe('disputed')
    expect(s.progress.P6.appeal.state).toBe('denied')
  })
})
