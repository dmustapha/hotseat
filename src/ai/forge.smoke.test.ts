// File: src/ai/forge.smoke.test.ts
import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn() }))
vi.mock('./hybrid', () => ({ callFeature: h.callFeature }))

import { SEED_NOTES, seedRubric } from '../seed/upper-gi-bleed'
import { forgeRubric } from './forge'

describe('Rubric Forge', () => {
  it('makes exactly one only_in_cloud call and returns a receipted rubric', async () => {
    const raw = { topic: 'T', points: seedRubric().points.map(({ text, noteLine, ask, cue, groups }) => ({ text, noteLine, ask, cue, groups })) }
    h.callFeature.mockResolvedValue({ text: JSON.stringify(raw), source: 'in_cloud', ms: 1, bytes: 1 })
    const res = await forgeRubric(SEED_NOTES, 'id')
    expect(h.callFeature).toHaveBeenCalledTimes(1)
    expect(h.callFeature.mock.calls[0][0]).toMatchObject({ feature: 'forge', mode: 'only_in_cloud' })
    expect(res.rubric?.points).toHaveLength(6)
    expect(res.rubric?.forgedBy).toBe('in_cloud')
  })
  it('drops a forged point whose note line is invented', async () => {
    const pts = seedRubric().points.map(({ text, noteLine, ask, cue, groups }) => ({ text, noteLine, ask, cue, groups }))
    pts[0].noteLine = 'A line the student never wrote'
    h.callFeature.mockResolvedValue({ text: JSON.stringify({ topic: 'T', points: pts }), source: 'in_cloud', ms: 1, bytes: 1 })
    expect((await forgeRubric(SEED_NOTES, 'id')).rubric?.points).toHaveLength(5)
  })
})
