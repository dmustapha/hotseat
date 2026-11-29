// File: src/domain/marking.test.ts
import { describe, expect, it } from 'vitest'
import { NO_VOTE, creditFor, decide, parseVerdict } from './marking'

const yes = (quote: string) => ({ credited: true, quote, polarity: 'affirms' as const })

describe('marking', () => {
  const answer = 'I would transfuse if Hb under 7'
  it('FULL needs anchors and a verified affirming quote', () => {
    expect(decide(true, yes('transfuse if Hb under 7'), answer).outcome).toBe('full')
  })
  it('DISPUTED when anchors match and the model disagrees', () => {
    expect(decide(true, NO_VOTE, answer).outcome).toBe('disputed')
    expect(decide(true, { credited: true, quote: 'x', polarity: 'negates' }, answer).outcome).toBe('disputed')
  })
  it('PARAPHRASE when only the model affirms with a verified quote', () => {
    expect(decide(false, yes('transfuse if Hb under 7'), answer).outcome).toBe('paraphrase')
  })
  it('NONE when neither voter agrees', () => {
    expect(decide(false, NO_VOTE, answer).outcome).toBe('none')
  })
  it('NO QUOTE, NO MARK: an invented quote is refused and flagged', () => {
    const d = decide(true, yes('give high dose steroids'), answer)
    expect(d.outcome).toBe('disputed')
    expect(d.refusedClaim).toBe(true)
    expect(d.quote).toBeNull()
  })
  it('credit drops by rung and is capped for paraphrase and hedging', () => {
    expect(creditFor('full', 'unprompted', false)).toBe(1)
    expect(creditFor('full', 'probed', false)).toBe(0.75)
    expect(creditFor('full', 'prompted', false)).toBe(0.5)
    expect(creditFor('full', 'unprompted', true)).toBe(0.5)
    expect(creditFor('paraphrase', 'unprompted', false)).toBe(0.5)
    expect(creditFor('disputed', 'unprompted', false)).toBe(0)
  })
  it('parseVerdict rejects malformed model output', () => {
    expect(() => parseVerdict('not json')).toThrow()
    expect(() => parseVerdict('{"credited":"yes"}')).toThrow()
    expect(parseVerdict('{"credited":true,"quote":"a b c","polarity":"affirms"}').credited).toBe(true)
  })
})
