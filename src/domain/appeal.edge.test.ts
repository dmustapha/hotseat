import { describe, expect, it } from 'vitest'
import { seedRubric } from '../seed/upper-gi-bleed'
import { applyAppeal, canAppeal } from './appeal'
import { applyGrades, startViva } from './viva'
import type { Graded } from './types'

const no = (pointId: string): Graded => ({ pointId, verdict: { credited: false, quote: '', polarity: 'absent' }, source: 'on_device' })
const disputed = () => applyGrades(startViva(seedRubric()), 'I would give aspirin for the pain', [no('P6')], 0, 1)
const denial = { verdict: 'denied' as const, quote: '', polarity: 'negates' as const, reason: 'no' }

describe('appeal edges', () => {
  it('cannot appeal an unknown point or a point that was never disputed', () => {
    expect(canAppeal(disputed(), 'P99')).toBe(false)
    expect(canAppeal(disputed(), 'P1')).toBe(false)
  })
  it('a denied verdict is final: the same point cannot be appealed again', () => {
    const s = applyAppeal(disputed(), 'P6', denial, 'in_cloud')
    expect(canAppeal(s, 'P6')).toBe(false)
  })
  it('an upheld verdict with a negating polarity changes nothing', () => {
    const s = applyAppeal(disputed(), 'P6', { verdict: 'upheld', quote: 'give aspirin', polarity: 'negates', reason: 'x' }, 'in_cloud')
    expect(s.progress.P6.status).toBe('disputed')
  })
})
