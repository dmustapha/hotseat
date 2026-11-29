// Debug Phase 6: regression tests for the Phase 5 domain critique (debug-results/phase-5-domain-critique.md).
// Pure domain code, no fakes. Each block names the finding it closes.
import { describe, expect, it } from 'vitest'
import { anchorsMatch, namedWord } from './anchors'
import { applyAppeal } from './appeal'
import { directionConflict, directionOf } from './direction'
import { verifyForged } from './forge'
import { decide, decideForPoint } from './marking'
import { lineInNotes } from './receipts'
import { citeItems } from './report'
import { quoteAffirmedInText } from './text'
import { applyGrades, startViva } from './viva'
import { seedRubric } from '../seed/upper-gi-bleed'
import type { AppealVerdict, RubricPoint, VivaState } from './types'

const seed = seedRubric()
const byText = (re: RegExp): RubricPoint => seed.points.find(p => re.test(p.text)) as RubricPoint
const stopPoint = byText(/stop or reverse/i)
const scorePoint = byText(/Blatchford/i)
const scopePoint = byText(/endoscopy/i)
const agree = (quote: string) => ({ credited: true, quote, polarity: 'affirms' as const })

describe('M1: direction guard sees both halves of an unpunctuated clause', () => {
  it.each([
    'stop warfarin then give aspirin for the pain',
    'I would stop the warfarin plus give aspirin',
    'stop warfarin also give aspirin',
    'stop warfarin while giving aspirin',
    'stop warfarin give aspirin',
  ])('holds "%s"', answer => {
    expect(directionConflict(stopPoint, answer)?.term).toBe('aspirin')
    expect(decideForPoint(stopPoint, true, agree('stop warfarin'), answer).outcome).toBe('disputed')
  })
  it.each(['avoid giving aspirin', 'give vitamin K to reverse the warfarin', 'stop giving aspirin and warfarin'])('still passes the correct "%s"', answer => {
    expect(directionConflict(stopPoint, answer)).toBeNull()
  })
})

describe('M2: negation without the apostrophe, and after the cue', () => {
  it.each(['dont stop aspirin', 'I wouldnt stop aspirin', 'I wont stop the aspirin', 'shouldnt stop aspirin'])('holds "%s"', answer => {
    expect(directionConflict(stopPoint, answer)?.said).toBe('give')
    expect(decideForPoint(stopPoint, true, agree('stop aspirin'), answer).outcome).not.toBe('full')
  })
  it('"give no aspirin" reads as a stop, "give no PPI" as a stop', () => {
    expect(directionOf('give no aspirin')).toBe('stop')
    expect(directionConflict(stopPoint, 'give no aspirin')).toBeNull()
    expect(directionConflict(byText(/proton pump/i), 'give no PPI')?.said).toBe('stop')
  })
})

describe('M4: the quote must be real evidence', () => {
  it('a filler quote ("the") never earns a full mark, even with the anchors matched', () => {
    expect(decide(true, agree('the'), 'I forgot the blatchford').outcome).toBe('full')
    expect(decideForPoint(scorePoint, true, agree('the'), 'I forgot the blatchford').outcome).toBe('disputed')
  })
  it('a quote must match whole words: "ion" is not in "transfusion"', () => {
    expect(quoteAffirmedInText('ion', 'restrictive transfusion')).toBe(false)
    expect(quoteAffirmedInText('restrictive transfusion', 'a restrictive transfusion strategy')).toBe(true)
  })
  it('a quote cut out of a negated sentence is not affirming', () => {
    expect(quoteAffirmedInText('transfuse below 7', 'I would not transfuse below 7')).toBe(false)
    expect(quoteAffirmedInText('transfuse below 7', "I wouldn't transfuse below 7")).toBe(false)
    expect(quoteAffirmedInText('transfuse below 7', 'no doubt, I would transfuse below 7')).toBe(true)
  })
  it('an appeal quote stitched across two turns is denied', () => {
    let s: VivaState = startViva(seed, [stopPoint.id])
    s = applyGrades(s, 'I would stop', [{ pointId: stopPoint.id, verdict: null, source: null }], 0, 1)
    s = { ...s, progress: { ...s.progress, [stopPoint.id]: { ...s.progress[stopPoint.id], status: 'disputed', appeal: { state: 'running', quote: null, reason: null, source: null } } } }
    s = { ...s, turns: [...s.turns, { ...s.turns[0], index: 1, answer: 'the aspirin' }] }
    const v: AppealVerdict = { verdict: 'upheld', quote: 'stop the aspirin', polarity: 'affirms', reason: '' }
    expect(applyAppeal(s, stopPoint.id, v, 'in_cloud').progress[stopPoint.id].appeal.state).toBe('denied')
  })
})

