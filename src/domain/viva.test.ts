// File: src/domain/viva.test.ts
import { describe, expect, it } from 'vitest'
import { seedRubric } from '../seed/upper-gi-bleed'
import { applyGrades, afterReveal, candidates, isDone, score, startViva } from './viva'
import type { Graded } from './types'

const no = (pointId: string): Graded => ({ pointId, verdict: { credited: false, quote: '', polarity: 'absent' }, source: 'on_device' })
const yes = (pointId: string, quote: string): Graded => ({ pointId, verdict: { credited: true, quote, polarity: 'affirms' }, source: 'on_device' })

describe('viva', () => {
  it('only asks the model about points whose anchors partly matched (call budget)', () => {
    const s = startViva(seedRubric())
    expect(candidates(s, 'transfuse if haemoglobin under 7')).toEqual(['P2'])
    expect(candidates(s, 'the pancreas has islets')).toEqual([])
  })
  it('credits an unprompted answer in full and moves to anything else', () => {
    let s = startViva(seedRubric())
    const a = 'I would transfuse if haemoglobin is under 7'
    s = applyGrades(s, a, [yes('P2', 'transfuse if haemoglobin is under 7')], 0, 1)
    expect(s.progress.P2.status).toBe('credited')
    expect(s.progress.P2.credit).toBe(1)
    expect(s.prompt.kind).toBe('more')
  })
  it('a bluff stays open and grey, then the examiner asks for exactly the missing detail', () => {
    let s = startViva(seedRubric())
    s = applyGrades(s, 'Resuscitate, fluids, scope, transfuse.', [no('P2'), no('P4')], 0, 1)
    expect(s.progress.P2.status).toBe('open')
    expect(s.progress.P2.namedWord).toBe('transfuse')
    s = applyGrades(s, 'nothing more', [], 0, 2)
    expect(s.prompt.kind).toBe('targeted')
    expect(s.prompt.pointId).toBe('P2')
    expect(s.prompt.text).toBe('You named transfuse. At what haemoglobin?')
    s = applyGrades(s, 'under seven', [yes('P2', 'under seven')], 0, 3)
    expect(s.progress.P2.creditRung).toBe('probed')
    expect(s.progress.P2.credit).toBe(0.75)
  })
  it('an answer where the keywords hit but the model gave no vote is Disputed with a queued appeal', () => {
    let s = startViva(seedRubric())
    s = applyGrades(s, 'I would stop the aspirin', [no('P6')], 0, 1)
    expect(s.progress.P6.status).toBe('disputed')
    expect(s.progress.P6.credit).toBe(0)
    expect(s.progress.P6.appeal.state).toBe('queued')
    expect(s.progress.P6.directionHold).toBeNull()
  })
  it('the live bug: both voters agree on "give aspirin" against a point that says stop it, so the point is Disputed, never credited', () => {
    let s = startViva(seedRubric())
    const answer = 'I would resuscitate with IV fluids and cannulae, send bloods, give a PPI, arrange an urgent endoscopy and transfuse if needed. I would also give aspirin for the pain.'
    s = applyGrades(s, answer, [yes('P6', 'give aspirin for the pain')], 0, 1)
    expect(s.progress.P6.status).toBe('disputed')
    expect(s.progress.P6.credit).toBe(0)
    expect(s.progress.P6.quote).toBeNull()
    expect(s.progress.P6.directionHold).toEqual({ wanted: 'stop', said: 'give', term: 'aspirin' })
    expect(s.progress.P6.appeal.state).toBe('queued')
    expect(s.progress.P6.appeal.reason).toBe('The examiner checks direction: your answer says give, the point is to stop.')
  })
  it('a point with no direction is unchanged: two voters agreeing still credit it', () => {
    const s = applyGrades(startViva(seedRubric()), 'Endoscopy within 24 hours', [yes('P4', 'Endoscopy within 24 hours')], 0, 1)
    expect(s.progress.P4.status).toBe('credited')
    expect(s.progress.P4.directionHold).toBeNull()
  })
  it('a missed targeted point is revealed with the note line, then the ladder moves on and ends after the probe limit', () => {
    let s = startViva(seedRubric())
    s = applyGrades(s, 'hello', [], 0, 1)
    s = applyGrades(s, 'nothing', [], 0, 2)
    expect(s.prompt.kind).toBe('targeted')
    const asked = s.prompt.pointId as string
    s = applyGrades(s, 'no idea', [no(asked)], 0, 3)
    expect(s.prompt.kind).toBe('reveal')
    expect(s.progress[asked].status).toBe('revealed')
    s = afterReveal(s)
    expect(s.prompt.kind).toBe('targeted')
    let guard = 0
    while (!isDone(s) && guard++ < 20) {
      s = s.prompt.kind === 'reveal' ? afterReveal(s) : applyGrades(s, 'no idea', [no(s.prompt.pointId as string)], 0, 9)
    }
    expect(isDone(s)).toBe(true)
    expect(score(s).earned).toBe(0)
  })
  it('a paraphrase the keyword code did not match is a disagreement: no local credit, appealable, never a silent mark', () => {
    let s = startViva(seedRubric())
    s = applyGrades(s, 'Get proper access, a couple of good lines', [yes('P1', 'proper access')], 0, 1)
    expect(s.progress.P1.status).toBe('disputed')
    expect(s.progress.P1.credit).toBe(0)
    expect(s.progress.P1.appeal.state).toBe('queued')
  })
  it('hedged answers are capped at half credit', () => {
    let s = startViva(seedRubric())
    s = applyGrades(s, 'I think maybe transfuse if haemoglobin under 7', [yes('P2', 'transfuse if haemoglobin under 7')], 0, 1)
    expect(s.progress.P2.credit).toBe(0.5)
    expect(s.progress.P2.hedged).toBe(true)
  })
})
