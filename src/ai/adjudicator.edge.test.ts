import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn() }))
vi.mock('./hybrid', () => ({ callFeature: h.callFeature }))

import { seedRubric } from '../seed/upper-gi-bleed'
import { adjudicateAnswer } from './adjudicator'
import { APPEALS_MODEL } from './marker'

const point = seedRubric().points[0]
const reply = (o: unknown) => ({ text: typeof o === 'string' ? o : JSON.stringify(o), source: 'in_cloud', ms: 1, bytes: 1 })

describe('adjudicator edges', () => {
  beforeEach(() => {
    h.callFeature.mockReset()
  })

  it('sends the appeal on the appeals model constant and includes the note line', async () => {
    h.callFeature.mockResolvedValue(reply({ verdict: 'upheld', quote: 'q', polarity: 'affirms', reason: 'r' }))
    const r = await adjudicateAnswer(point, 'answer text')
    const o = h.callFeature.mock.calls[0][0]
    expect(o.cloudModel).toBe(APPEALS_MODEL)
    expect(o.prompt).toContain(point.noteLine)
    expect(r.verdict.verdict).toBe('upheld')
  })
  it('defaults a missing polarity to absent and a missing reason to empty', async () => {
    h.callFeature.mockResolvedValue(reply({ verdict: 'denied', quote: '' }))
    const r = await adjudicateAnswer(point, 'a')
    expect(r.verdict.polarity).toBe('absent')
    expect(r.verdict.reason).toBe('')
  })
  it('rejects an unknown verdict word, a missing quote and non-JSON', async () => {
    h.callFeature.mockResolvedValueOnce(reply({ verdict: 'maybe', quote: '' }))
    await expect(adjudicateAnswer(point, 'a')).rejects.toThrow(/unexpected shape/)
    h.callFeature.mockResolvedValueOnce(reply({ verdict: 'upheld' }))
    await expect(adjudicateAnswer(point, 'a')).rejects.toThrow(/unexpected shape/)
    h.callFeature.mockResolvedValueOnce(reply('not json'))
    await expect(adjudicateAnswer(point, 'a')).rejects.toThrow()
  })
  it('propagates a transport failure so the queue can mark the job errored', async () => {
    h.callFeature.mockImplementation(() => Promise.reject(new Error('429')))
    await expect(adjudicateAnswer(point, 'a')).rejects.toThrow(/429/)
  })
})