describe('M5: forge drops junk anchor terms', () => {
  const notes = 'Arrange urgent endoscopy within 24 hours of presentation.\nStart a proton pump inhibitor before endoscopy.\nUse the Glasgow-Blatchford score.'
  const raw = (groups: { terms: string[] }[]) => ({
    topic: 't',
    points: [
      { text: 'Urgent endoscopy within 24 hours', noteLine: 'Arrange urgent endoscopy within 24 hours of presentation.', ask: 'a', cue: 'c', groups },
      { text: 'Start a PPI', noteLine: 'Start a proton pump inhibitor before endoscopy.', ask: 'a', cue: 'c', groups: [{ terms: ['proton pump'] }] },
      { text: 'Glasgow-Blatchford score', noteLine: 'Use the Glasgow-Blatchford score.', ask: 'a', cue: 'c', groups: [{ terms: ['blatchford'] }] },
    ],
  })
  it('"a*", "the" and "a" cannot make a group that any answer satisfies', () => {
    const r = verifyForged(raw([{ terms: ['endoscop*', 'a*'] }, { terms: ['presentation', 'the', 'a'] }]), notes, 'f', 'in_cloud')
    const p = r.rubric?.points[0] as RubricPoint
    expect(p.groups.flatMap(g => g.terms)).not.toContain('a*')
    expect(p.groups.flatMap(g => g.terms)).not.toContain('the')
    expect(anchorsMatch(p, 'I would just do a thing')).toBe(false)
  })
  it('the seed rubric still keeps all six points with their short real terms (hb, iv line, 2)', () => {
    expect(seed.points).toHaveLength(6)
    expect(seed.points.flatMap(p => p.groups.flatMap(g => g.terms))).toEqual(expect.arrayContaining(['hb', '2', 'gbs']))
  })
})

describe('S1: a final appeal verdict cannot be re-rolled', () => {
  it('a second upheld verdict on a denied point changes nothing', () => {
    let s = startViva(seed, [stopPoint.id])
    s = applyGrades(s, 'I would give aspirin for the pain', [{ pointId: stopPoint.id, verdict: agree('give aspirin'), source: 'on_device' }], 0, 1)
    const denied = applyAppeal(s, stopPoint.id, { verdict: 'denied', quote: '', polarity: 'absent', reason: 'no' }, 'in_cloud')
    const again = applyAppeal(denied, stopPoint.id, { verdict: 'upheld', quote: 'give aspirin', polarity: 'affirms', reason: '' }, 'in_cloud')
    expect(again).toBe(denied)
  })
})

describe('S2: malformed report items are dropped, not thrown', () => {
  it('null items and non-string fields count as dropped', () => {
    const s = startViva(seed)
    const items = [null, { kind: 'weakness', pointId: 'P1' }, { kind: 'weakness', pointId: 'P1', text: 7 }, { kind: 'weakness', pointId: 'P1', text: 'ok' }] as never[]
    const r = citeItems({ summary: '', items }, s)
    expect(r.items).toHaveLength(1)
    expect(r.dropped).toBe(3)
  })
})

describe('S3: direction is checked over earlier turns on a targeted turn', () => {
  it('"give aspirin" on turn 1 still holds the stop point when it is probed on turn 2', () => {
    let s = startViva(seed, [stopPoint.id, scopePoint.id])
    s = applyGrades(s, 'I would give aspirin for the pain', [{ pointId: stopPoint.id, verdict: null, source: null }], 0, 1)
    s = { ...s, progress: { ...s.progress, [stopPoint.id]: { ...s.progress[stopPoint.id], status: 'open' } }, prompt: { kind: 'targeted', pointId: stopPoint.id, text: 'Stop or reverse?' } }
    s = applyGrades(s, 'stop warfarin', [{ pointId: stopPoint.id, verdict: agree('stop warfarin'), source: 'on_device' }], 0, 2)
    expect(s.progress[stopPoint.id].status).toBe('disputed')
  })
})

describe('S4: a bare number is not a named topic', () => {
  it('"within 24 hours" names nothing on the endoscopy point; "scope" still does', () => {
    expect(namedWord(scopePoint, 'within 24 hours')).toBeNull()
    expect(namedWord(scopePoint, 'I would scope')).toBe('scope')
  })
})

describe('S6: a receipt must sit inside one line of the notes', () => {
  it('two note lines glued together are not a receipt; one full line is', () => {
    const notes = 'Give a PPI before endoscopy.\nArrange endoscopy within 24 hours.'
    expect(lineInNotes('before endoscopy. Arrange endoscopy', notes)).toBe(false)
    expect(lineInNotes('Arrange endoscopy within 24 hours.', notes)).toBe(true)
  })
})
