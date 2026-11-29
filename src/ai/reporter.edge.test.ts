import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn() }))
vi.mock('./hybrid', () => ({ callFeature: h.callFeature }))

import { seedRubric } from '../seed/upper-gi-bleed'
import { startViva } from '../domain/viva'
import { templatedReport } from '../domain/report'
import { cloudReport } from './reporter'

describe('reporter edges', () => {
  beforeEach(() => {
    h.callFeature.mockReset()
  })

  it('the summary line is computed by code, never taken from the model', async () => {
    const state = startViva(seedRubric())
    h.callFeature.mockResolvedValue({ text: JSON.stringify({ summary: 'ALL CORRECT 100%', items: [] }), source: 'in_cloud', ms: 1, bytes: 1 })
    const r = await cloudReport(state)
    expect(r.summary).toBe(templatedReport(state).summary)
    expect(r.summary).not.toContain('ALL CORRECT')
  })
  it('tolerates a draft without an items array and labels an on-device answer', async () => {
    h.callFeature.mockResolvedValue({ text: '{}', source: 'on_device', ms: 1, bytes: 0 })
    const r = await cloudReport(startViva(seedRubric()))
    expect(r.items).toEqual([])
    expect(r.origin).toBe('on_device')
  })
  it('rejects on non-JSON so the store falls back to the templated twin', async () => {
    h.callFeature.mockResolvedValue({ text: 'nope', source: 'in_cloud', ms: 1, bytes: 1 })
    await expect(cloudReport(startViva(seedRubric()))).rejects.toThrow()
  })
})
