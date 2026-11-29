// File: src/domain/appeal.test.ts
import { describe, expect, it } from 'vitest'
import { seedRubric } from '../seed/upper-gi-bleed'
import { applyAppeal, canAppeal } from './appeal'
import { applyGrades, startViva } from './viva'
import type { Graded } from './types'

const no = (pointId: string): Graded => ({ pointId, verdict: { credited: false, quote: '', polarity: 'absent' }, source: 'on_device' })
const yes = (pointId: string, quote: string): Graded => ({ pointId, verdict: { credited: true, quote, polarity: 'affirms' }, source: 'on_device' })

/** The live bug: the model wrongly affirmed "give aspirin" against a point that says stop it. Held for direction. */
function disputed() {
  return applyGrades(startViva(seedRubric()), 'I would give aspirin for the pain', [yes('P6', 'give aspirin for the pain')], 0, 1)
}

/** An ordinary dispute: the keywords hit, the model gave no vote. */
function plainDisputed() {
  return applyGrades(startViva(seedRubric()), 'I would stop the aspirin', [no('P6')], 0, 1)
}

describe('appeal', () => {
  it('can appeal a disputed point', () => {
    expect(canAppeal(disputed(), 'P6')).toBe(true)
  })
  it('an upheld verdict that quotes the wrong direction is denied with the direction reason', () => {
    const s = applyAppeal(disputed(), 'P6', { verdict: 'upheld', quote: 'give aspirin', polarity: 'affirms', reason: 'mentions aspirin' }, 'in_cloud')
    expect(s.progress.P6.status).toBe('disputed')
    expect(s.progress.P6.appeal.state).toBe('denied')
    expect(s.progress.P6.appeal.reason).toBe('The examiner checks direction: your answer says give, the point is to stop.')
  })
  it('a direction-held point is credited only when the cloud quotes a stop and affirms', () => {
    const held = applyGrades(startViva(seedRubric()), 'I would stop warfarin. I would also give aspirin for the pain.', [yes('P6', 'stop warfarin')], 0, 1)
    expect(held.progress.P6.directionHold?.term).toBe('aspirin')
    const s = applyAppeal(held, 'P6', { verdict: 'upheld', quote: 'stop warfarin', polarity: 'affirms', reason: 'states it' }, 'in_cloud')
    expect(s.progress.P6.status).toBe('credited')
    expect(s.progress.P6.directionHold).toBeNull()
  })
  it('an upheld verdict with a real quote and affirming polarity credits the point', () => {
    const s = applyAppeal(plainDisputed(), 'P6', { verdict: 'upheld', quote: 'stop the aspirin', polarity: 'affirms', reason: 'states it' }, 'in_cloud')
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
