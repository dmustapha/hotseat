import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn() }))
vi.mock('./hybrid', () => ({ callFeature: h.callFeature }))

import { MAX_NOTES_CHARS, forgeRubric } from './forge'

describe('Rubric Forge edges', () => {
  beforeEach(() => {
    h.callFeature.mockReset()
  })

  it('returns an error and no rubric when the model returns non-JSON', async () => {
    h.callFeature.mockResolvedValue({ text: 'not json', source: 'in_cloud', ms: 1, bytes: 1 })
    const res = await forgeRubric('some notes', 'id')
    expect(res.rubric).toBeNull()
    expect(res.error).toMatch(/valid JSON/)
  })
  it('caps the notes sent to the cloud at MAX_NOTES_CHARS', async () => {
    h.callFeature.mockResolvedValue({ text: '{}', source: 'in_cloud', ms: 1, bytes: 1 })
    await forgeRubric('x'.repeat(MAX_NOTES_CHARS + 500), 'id')
    const prompt = h.callFeature.mock.calls[0][0].prompt as string
    expect(prompt.split('x').length - 1).toBe(MAX_NOTES_CHARS)
  })
  it('lets a transport error propagate to the store (which shows it)', async () => {
    h.callFeature.mockImplementation(() => Promise.reject(new Error('offline')))
    await expect(forgeRubric('n', 'id')).rejects.toThrow(/offline/)
  })
  it('a well-formed reply with no points yields no rubric, not a crash', async () => {
    h.callFeature.mockResolvedValue({ text: JSON.stringify({ topic: 'T', points: [] }), source: 'in_cloud', ms: 1, bytes: 1 })
    expect((await forgeRubric('notes', 'id')).rubric).toBeNull()
  })
})
