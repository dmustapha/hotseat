// File: src/ai/adjudicator.smoke.test.ts
import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn() }))
vi.mock('./hybrid', () => ({ callFeature: h.callFeature }))

import { seedRubric } from '../seed/upper-gi-bleed'
import { startViva } from '../domain/viva'
import { adjudicate } from './adjudicator'

describe('adjudicator', () => {
  it('makes one only_in_cloud appeal call and returns the verdict with its source', async () => {
    h.callFeature.mockResolvedValue({ text: '{"verdict":"denied","quote":"","polarity":"negates","reason":"Aspirin is the drug to stop."}', source: 'in_cloud', ms: 1, bytes: 1 })
    const r = await adjudicate(startViva(seedRubric()), 'P6')
    expect(h.callFeature).toHaveBeenCalledTimes(1)
    expect(h.callFeature.mock.calls[0][0]).toMatchObject({ feature: 'appeal', mode: 'only_in_cloud' })
    expect(r.verdict.verdict).toBe('denied')
    expect(r.source).toBe('in_cloud')
  })
  it('rejects a malformed verdict', async () => {
    h.callFeature.mockResolvedValue({ text: '{"nope":1}', source: 'in_cloud', ms: 1, bytes: 1 })
    await expect(adjudicate(startViva(seedRubric()), 'P6')).rejects.toThrow()
  })
})
