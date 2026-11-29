import { describe, expect, it } from 'vitest'
import { NO_VOTE, creditFor, decide, parseVerdict } from './marking'

describe('marking edges', () => {
  const answer = 'I would not give a PPI'
  it('a negating model never produces FULL or PARAPHRASE credit', () => {
    const v = { credited: true, quote: 'not give a PPI', polarity: 'negates' as const }
    expect(creditFor(decide(true, v, answer).outcome, 'unprompted', false)).toBe(0)
    expect(creditFor(decide(false, v, answer).outcome, 'unprompted', false)).toBe(0)
  })
  it('an unverified quote with no anchors yields NONE and no refusal flag is needed for credit', () => {
    expect(creditFor(decide(false, NO_VOTE, answer).outcome, 'unprompted', false)).toBe(0)
  })
  it('a credited verdict with an empty quote is not a verified quote', () => {
    const v = { credited: true, quote: '', polarity: 'affirms' as const }
    expect(decide(true, v, answer).outcome).toBe('disputed')
  })
  it('parseVerdict throws on non-JSON, an unknown polarity and a non-boolean credited flag', () => {
    expect(() => parseVerdict('not json')).toThrow('not JSON')
    expect(() => parseVerdict('{"credited":true,"quote":"x","polarity":"maybe"}')).toThrow()
    expect(() => parseVerdict('{"credited":"yes","quote":"x","polarity":"affirms"}')).toThrow()
  })
  it('a revealed rung earns zero even for a FULL outcome', () => {
    expect(creditFor('full', 'revealed', false)).toBe(0)
  })
})
