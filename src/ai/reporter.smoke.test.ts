// File: src/ai/reporter.smoke.test.ts
import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn() }))
vi.mock('./hybrid', () => ({ callFeature: h.callFeature }))

import { seedRubric } from '../seed/upper-gi-bleed'
import { startViva } from '../domain/viva'
import { cloudReport } from './reporter'

describe('reporter', () => {
  it('calls prefer_in_cloud once and drops uncited sentences', async () => {
    const body = { summary: 'Two sentences.', items: [{ kind: 'weakness', text: 'Missed the threshold', pointId: 'P2' }, { kind: 'weakness', text: 'Made up', pointId: 'P99' }] }
    h.callFeature.mockResolvedValue({ text: JSON.stringify(body), source: 'in_cloud', ms: 1, bytes: 1 })
    const r = await cloudReport(startViva(seedRubric()))
    expect(h.callFeature.mock.calls[0][0]).toMatchObject({ feature: 'report', mode: 'prefer_in_cloud' })
    expect(r.items).toHaveLength(1)
    expect(r.dropped).toBe(1)
    expect(r.origin).toBe('cloud')
  })
})
